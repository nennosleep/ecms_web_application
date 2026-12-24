package com.ecms_web_application.OC01.dto.request.chat;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

/** Dùng chung cho pin / archive / mute cá nhân */
@Data
public class ToggleParticipantFlagRequest {

    @NotNull
    private Boolean value;
}