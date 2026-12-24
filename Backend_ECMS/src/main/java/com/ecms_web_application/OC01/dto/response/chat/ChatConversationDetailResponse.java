package com.ecms_web_application.OC01.dto.response.chat;

import com.ecms_web_application.OC01.entity.enums.ConversationType;
import com.ecms_web_application.OC01.entity.enums.MessagePermission;
import com.ecms_web_application.OC01.entity.enums.ParticipantRole;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatConversationDetailResponse {

    private Long id;
    private ConversationType conversationType;
    private String name;

    private Long courseId;
    private String courseTitle;

    private ChatAccountSummary peer;

    private MessagePermission messagePermission;

    private Long lastMessageId;
    private LocalDateTime lastMessageAt;

    private ParticipantRole myRole;

    private Boolean isPinned;
    private Boolean isArchived;
    private Boolean isMutedByUser;

    private List<ChatParticipantResponse> participants;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}