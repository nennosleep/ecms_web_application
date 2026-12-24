package com.ecms_web_application.OC01.dto.request.chat;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class BanParticipantRequest {

    @NotBlank(message = "Lý do ban là bắt buộc")
    @Size(max = 255)
    private String reason;
}