package com.ecms_web_application.OC01.service.impl.chat;

import com.ecms_web_application.OC01.dto.request.chat.SendMessageRequest;
import com.ecms_web_application.OC01.dto.request.chat.UpdateMessageRequest;
import com.ecms_web_application.OC01.dto.response.chat.ChatMessagePageResponse;
import com.ecms_web_application.OC01.dto.response.chat.ChatMessageResponse;
import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.entity.chat.ChatConversation;
import com.ecms_web_application.OC01.entity.chat.ChatMessage;
import com.ecms_web_application.OC01.entity.chat.ChatMessageAttachment;
import com.ecms_web_application.OC01.entity.chat.ChatParticipant;
import com.ecms_web_application.OC01.entity.enums.ConversationType;
import com.ecms_web_application.OC01.entity.enums.MessageType;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import com.ecms_web_application.OC01.generic.mapper.ChatMapper;
import com.ecms_web_application.OC01.repository.AccountRepository;
import com.ecms_web_application.OC01.repository.chat.ChatConversationRepository;
import com.ecms_web_application.OC01.repository.chat.ChatMessageAttachmentRepository;
import com.ecms_web_application.OC01.repository.chat.ChatMessageRepository;
import com.ecms_web_application.OC01.repository.chat.ChatParticipantRepository;
import com.ecms_web_application.OC01.service.chat.ChatMessageService;
import com.ecms_web_application.OC01.service.chat.ChatPermissions;
import com.ecms_web_application.OC01.service.chat.ChatRealtimePublisher;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class ChatMessageServiceImpl implements ChatMessageService {

    private final ChatMessageRepository messageRepo;
    private final ChatMessageAttachmentRepository attachmentRepo;
    private final ChatConversationRepository conversationRepo;
    private final ChatParticipantRepository participantRepo;
    private final AccountRepository accountRepo;
    private final ChatMapper mapper;
    private final ChatPermissionCacheService permissionCacheService;
    private final ChatRealtimePublisher realtimePublisher;
    private final ApplicationEventPublisher eventPublisher;

    // =====================================================================
    // SEND MESSAGE (Chỉ INSERT + Broadcast WS ngay, đẩy UPDATE sang @Async)
    // =====================================================================
    @Override
    @Transactional
    public ChatMessageResponse sendMessage(
            Long conversationId, Long senderAccountId, SendMessageRequest req) {

        // 1. Kiểm tra quyền gửi tin từ Redis Cache (< 1ms, 0 query DB)
        permissionCacheService.assertCanSendMessage(conversationId, senderAccountId);

        MessageType type = req.getMessageType() != null ? req.getMessageType() : MessageType.TEXT;

        // 2. Validate input trong RAM trước khi chạm DB
        if (type == MessageType.TEXT && (req.getContent() == null || req.getContent().isBlank())) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Nội dung tin nhắn không được để trống");
        }
        boolean hasAttach = req.getAttachments() != null && !req.getAttachments().isEmpty();
        if (type != MessageType.TEXT && !hasAttach
                && (req.getFileUrl() == null || req.getFileUrl().isBlank())) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Tin nhắn đính kèm cần có file_url hoặc attachments");
        }

        // 3. Nếu có reply: query 1 lần duy nhất
        ChatMessage repliedMsg = null;
        if (req.getReplyToMessageId() != null) {
            repliedMsg = messageRepo.findByIdAndIsDeletedFalse(req.getReplyToMessageId())
                    .orElseThrow(() -> new ErrorHandler(HttpStatus.BAD_REQUEST, "Tin nhắn được reply không tồn tại"));
            if (!Objects.equals(repliedMsg.getConversation().getId(), conversationId)) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Tin nhắn được reply không thuộc hội thoại này");
            }
        }

        // 4. Fetch sender kèm UserProfile trong 1 query JOIN FETCH
        Account sender = accountRepo.findAllWithProfileByIds(List.of(senderAccountId))
                .stream()
                .findFirst()
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Account không tồn tại"));

        ChatConversation convRef = conversationRepo.getReferenceById(conversationId);

        LocalDateTime now = LocalDateTime.now();
        ChatMessage msg = new ChatMessage();
        msg.setConversation(convRef);
        msg.setSender(sender);
        msg.setMessageType(type);
        msg.setContent(req.getContent());
        msg.setFileUrl(req.getFileUrl());
        msg.setFileName(req.getFileName());
        msg.setFileSize(req.getFileSize());
        msg.setMimeType(req.getMimeType());
        msg.setFileFormat(req.getFileFormat());
        msg.setReplyToMessageId(req.getReplyToMessageId());
        msg.setIsDeleted(false);
        msg.setIsEdited(false);
        msg.setCreatedAt(now);
        msg.setUpdatedAt(now);

        if (msg.getFileUrl() == null && hasAttach) {
            SendMessageRequest.AttachmentInput first = req.getAttachments().get(0);
            msg.setFileUrl(first.getFileUrl());
            msg.setFileName(first.getFileName());
            msg.setFileSize(first.getFileSize());
            msg.setMimeType(first.getMimeType());
            msg.setFileFormat(first.getFileFormat());
        }

        msg = messageRepo.save(msg);

        List<ChatMessageAttachment> savedAttachments = Collections.emptyList();
        if (hasAttach) {
            List<ChatMessageAttachment> toSave = new ArrayList<>(req.getAttachments().size());
            for (SendMessageRequest.AttachmentInput in : req.getAttachments()) {
                if (in.getFileUrl() == null || in.getFileUrl().isBlank()) continue;
                ChatMessageAttachment att = new ChatMessageAttachment();
                att.setMessage(msg);
                att.setFileUrl(in.getFileUrl());
                att.setFileName(in.getFileName());
                att.setFileSize(in.getFileSize());
                att.setMimeType(in.getMimeType());
                att.setFileFormat(in.getFileFormat());
                att.setWidth(in.getWidth());
                att.setHeight(in.getHeight());
                att.setDuration(in.getDuration());
                att.setCreatedAt(now);
                toSave.add(att);
            }
            if (!toSave.isEmpty()) {
                savedAttachments = attachmentRepo.saveAll(toSave);
            }
        }

        String preview = mapper.buildPreview(msg);
        String replyPreview = repliedMsg != null ? mapper.buildReplyPreview(repliedMsg) : null;
        ChatMessageResponse response = mapper.toMessageResponse(msg, savedAttachments, replyPreview);

        // 5. Broadcast ngay cho cả phòng chat sau khi INSERT commit
        realtimePublisher.publishMessageCreated(conversationId, response);

        // 6. Đẩy 4 lệnh UPDATE (lastMessage, unreadCount, preview, markRead) sang @Async
        eventPublisher.publishEvent(new ChatMessageSentEvent(
                conversationId, senderAccountId, msg.getId(), now, preview));

        return response;
    }

    // =====================================================================
    // LIST MESSAGES (True Cursor Pagination — không COUNT(*), không N+1)
    // =====================================================================
    @Override
    @Transactional(readOnly = true)
    public ChatMessagePageResponse listMessages(
            Long conversationId, Long currentAccountId, Long beforeId, int limit) {

        permissionCacheService.assertCanRead(conversationId, currentAccountId);

        int safeLimit = Math.max(1, Math.min(limit <= 0 ? 30 : limit, 100));
        Pageable limitPlusOne = PageRequest.of(0, safeLimit + 1);

        List<ChatMessage> raw = (beforeId == null)
                ? messageRepo.findLatestWithSender(conversationId, limitPlusOne)
                : messageRepo.findBeforeWithSender(conversationId, beforeId, limitPlusOne);

        List<ChatMessage> fetched = new ArrayList<>(raw);
        boolean hasMore = fetched.size() > safeLimit;
        if (hasMore) fetched = fetched.subList(0, safeLimit);

        // Đảo lại thành chronological (cũ -> mới)
        Collections.reverse(fetched);

        List<ChatMessageResponse> items = mapMessages(fetched);
        Long nextCursorId = fetched.isEmpty() ? null : fetched.get(0).getId();

        return ChatMessagePageResponse.builder()
                .items(items)
                .hasMore(hasMore)
                .nextCursorId(nextCursorId)
                .build();
    }

    // =====================================================================
    // SEARCH
    // =====================================================================
    @Override
    @Transactional(readOnly = true)
    public Page<ChatMessageResponse> searchMessages(
            Long conversationId, Long currentAccountId, String keyword, Pageable pageable) {

        permissionCacheService.assertCanRead(conversationId, currentAccountId);

        String kw = keyword == null ? "" : keyword.trim();
        Page<ChatMessage> page = messageRepo.searchInConversation(conversationId, kw, pageable);

        List<ChatMessage> content = page.getContent();
        List<ChatMessageResponse> mapped = mapMessages(content);
        return new org.springframework.data.domain.PageImpl<>(mapped, pageable, page.getTotalElements());
    }

    // =====================================================================
    // EDIT
    // =====================================================================
    @Override
    @Transactional
    public ChatMessageResponse editMessage(
            Long messageId, Long currentAccountId, UpdateMessageRequest req) {

        ChatMessage msg = messageRepo.findById(messageId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Tin nhắn không tồn tại"));

        if (Boolean.TRUE.equals(msg.getIsDeleted())) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Tin nhắn đã bị xóa, không thể sửa");
        }
        if (msg.getMessageType() != MessageType.TEXT) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Chỉ có thể sửa tin nhắn văn bản");
        }
        if (!Objects.equals(msg.getSender().getId(), currentAccountId)) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, "Chỉ người gửi mới được sửa tin nhắn");
        }
        if (req.getContent() == null || req.getContent().isBlank()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Nội dung không được để trống");
        }

        msg.setContent(req.getContent());
        msg.setIsEdited(true);
        msg.setEditedAt(LocalDateTime.now());
        msg = messageRepo.save(msg);

        ChatConversation conv = msg.getConversation();
        if (Objects.equals(conv.getLastMessageId(), msg.getId())) {
            String preview = mapper.buildPreview(msg);
            List<ChatParticipant> parts = participantRepo.findByConversationId(conv.getId());
            for (ChatParticipant p : parts) {
                p.setLastMessagePreview(preview);
            }
            participantRepo.saveAll(parts);
        }

        List<ChatMessageAttachment> atts = attachmentRepo.findByMessageId(msg.getId());
        String replyPreview = msg.getReplyToMessageId() == null ? null
                : messageRepo.findById(msg.getReplyToMessageId())
                .map(mapper::buildReplyPreview).orElse(null);

        ChatMessageResponse response = mapper.toMessageResponse(msg, atts, replyPreview);
        realtimePublisher.publishMessageUpdated(conv.getId(), response);
        return response;
    }

    // =====================================================================
    // DELETE (soft)
    // =====================================================================
    @Override
    @Transactional
    public void deleteMessage(Long messageId, Long currentAccountId) {
        ChatMessage msg = messageRepo.findById(messageId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Tin nhắn không tồn tại"));

        if (Boolean.TRUE.equals(msg.getIsDeleted())) return;

        boolean isSender = Objects.equals(msg.getSender().getId(), currentAccountId);
        boolean canModerate = false;

        ChatConversation conv = msg.getConversation();
        if (!isSender && conv.getConversationType() == ConversationType.GROUP) {
            ChatParticipant actor = participantRepo
                    .findByConversationIdAndAccountId(conv.getId(), currentAccountId)
                    .orElse(null);
            ChatParticipant target = participantRepo
                    .findByConversationIdAndAccountId(conv.getId(), msg.getSender().getId())
                    .orElse(null);
            if (actor != null && target != null
                    && ChatPermissions.canManageMember(actor, target)) {
                canModerate = true;
            }
        }

        if (!isSender && !canModerate) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, "Bạn không có quyền xóa tin nhắn này");
        }

        messageRepo.softDelete(messageId, LocalDateTime.now());
        realtimePublisher.publishMessageDeleted(conv.getId(), messageId);
    }

    // =====================================================================
    // BATCH MAPPING (tránh N+1)
    // =====================================================================
    private List<ChatMessageResponse> mapMessages(List<ChatMessage> messages) {
        if (messages.isEmpty()) return Collections.emptyList();

        List<Long> msgIds = messages.stream().map(ChatMessage::getId).toList();

        Map<Long, List<ChatMessageAttachment>> attMap = attachmentRepo.findByMessageIdIn(msgIds)
                .stream()
                .collect(Collectors.groupingBy(a -> a.getMessage().getId()));

        Set<Long> replyIds = messages.stream()
                .map(ChatMessage::getReplyToMessageId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<Long, String> replyPreviewMap = replyIds.isEmpty()
                ? Collections.emptyMap()
                : messageRepo.findByIdIn(replyIds).stream()
                .collect(Collectors.toMap(
                        ChatMessage::getId,
                        mapper::buildReplyPreview,
                        (a, b) -> a));

        return messages.stream().map(m -> {
            List<ChatMessageAttachment> atts = attMap.getOrDefault(m.getId(), Collections.emptyList());
            String replyPreview = m.getReplyToMessageId() == null
                    ? null
                    : replyPreviewMap.get(m.getReplyToMessageId());
            return mapper.toMessageResponse(m, atts, replyPreview);
        }).toList();
    }
}