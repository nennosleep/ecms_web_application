package com.ecms_web_application.OC01.dto.response.chat;

import com.ecms_web_application.OC01.entity.enums.ConversationType;
import com.ecms_web_application.OC01.entity.enums.MessagePermission;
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
public class ChatConversationResponse {

    private Long id;
    private ConversationType conversationType;
    private String name;

    /** Nếu là nhóm khóa học */
    private Long courseId;
    private String courseTitle;

    /** Với PRIVATE: thông tin người còn lại; NULL với GROUP */
    private ChatAccountSummary peer;

    private Integer participantsCount;

    private String lastMessagePreview;
    private LocalDateTime lastMessageAt;
    private Long lastMessageId;

    private Integer unreadCount;

    /** Trạng thái cá nhân (của current user trong hội thoại này) */
    private Boolean isPinned;
    private Boolean isArchived;
    private Boolean isMutedByUser;
    private ParticipantRole myRole;

    private MessagePermission messagePermission;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}