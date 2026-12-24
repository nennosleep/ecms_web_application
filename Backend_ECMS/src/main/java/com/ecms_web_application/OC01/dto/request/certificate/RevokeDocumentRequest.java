package com.ecms_web_application.OC01.dto.request.certificate;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class RevokeDocumentRequest {

    @NotBlank(message = "Lý do thu hồi văn bằng là bắt buộc")
    private String reason;
}