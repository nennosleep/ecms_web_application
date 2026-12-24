package com.ecms_web_application.OC01.generic.mapper;

import com.ecms_web_application.OC01.dto.response.chat.*;
import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.entity.chat.ChatConversation;
import com.ecms_web_application.OC01.entity.chat.ChatMessage;
import com.ecms_web_application.OC01.entity.chat.ChatMessageAttachment;
import com.ecms_web_application.OC01.entity.chat.ChatParticipant;
import com.ecms_web_application.OC01.entity.enums.MessageType;
import org.springframework.stereotype.Component;

import java.util.Collections;
import java.util.List;
import java.util.stream.Collectors;

@Component
public class ChatMapper {

    private static final int PREVIEW_MAX_LENGTH = 200;

    public ChatAccountSummary toAccountSummary(Account a) {
        if (a == null) return null;
        String fullName = a.getUserProfile() != null
                ? a.getUserProfile().getFullName()
                : a.getEmail();
        String avatar = a.getUserProfile() != null
                ? a.getUserProfile().getAvatarUrl()
                : null;

        return ChatAccountSummary.builder()
                .accountId(a.getId())
                .fullName(fullName)
                .email(a.getEmail())
                .avatarUrl(avatar)
                .build();
    }

    public ChatParticipantResponse toParticipantResponse(ChatParticipant p) {
        if (p == null) return null;
        return ChatParticipantResponse.builder()
                .id(p.getId())
                .account(toAccountSummary(p.getAccount()))
                .roleInConversation(p.getRoleInConversation())
                .chatStatus(p.getChatStatus())
                .isSystemAdmin(Boolean.TRUE.equals(p.getIsAdmin()))
                .mutedUntil(p.getMutedUntil())
                .mutedReason(p.getMutedReason())
                .banReason(p.getBanReason())
                .lastReadMessageId(p.getLastReadMessageId())
                .unreadCount(p.getUnreadCount())
                .isPinned(p.getIsPinned())
                .isArchived(p.getIsArchived())
                .isMutedByUser(p.getIsMutedByUser())
                .joinedAt(p.getJoinedAt())
                .leftAt(p.getLeftAt())
                .build();
    }

    public ChatMessageAttachmentResponse toAttachmentResponse(ChatMessageAttachment att) {
        if (att == null) return null;
        return ChatMessageAttachmentResponse.builder()
                .id(att.getId())
                .fileUrl(att.getFileUrl())
                .fileName(att.getFileName())
                .fileSize(att.getFileSize())
                .mimeType(att.getMimeType())
                .fileFormat(att.getFileFormat())
                .width(att.getWidth())
                .height(att.getHeight())
                .duration(att.getDuration())
                .build();
    }

    public ChatMessageResponse toMessageResponse(
            ChatMessage m,
            List<ChatMessageAttachment> attachments,
            String replyToPreview
    ) {
        if (m == null) return null;
        List<ChatMessageAttachmentResponse> attRes =
                attachments == null
                        ? Collections.emptyList()
                        : attachments.stream().map(this::toAttachmentResponse).collect(Collectors.toList());

        return ChatMessageResponse.builder()
                .id(m.getId())
                .conversationId(m.getConversation() != null ? m.getConversation().getId() : null)
                .sender(toAccountSummary(m.getSender()))
                .messageType(m.getMessageType())
                .content(Boolean.TRUE.equals(m.getIsDeleted()) ? null : m.getContent())
                .fileUrl(Boolean.TRUE.equals(m.getIsDeleted()) ? null : m.getFileUrl())
                .fileName(m.getFileName())
                .fileSize(m.getFileSize())
                .mimeType(m.getMimeType())
                .fileFormat(m.getFileFormat())
                .attachments(Boolean.TRUE.equals(m.getIsDeleted()) ? Collections.emptyList() : attRes)
                .replyToMessageId(m.getReplyToMessageId())
                .replyToPreview(replyToPreview)
                .isDeleted(m.getIsDeleted())
                .isEdited(m.getIsEdited())
                .editedAt(m.getEditedAt())
                .createdAt(m.getCreatedAt())
                .updatedAt(m.getUpdatedAt())
                .build();
    }

