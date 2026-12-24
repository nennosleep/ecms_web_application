package com.ecms_web_application.OC01.dto.response.chat;

import com.ecms_web_application.OC01.entity.enums.ChatStatus;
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
public class ChatAccessResponse {
    private Long conversationId;
    private Long accountId;

    private ConversationType conversationType;
    private MessagePermission messagePermission;
    private ParticipantRole roleInConversation;
    private ChatStatus chatStatus;
    private LocalDateTime mutedUntil;
    private boolean systemAdmin;

    private boolean canRead;
    private boolean canSendMessage;
    private boolean canManageConversation;
    private String cannotSendReason;
}