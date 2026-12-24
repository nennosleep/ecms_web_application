package com.ecms_web_application.OC01.dto.response.chat;

import com.ecms_web_application.OC01.entity.enums.ChatStatus;
import com.ecms_web_application.OC01.entity.enums.ParticipantRole;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatParticipantResponse {

    private Long id;
    private ChatAccountSummary account;

    private ParticipantRole roleInConversation;
    private ChatStatus chatStatus;

    /** Snapshot cờ ADMIN hệ thống — chỉ hiển thị badge, không dùng phân quyền chat */
    private Boolean isSystemAdmin;

    private LocalDateTime mutedUntil;
    private String mutedReason;
    private String banReason;

    private Long lastReadMessageId;
    private Integer unreadCount;

    private Boolean isPinned;
    private Boolean isArchived;
    private Boolean isMutedByUser;

    private LocalDateTime joinedAt;
    private LocalDateTime leftAt;
}