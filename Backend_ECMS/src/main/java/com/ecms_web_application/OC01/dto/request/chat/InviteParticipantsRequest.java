package com.ecms_web_application.OC01.dto.request.chat;

import jakarta.validation.constraints.NotEmpty;
import lombok.Data;

import java.util.List;

@Data
public class InviteParticipantsRequest {

    @NotEmpty(message = "Cần ít nhất 1 accountId để mời")
    private List<Long> accountIds;
}