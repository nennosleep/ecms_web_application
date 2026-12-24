package com.ecms_web_application.OC01.service.impl.chat;

import java.time.LocalDateTime;

public record ChatMessageSentEvent(
        Long conversationId,
        Long senderAccountId,
        Long messageId,
        LocalDateTime sentAt,
        String preview
) {}