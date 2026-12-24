package com.ecms_web_application.OC01.event;

import com.ecms_web_application.OC01.entity.enums.EnrollmentStatus;

/** Phát sau khi ghi danh đổi trạng thái, dùng cho chuông/email theo từng chuyển trạng thái. */
public record EnrollmentStatusChangedEvent(
        Long enrollmentId,
        EnrollmentStatus oldStatus,
        EnrollmentStatus newStatus,
        String reason,
        Long actorId) {
}
