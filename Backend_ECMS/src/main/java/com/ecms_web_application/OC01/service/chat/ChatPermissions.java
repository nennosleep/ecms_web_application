package com.ecms_web_application.OC01.service.chat;

import com.ecms_web_application.OC01.entity.chat.ChatConversation;
import com.ecms_web_application.OC01.entity.chat.ChatParticipant;
import com.ecms_web_application.OC01.entity.enums.ChatStatus;
import com.ecms_web_application.OC01.entity.enums.ConversationType;
import com.ecms_web_application.OC01.entity.enums.MessagePermission;
import com.ecms_web_application.OC01.entity.enums.ParticipantRole;

import java.time.LocalDateTime;
import java.util.Objects;

/**
 * Phân quyền chat CHỈ dựa trên 3 role: OWNER / ADMIN / MEMBER + chatStatus + messagePermission.
 * KHÔNG dùng cờ is_admin (đó là cờ ADMIN toàn hệ thống).
 */
public final class ChatPermissions {

    private ChatPermissions() {}

    /** Có được đọc tin không (ACTIVE hoặc MUTED đều đọc được, BANNED/LEFT thì không) */
    public static boolean canRead(ChatParticipant p) {
        if (p == null) return false;
        return p.getChatStatus() == ChatStatus.ACTIVE
                || p.getChatStatus() == ChatStatus.MUTED;
    }

    /** Có được gửi tin không */
    public static boolean canSendMessage(ChatConversation conv, ChatParticipant p) {
        if (p == null || conv == null) return false;

        // BANNED / LEFT: chặn hoàn toàn
        if (p.getChatStatus() == ChatStatus.BANNED
                || p.getChatStatus() == ChatStatus.LEFT) {
            return false;
        }

        // Đang bị mute còn hiệu lực?
        if (p.getChatStatus() == ChatStatus.MUTED
                && p.getMutedUntil() != null
                && p.getMutedUntil().isAfter(LocalDateTime.now())) {
            return false;
        }

        // Nếu mute đã hết hạn nhưng status vẫn MUTED thì vẫn cho gửi
        // (logic unmute tự động có thể chạy ở service khi mở conversation)

        // Nếu nhóm chỉ cho ADMIN gửi tin
        if (conv.getMessagePermission() == MessagePermission.ADMIN_ONLY) {
            return p.getRoleInConversation() == ParticipantRole.OWNER
                    || p.getRoleInConversation() == ParticipantRole.ADMIN;
        }

        return true;
    }

    /** Có được quản lý target (kick / mute / ban) không */
    public static boolean canManageMember(ChatParticipant actor, ChatParticipant target) {
        if (actor == null || target == null) return false;
        if (actor.getChatStatus() != ChatStatus.ACTIVE) return false;
        if (Objects.equals(actor.getAccount().getId(), target.getAccount().getId())) return false;

        // MEMBER không quản lý được ai
        if (actor.getRoleInConversation() == ParticipantRole.MEMBER) return false;

        // ADMIN chỉ quản lý được MEMBER
        if (actor.getRoleInConversation() == ParticipantRole.ADMIN) {
            return target.getRoleInConversation() == ParticipantRole.MEMBER;
        }

        // OWNER quản lý được ADMIN + MEMBER, không đụng OWNER (chính mình đã chặn ở trên)
        return target.getRoleInConversation() != ParticipantRole.OWNER;
    }

    /** Có được đổi role (promote / demote) không */
    public static boolean canChangeRole(ChatParticipant actor) {
        return actor != null
                && actor.getChatStatus() == ChatStatus.ACTIVE
                && actor.getRoleInConversation() == ParticipantRole.OWNER;
    }

    /** Có được đổi cài đặt nhóm (tên, messagePermission) không */
    public static boolean canManageConversation(ChatConversation conv, ChatParticipant actor) {
        if (conv == null || actor == null) return false;
        if (conv.getConversationType() == ConversationType.PRIVATE) return false;
        if (actor.getChatStatus() != ChatStatus.ACTIVE) return false;

        return actor.getRoleInConversation() == ParticipantRole.OWNER
                || actor.getRoleInConversation() == ParticipantRole.ADMIN;
    }

    /** Có được rời nhóm không */
    public static boolean canLeaveGroup(ChatConversation conv, ChatParticipant actor) {
        if (conv == null || actor == null) return false;
        if (conv.getConversationType() == ConversationType.PRIVATE) return false;
        if (actor.getChatStatus() != ChatStatus.ACTIVE
                && actor.getChatStatus() != ChatStatus.MUTED) {
            return false;
        }
        // Nhóm khóa học: không cho tự rời (do enrollment quản lý)
        if (conv.getCourse() != null) return false;
        // OWNER phải chuyển quyền trước khi rời
        return actor.getRoleInConversation() != ParticipantRole.OWNER;
    }

    /** Có phải admin nhóm không (chỉ role nhóm) */
    public static boolean isGroupAdmin(ChatParticipant p) {
        if (p == null) return false;
        return p.getRoleInConversation() == ParticipantRole.OWNER
                || p.getRoleInConversation() == ParticipantRole.ADMIN;
    }
}