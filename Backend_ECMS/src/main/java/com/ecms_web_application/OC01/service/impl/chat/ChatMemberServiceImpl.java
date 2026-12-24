package com.ecms_web_application.OC01.service.impl.chat;

import com.ecms_web_application.OC01.dto.request.chat.*;
import com.ecms_web_application.OC01.dto.response.chat.ChatConversationDetailResponse;
import com.ecms_web_application.OC01.dto.response.chat.ChatParticipantResponse;
import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.entity.chat.ChatConversation;
import com.ecms_web_application.OC01.entity.chat.ChatParticipant;
import com.ecms_web_application.OC01.entity.enums.ChatStatus;
import com.ecms_web_application.OC01.entity.enums.ConversationType;
import com.ecms_web_application.OC01.entity.enums.ParticipantRole;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import com.ecms_web_application.OC01.generic.mapper.ChatMapper;
import com.ecms_web_application.OC01.repository.AccountRepository;
import com.ecms_web_application.OC01.repository.chat.ChatConversationRepository;
import com.ecms_web_application.OC01.repository.chat.ChatParticipantRepository;
import com.ecms_web_application.OC01.service.chat.ChatConversationService;
import com.ecms_web_application.OC01.service.chat.ChatMemberService;
import com.ecms_web_application.OC01.service.chat.ChatPermissions;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class ChatMemberServiceImpl implements ChatMemberService {

    private final ChatConversationRepository conversationRepo;
    private final ChatParticipantRepository participantRepo;
    private final AccountRepository accountRepo;
    private final ChatConversationService conversationService;
    private final ChatMapper mapper;
    private final ChatPermissionCacheService permissionCacheService;

    // =====================================================================
    // INVITE
    // =====================================================================
    @Override
    @Transactional
    public List<ChatParticipantResponse> inviteParticipants(
            Long conversationId, Long actorAccountId, InviteParticipantsRequest req) {

        ChatConversation conv = getConvOrThrow(conversationId);
        if (conv.getConversationType() == ConversationType.PRIVATE) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Chat đơn không thể mời thêm thành viên");
        }
        if (conv.getCourse() != null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "Nhóm khóa học tự động đồng bộ thành viên, không thể mời thủ công");
        }

        ChatParticipant actor = getParticipantOrThrow(conversationId, actorAccountId);
        if (!ChatPermissions.isGroupAdmin(actor)) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, "Chỉ OWNER/ADMIN được mời thành viên");
        }

        List<ChatParticipant> result = new ArrayList<>();
        for (Long accId : new LinkedHashSet<>(req.getAccountIds())) {
            if (accId == null) continue;
            Account acc = accountRepo.findById(accId)
                    .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Account #" + accId + " không tồn tại"));

            Optional<ChatParticipant> existingOpt =
                    participantRepo.findByConversationIdAndAccountId(conversationId, accId);

            if (existingOpt.isPresent()) {
                ChatParticipant existing = existingOpt.get();
                if (existing.getChatStatus() == ChatStatus.LEFT
                        || existing.getChatStatus() == ChatStatus.BANNED) {
                    existing.setChatStatus(ChatStatus.ACTIVE);
                    existing.setLeftAt(null);
                    existing.setBanReason(null);
                    existing.setMutedUntil(null);
                    existing.setMutedReason(null);
                    existing.setRoleInConversation(ParticipantRole.MEMBER);
                    result.add(participantRepo.save(existing));
                    permissionCacheService.evict(conversationId, accId);
                }
                continue;
            }

            ChatParticipant p = new ChatParticipant();
            p.setConversation(conv);
            p.setAccount(acc);
            p.setRoleInConversation(ParticipantRole.MEMBER);
            p.setChatStatus(ChatStatus.ACTIVE);
            p.setIsAdmin(isSystemAdmin(acc));
            result.add(participantRepo.save(p));
            permissionCacheService.evict(conversationId, accId);
        }

        return result.stream().map(mapper::toParticipantResponse).toList();
    }

    // =====================================================================
    // KICK / LEAVE
    // =====================================================================
    @Override
    @Transactional
    public void removeOrLeaveParticipant(Long conversationId, Long actorAccountId, Long targetAccountId) {
        ChatConversation conv = getConvOrThrow(conversationId);
        if (conv.getConversationType() == ConversationType.PRIVATE) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Chat đơn không hỗ trợ rời/kick");
        }

        ChatParticipant actor = getParticipantOrThrow(conversationId, actorAccountId);
        ChatParticipant target = getParticipantOrThrow(conversationId, targetAccountId);

        if (Objects.equals(actorAccountId, targetAccountId)) {
            if (!ChatPermissions.canLeaveGroup(conv, actor)) {
                if (conv.getCourse() != null) {
                    throw new ErrorHandler(HttpStatus.CONFLICT, "Không thể rời nhóm chat của khóa học");
                }
                if (actor.getRoleInConversation() == ParticipantRole.OWNER) {
                    throw new ErrorHandler(HttpStatus.CONFLICT,
                            "Chủ nhóm phải chuyển quyền chủ nhóm trước khi rời");
                }
                throw new ErrorHandler(HttpStatus.FORBIDDEN, "Bạn không thể rời nhóm lúc này");
            }
        } else {
            if (!ChatPermissions.canManageMember(actor, target)) {
                throw new ErrorHandler(HttpStatus.FORBIDDEN, "Bạn không có quyền kick thành viên này");
            }
        }

        target.setChatStatus(ChatStatus.LEFT);
        target.setLeftAt(LocalDateTime.now());
        participantRepo.save(target);
        permissionCacheService.evict(conversationId, targetAccountId);
    }

    // =====================================================================
    // UPDATE ROLE (ADMIN <-> MEMBER)
    // =====================================================================
    @Override
    @Transactional
    public ChatParticipantResponse updateRole(
            Long conversationId, Long actorAccountId, Long targetAccountId, UpdateParticipantRoleRequest req) {

        ChatConversation conv = getConvOrThrow(conversationId);
        if (conv.getConversationType() == ConversationType.PRIVATE) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Chat đơn không phân quyền");
        }

        ChatParticipant actor = getParticipantOrThrow(conversationId, actorAccountId);
        ChatParticipant target = getParticipantOrThrow(conversationId, targetAccountId);

        if (!ChatPermissions.canChangeRole(actor)) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, "Chỉ OWNER được đổi role thành viên");
        }
        if (Objects.equals(actorAccountId, targetAccountId)) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Không thể tự đổi role của mình");
        }
        if (target.getRoleInConversation() == ParticipantRole.OWNER) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Không thể đổi role OWNER. Dùng API chuyển chủ nhóm (transfer-owner)");
        }
        if (req.getRole() == null
                || (req.getRole() != ParticipantRole.ADMIN && req.getRole() != ParticipantRole.MEMBER)) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Role chỉ chấp nhận ADMIN hoặc MEMBER");
        }
        if (target.getChatStatus() != ChatStatus.ACTIVE && target.getChatStatus() != ChatStatus.MUTED) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Thành viên không ở trạng thái hoạt động");
        }

        target.setRoleInConversation(req.getRole());
        ChatParticipant saved = participantRepo.save(target);
        permissionCacheService.evict(conversationId, targetAccountId);
        return mapper.toParticipantResponse(saved);
    }

    // =====================================================================
    // TRANSFER OWNER
    // =====================================================================
    @Override
    @Transactional
    public ChatConversationDetailResponse transferOwner(
            Long conversationId, Long actorAccountId, TransferOwnerRequest req) {

        ChatConversation conv = getConvOrThrow(conversationId);
        if (conv.getConversationType() == ConversationType.PRIVATE) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Chat đơn không có chủ nhóm");
        }

        ChatParticipant actor = getParticipantOrThrow(conversationId, actorAccountId);
        if (actor.getRoleInConversation() != ParticipantRole.OWNER) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, "Chỉ OWNER được chuyển quyền chủ nhóm");
        }
        if (Objects.equals(actorAccountId, req.getNewOwnerAccountId())) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Không thể chuyển OWNER cho chính mình");
        }

        ChatParticipant newOwner = getParticipantOrThrow(conversationId, req.getNewOwnerAccountId());
        if (newOwner.getChatStatus() != ChatStatus.ACTIVE) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Người nhận quyền phải đang ACTIVE");
        }

        actor.setRoleInConversation(ParticipantRole.ADMIN);
        newOwner.setRoleInConversation(ParticipantRole.OWNER);
        participantRepo.save(actor);
        participantRepo.save(newOwner);

        permissionCacheService.evict(conversationId, actorAccountId);
        permissionCacheService.evict(conversationId, req.getNewOwnerAccountId());

        return conversationService.getConversationDetail(conversationId, actorAccountId);
    }

    // =====================================================================
    // MUTE / UNMUTE
    // =====================================================================
    @Override
    @Transactional
    public ChatParticipantResponse muteParticipant(
            Long conversationId, Long actorAccountId, Long targetAccountId, MuteParticipantRequest req) {

        ChatParticipant actor = getParticipantOrThrow(conversationId, actorAccountId);
        ChatParticipant target = getParticipantOrThrow(conversationId, targetAccountId);

        if (!ChatPermissions.canManageMember(actor, target)) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, "Bạn không có quyền mute thành viên này");
        }
        if (target.getChatStatus() != ChatStatus.ACTIVE) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Chỉ mute được thành viên đang ACTIVE");
        }

        target.setChatStatus(ChatStatus.MUTED);
        target.setMutedUntil(req.getMutedUntil());
        target.setMutedReason(req.getReason());
        ChatParticipant saved = participantRepo.save(target);
        permissionCacheService.evict(conversationId, targetAccountId);
        return mapper.toParticipantResponse(saved);
    }

    @Override
    @Transactional
    public ChatParticipantResponse unmuteParticipant(
            Long conversationId, Long actorAccountId, Long targetAccountId) {

        ChatParticipant actor = getParticipantOrThrow(conversationId, actorAccountId);
        ChatParticipant target = getParticipantOrThrow(conversationId, targetAccountId);

        if (!ChatPermissions.canManageMember(actor, target)) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, "Bạn không có quyền unmute thành viên này");
        }
        if (target.getChatStatus() != ChatStatus.MUTED) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Thành viên không ở trạng thái MUTED");
        }

        target.setChatStatus(ChatStatus.ACTIVE);
        target.setMutedUntil(null);
        target.setMutedReason(null);
        ChatParticipant saved = participantRepo.save(target);
        permissionCacheService.evict(conversationId, targetAccountId);
        return mapper.toParticipantResponse(saved);
    }

    // =====================================================================
    // BAN / UNBAN
    // =====================================================================
    @Override
    @Transactional
    public ChatParticipantResponse banParticipant(
            Long conversationId, Long actorAccountId, Long targetAccountId, BanParticipantRequest req) {

        ChatParticipant actor = getParticipantOrThrow(conversationId, actorAccountId);
        ChatParticipant target = getParticipantOrThrow(conversationId, targetAccountId);

        if (!ChatPermissions.canManageMember(actor, target)) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, "Bạn không có quyền ban thành viên này");
        }

        target.setChatStatus(ChatStatus.BANNED);
        target.setBanReason(req.getReason());
        ChatParticipant saved = participantRepo.save(target);
        permissionCacheService.evict(conversationId, targetAccountId);
        return mapper.toParticipantResponse(saved);
    }

    @Override
    @Transactional
    public ChatParticipantResponse unbanParticipant(
            Long conversationId, Long actorAccountId, Long targetAccountId) {

        ChatParticipant actor = getParticipantOrThrow(conversationId, actorAccountId);
        ChatParticipant target = getParticipantOrThrow(conversationId, targetAccountId);

        if (!ChatPermissions.canManageMember(actor, target)) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, "Bạn không có quyền unban thành viên này");
        }
        if (target.getChatStatus() != ChatStatus.BANNED) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Thành viên không ở trạng thái BANNED");
        }

        target.setChatStatus(ChatStatus.ACTIVE);
        target.setBanReason(null);
        ChatParticipant saved = participantRepo.save(target);
        permissionCacheService.evict(conversationId, targetAccountId);
        return mapper.toParticipantResponse(saved);
    }

    // =====================================================================
    // HELPERS
    // =====================================================================
    private ChatConversation getConvOrThrow(Long convId) {
        return conversationRepo.findById(convId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Hội thoại không tồn tại"));
    }

    private ChatParticipant getParticipantOrThrow(Long convId, Long accountId) {
        return participantRepo.findByConversationIdAndAccountId(convId, accountId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.FORBIDDEN, "Thành viên không thuộc hội thoại này"));
    }

    private boolean isSystemAdmin(Account acc) {
        if (acc == null) return false;
        try {
            return acc.getRole() != null
                    && "ADMIN".equalsIgnoreCase(acc.getRole().getCode());
        } catch (Exception e) {
            return false;
        }
    }
}