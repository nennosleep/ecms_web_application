package com.ecms_web_application.OC01.dto.request.chat;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class MarkReadRequest {

    /** ID tin nhắn cuối cùng user đã đọc */
    @NotNull
    private Long lastReadMessageId;
}