package com.ecms_web_application.OC01.event;

/** Published after course progress changes so ONLINE completion checks read committed progress. */
public record OnlineEnrollmentCompletionCheckEvent(Long enrollmentId, Long courseId) {}
