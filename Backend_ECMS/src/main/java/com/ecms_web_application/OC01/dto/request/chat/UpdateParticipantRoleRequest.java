package com.ecms_web_application.OC01.dto.request.chat;

import com.ecms_web_application.OC01.entity.enums.ParticipantRole;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class UpdateParticipantRoleRequest {

    /** Chỉ chấp nhận ADMIN hoặc MEMBER; OWNER chỉ đổi qua endpoint transfer-owner */
    @NotNull
    private ParticipantRole role;
}