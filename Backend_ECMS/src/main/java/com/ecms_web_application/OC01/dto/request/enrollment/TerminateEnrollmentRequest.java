package com.ecms_web_application.OC01.dto.request.enrollment;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

import jakarta.validation.constraints.Positive;

@Data
public class TerminateEnrollmentRequest {
    @NotBlank
    private String reason;

    @Positive
    private Long targetCourseId;
}
