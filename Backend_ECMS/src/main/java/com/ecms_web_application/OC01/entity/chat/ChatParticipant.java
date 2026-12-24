package com.ecms_web_application.OC01.entity.chat;

import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.entity.enums.ChatStatus;
import com.ecms_web_application.OC01.entity.enums.ParticipantRole;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.Type;

import java.time.LocalDateTime;

@Setter
@Getter
@Entity
@Table(name = "chat_participant",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_participant_conv_acc", columnNames = {"conversation_id", "account_id"})
        })
public class ChatParticipant {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "conversation_id", nullable = false)
    private ChatConversation conversation;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "account_id", nullable = false)
    private Account account;

    @Type(ChatPgEnumTypes.ParticipantRolePg.class)
    @Column(name = "role_in_conversation", nullable = false, columnDefinition = "participant_role_enum")
    private ParticipantRole roleInConversation = ParticipantRole.MEMBER;

    @Type(ChatPgEnumTypes.ChatStatusPg.class)
    @Column(name = "chat_status", nullable = false, columnDefinition = "chat_status_enum")
    private ChatStatus chatStatus = ChatStatus.ACTIVE;

    @Column(name = "muted_until")
    private LocalDateTime mutedUntil;

    @Column(name = "muted_reason", length = 255)
    private String mutedReason;

    @Column(name = "ban_reason", length = 255)
    private String banReason;

    /**
     * Cờ tài khoản ADMIN toàn hệ thống (snapshot từ Account.roleCode == ADMIN).
     * KHÔNG dùng cho phân quyền trong nhóm — phân quyền nhóm dùng roleInConversation.
     */
    @Column(name = "is_admin", nullable = false)
    private Boolean isAdmin = false;

    @Column(name = "last_read_message_id")
    private Long lastReadMessageId;

    @Column(name = "unread_count", nullable = false)
    private Integer unreadCount = 0;

    @Column(name = "last_message_preview", length = 255)
    private String lastMessagePreview;

    @Column(name = "is_muted_by_user", nullable = false)
    private Boolean isMutedByUser = false;

    @Column(name = "is_pinned", nullable = false)
    private Boolean isPinned = false;

    @Column(name = "is_archived", nullable = false)
    private Boolean isArchived = false;

    @Column(name = "left_at")
    private LocalDateTime leftAt;

    @Column(name = "joined_at")
    private LocalDateTime joinedAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        if (joinedAt == null) joinedAt = now;
        if (updatedAt == null) updatedAt = now;
        if (roleInConversation == null) roleInConversation = ParticipantRole.MEMBER;
        if (chatStatus == null) chatStatus = ChatStatus.ACTIVE;
        if (isAdmin == null) isAdmin = false;
        if (unreadCount == null) unreadCount = 0;
        if (isMutedByUser == null) isMutedByUser = false;
        if (isPinned == null) isPinned = false;
        if (isArchived == null) isArchived = false;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public boolean isCurrentlyMuted() {
        return mutedUntil != null && mutedUntil.isAfter(LocalDateTime.now());
    }

    public boolean isGroupAdmin() {
        return roleInConversation == ParticipantRole.OWNER
                || roleInConversation == ParticipantRole.ADMIN;
    }
}