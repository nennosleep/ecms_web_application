package com.ecms_web_application.OC01.dto.request.chat;

import com.ecms_web_application.OC01.entity.enums.MessagePermission;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class UpdateConversationSettingsRequest {

    @Size(max = 255)
    private String name;

    private MessagePermission messagePermission;
}