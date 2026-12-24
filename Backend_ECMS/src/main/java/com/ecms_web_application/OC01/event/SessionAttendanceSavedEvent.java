package com.ecms_web_application.OC01.event;

import com.ecms_web_application.OC01.entity.enums.AttendanceStatus;

import java.util.Map;

/** Map enrollmentId → trạng thái điểm danh vừa được lưu cho một buổi học. */
public record SessionAttendanceSavedEvent(
        Long sessionId,
        Long courseId,
        Map<Long, AttendanceStatus> statuses) { }
