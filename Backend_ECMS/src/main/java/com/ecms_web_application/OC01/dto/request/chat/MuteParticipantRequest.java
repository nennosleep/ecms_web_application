package com.ecms_web_application.OC01.dto.request.chat;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDateTime;

@Data
public class MuteParticipantRequest {

    /** Null = mute vô hạn (chỉ dùng kèm unban để gỡ) */
    @Future(message = "Thời điểm hết mute phải ở tương lai")
    private LocalDateTime mutedUntil;

    @Size(max = 255)
    private String reason;
}