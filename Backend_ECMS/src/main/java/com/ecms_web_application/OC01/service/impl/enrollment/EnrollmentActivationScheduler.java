package com.ecms_web_application.OC01.service.impl.enrollment;

import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.Enrollment;
import com.ecms_web_application.OC01.entity.EnrollmentStatusLog;
import com.ecms_web_application.OC01.entity.enums.CourseStatus;
import com.ecms_web_application.OC01.entity.enums.CourseType;
import com.ecms_web_application.OC01.entity.enums.EnrollmentStatus;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.EnrollmentRepository;
import com.ecms_web_application.OC01.repository.EnrollmentStatusLogRepository;
import com.ecms_web_application.OC01.event.EnrollmentStatusChangedEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;

@Component
@RequiredArgsConstructor
@Slf4j
public class EnrollmentActivationScheduler {
    private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");

    private final EnrollmentRepository enrollmentRepository;
    private final EnrollmentStatusLogRepository statusLogRepository;
    private final CourseRepository courseRepository;
    private final ApplicationEventPublisher eventPublisher;

    @Scheduled(cron = "0 5 1 * * *", zone = "Asia/Ho_Chi_Minh")
    @Transactional
    public void activateStartedOfflineEnrollments() {
        int activated = 0;
        LocalDate today = LocalDate.now(VIETNAM);
        for (Enrollment enrollment : enrollmentRepository.findByStatus(EnrollmentStatus.PENDING)) {
            Course course = courseRepository.findById(enrollment.getCourseId()).orElse(null);
            if (!isCourseEligibleForEnrollmentActivation(course, today)) {
                continue;
            }
            activateEnrollment(enrollment);
            activated++;
        }
        if (activated > 0) log.info("Activated {} offline enrollments on course start date", activated);
    }

    /** Kích hoạt các ghi danh PENDING của một khóa học khi khóa chính thức khai giảng. */
    @Transactional
    public int activatePendingEnrollmentsForCourse(Long courseId) {
        int activated = 0;
        for (Enrollment enrollment : enrollmentRepository.findByCourseIdAndStatus(courseId, EnrollmentStatus.PENDING)) {
            activateEnrollment(enrollment);
            activated++;
        }
        return activated;
    }

    private boolean isCourseEligibleForEnrollmentActivation(Course course, LocalDate today) {
        return course != null
                && course.getCourseType() == CourseType.OFFLINE
                && course.getStatus() == CourseStatus.ONGOING
                && course.getStartDate() != null
                && !course.getStartDate().isAfter(today);
    }

    private void activateEnrollment(Enrollment enrollment) {
        enrollment.setStatus(EnrollmentStatus.ACTIVE);
        enrollment.setUpdatedAt(LocalDateTime.now());
        enrollmentRepository.save(enrollment);

        EnrollmentStatusLog logEntry = new EnrollmentStatusLog();
        logEntry.setEnrollmentId(enrollment.getId());
        logEntry.setOldStatus(EnrollmentStatus.PENDING);
        logEntry.setNewStatus(EnrollmentStatus.ACTIVE);
        logEntry.setReason("Tự động kích hoạt khi khóa học chính thức khai giảng");
        statusLogRepository.save(logEntry);

        eventPublisher.publishEvent(new EnrollmentStatusChangedEvent(
                enrollment.getId(), EnrollmentStatus.PENDING, EnrollmentStatus.ACTIVE,
                logEntry.getReason(), null));
    }
}
