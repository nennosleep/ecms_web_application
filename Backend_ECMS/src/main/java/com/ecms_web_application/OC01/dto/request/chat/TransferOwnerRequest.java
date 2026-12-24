package com.ecms_web_application.OC01.dto.request.chat;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class TransferOwnerRequest {

    @NotNull
    private Long newOwnerAccountId;
}