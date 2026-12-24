package com.ecms_web_application.OC01.event;

import java.util.List;

/** Phát sau khi khóa học bị hủy để gửi email cho học viên sau khi transaction commit. */
public record CourseCancellationEmailEvent(
        Long courseId,
        String reason,
        List<Long> studentIds) { }