    public ChatConversationResponse toConversationResponse(
            ChatConversation c,
            ChatParticipant myParticipant,
            ChatAccountSummary peer,
            int participantsCount
    ) {
        return ChatConversationResponse.builder()
                .id(c.getId())
                .conversationType(c.getConversationType())
                .name(c.getName())
                .courseId(c.getCourse() != null ? c.getCourse().getId() : null)
                .courseTitle(c.getCourse() != null ? c.getCourse().getTitle() : null)
                .peer(peer)
                .participantsCount(participantsCount)
                .lastMessagePreview(myParticipant != null ? myParticipant.getLastMessagePreview() : null)
                .lastMessageAt(c.getLastMessageAt())
                .lastMessageId(c.getLastMessageId())
                .unreadCount(myParticipant != null ? myParticipant.getUnreadCount() : 0)
                .isPinned(myParticipant != null ? myParticipant.getIsPinned() : false)
                .isArchived(myParticipant != null ? myParticipant.getIsArchived() : false)
                .isMutedByUser(myParticipant != null ? myParticipant.getIsMutedByUser() : false)
                .myRole(myParticipant != null ? myParticipant.getRoleInConversation() : null)
                .messagePermission(c.getMessagePermission())
                .createdAt(c.getCreatedAt())
                .updatedAt(c.getUpdatedAt())
                .build();
    }

    public ChatConversationDetailResponse toConversationDetailResponse(
            ChatConversation c,
            ChatParticipant myParticipant,
            ChatAccountSummary peer,
            List<ChatParticipantResponse> participants
    ) {
        return ChatConversationDetailResponse.builder()
                .id(c.getId())
                .conversationType(c.getConversationType())
                .name(c.getName())
                .courseId(c.getCourse() != null ? c.getCourse().getId() : null)
                .courseTitle(c.getCourse() != null ? c.getCourse().getTitle() : null)
                .peer(peer)
                .messagePermission(c.getMessagePermission())
                .lastMessageId(c.getLastMessageId())
                .lastMessageAt(c.getLastMessageAt())
                .myRole(myParticipant != null ? myParticipant.getRoleInConversation() : null)
                .isPinned(myParticipant != null ? myParticipant.getIsPinned() : false)
                .isArchived(myParticipant != null ? myParticipant.getIsArchived() : false)
                .isMutedByUser(myParticipant != null ? myParticipant.getIsMutedByUser() : false)
                .participants(participants)
                .createdAt(c.getCreatedAt())
                .updatedAt(c.getUpdatedAt())
                .build();
    }

    /** Tạo preview ngắn cho last_message_preview (DB tối đa 255) */
    public String buildPreview(ChatMessage m) {
        if (m == null) return null;
        String raw;
        if (m.getMessageType() == MessageType.TEXT) {
            raw = m.getContent() != null ? m.getContent() : "";
        } else if (m.getMessageType() == MessageType.IMAGE) {
            raw = "[Hình ảnh]";
        } else if (m.getMessageType() == MessageType.VIDEO) {
            raw = "[Video]";
        } else if (m.getMessageType() == MessageType.AUDIO) {
            raw = "[Âm thanh]";
        } else if (m.getMessageType() == MessageType.FILE) {
            raw = "[Tệp] " + (m.getFileName() != null ? m.getFileName() : "");
        } else {
            raw = m.getContent() != null ? m.getContent() : "[Tin nhắn]";
        }
        raw = raw.replaceAll("\\s+", " ").trim();
        if (raw.length() > PREVIEW_MAX_LENGTH) {
            raw = raw.substring(0, PREVIEW_MAX_LENGTH) + "...";
        }
        return raw;
    }

    /** Preview cho tin được reply */
    public String buildReplyPreview(ChatMessage m) {
        if (m == null) return null;
        if (Boolean.TRUE.equals(m.getIsDeleted())) return "Tin nhắn đã bị xóa";
        String p = buildPreview(m);
        if (p.length() > 100) return p.substring(0, 100) + "...";
        return p;
    }
}