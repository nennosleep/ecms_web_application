package com.ecms_web_application.OC01.dto.request.enrollment;

import com.ecms_web_application.OC01.entity.enums.EnrollmentStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;

public record RestoreEnrollmentRequest(
        @NotNull EnrollmentStatus targetStatus,
        @NotBlank String reason,
        LocalDate startDate,
        LocalDate endDate
) {}
