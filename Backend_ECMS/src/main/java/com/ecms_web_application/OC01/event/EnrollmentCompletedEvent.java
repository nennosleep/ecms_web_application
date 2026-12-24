package com.ecms_web_application.OC01.event;

import com.ecms_web_application.OC01.entity.enums.CompletionResult;

/** Phát sau khi giảng viên xét hoàn thành kết quả ghi danh. */
public record EnrollmentCompletedEvent(Long enrollmentId, CompletionResult result) { }
