package com.ecms_web_application.OC01.service.impl.course;

import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.enums.CourseType;
import com.ecms_web_application.OC01.entity.enums.EnrollmentStatus;
import com.ecms_web_application.OC01.entity.enums.CourseStatus;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.EnrollmentRepository;
import com.ecms_web_application.OC01.service.impl.enrollment.EnrollmentActivationScheduler;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

/**
 * Scheduler tự động chuyển COURSE:
 *   PUBLISHED → ONGOING khi đã đạt MIN_STUDENTS + tới ngày khai giảng.
 *
 * Spec State Transition dòng 7:
 *   "Khi COURSE đã đạt MIN_STUDENTS và thời gian thực tế đã đến ngày khai giảng,
 *    COURSE_SYSTEM tự động đóng cổng đăng ký và kích hoạt tính năng theo dõi PROGRESS."
 *
 * Chạy 00:05 mỗi ngày (Asia/Ho_Chi_Minh).
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class CourseActivationScheduler {
    private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");

    private final CourseRepository courseRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final EnrollmentActivationScheduler enrollmentActivationScheduler;

    @Scheduled(cron = "0 5 0 * * *", zone = "Asia/Ho_Chi_Minh")
    @Transactional
    public void activateStartedCourses() {
        LocalDate today = LocalDate.now(VIETNAM);
        int activated = 0;

        for (Course c : courseRepository.findByStatus(CourseStatus.PUBLISHED)) {
            if (c.getStartDate() == null || c.getStartDate().isAfter(today)) continue;

            int current = Math.toIntExact(enrollmentRepository.countByCourseIdAndStatusIn(
                    c.getId(), List.of(EnrollmentStatus.PENDING, EnrollmentStatus.ACTIVE)));
            int min = c.getMinStudents() != null ? c.getMinStudents() : 0;

            if (min > 0 && current >= min) {
                c.setStatus(CourseStatus.ONGOING);
                courseRepository.save(c);
                activated++;
                int activatedEnrollments = c.getCourseType() == CourseType.OFFLINE
                        ? enrollmentActivationScheduler.activatePendingEnrollmentsForCourse(c.getId())
                        : 0;
                log.info("[CourseActivation] PUBLISHED → ONGOING: courseId={}, current={}, min={}, activatedEnrollments={}",
                        c.getId(), current, min, activatedEnrollments);
            } else {
                // Không đủ min → log cảnh báo (manual CANCELLED nếu cần)
                log.warn("[CourseActivation] Course {} tới ngày khai giảng nhưng chưa đủ min (current={}, min={})",
                        c.getId(), current, min);
            }
        }
        if (activated > 0) log.info("[CourseActivation] Đã kích hoạt {} khóa học", activated);
    }
}
