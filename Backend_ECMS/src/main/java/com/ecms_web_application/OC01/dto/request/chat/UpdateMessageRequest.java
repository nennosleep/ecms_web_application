package com.ecms_web_application.OC01.dto.request.chat;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class UpdateMessageRequest {

    @NotBlank(message = "Nội dung không được để trống")
    @Size(max = 10_000)
    private String content;
}