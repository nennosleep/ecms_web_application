package com.ecms_web_application.OC01.service.impl.enrollment;

import com.ecms_web_application.OC01.dto.request.NotificationRequest;
import com.ecms_web_application.OC01.entity.Enrollment;
import com.ecms_web_application.OC01.entity.Student;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.enums.EnrollmentStatus;
import com.ecms_web_application.OC01.event.EnrollmentHoldExpiredEvent;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.EnrollmentRepository;
import com.ecms_web_application.OC01.repository.StudentRepository;
import com.ecms_web_application.OC01.service.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class EnrollmentHoldExpirationService {
    private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final String STUDENT_COURSES_URL = "/student/my-courses";

    private final EnrollmentRepository enrollmentRepository;
    private final StudentRepository studentRepository;
    private final CourseRepository courseRepository;
    private final NotificationService notificationService;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional
    public boolean notifyExpiredHold(Long enrollmentId, LocalDate today) {
        Enrollment enrollment = enrollmentRepository.findByIdForUpdate(enrollmentId).orElse(null);
        if (enrollment == null || enrollment.getStatus() != EnrollmentStatus.RESERVED
                || enrollment.getHoldEndDate() == null || !enrollment.getHoldEndDate().isBefore(today)
                || enrollment.getHoldExpirationNotifiedAt() != null) {
            return false;
        }

        Student student = studentRepository.findById(enrollment.getStudentId()).orElse(null);
        if (student == null) return false;
        Course course = courseRepository.findById(enrollment.getCourseId()).orElse(null);
        String courseTitle = course == null ? "khóa học #" + enrollment.getCourseId() : course.getTitle();
        String endDate = enrollment.getHoldEndDate().format(DATE_FORMAT);

        if (student.getUserId() != null) {
            notificationService.sendNotification(NotificationRequest.builder()
                    .notificationType("ENROLLMENT")
                    .title("Thời hạn bảo lưu đã kết thúc")
                    .content("Thời hạn bảo lưu khóa học '" + courseTitle + "' đã kết thúc ngày " + endDate
                            + ". Vui lòng liên hệ trung tâm để được tư vấn và sắp xếp khóa học tiếp theo phù hợp.")
                    .referenceType("ENROLLMENT")
                    .referenceId(enrollment.getId())
                    .receiverAccountIds(List.of(student.getUserId()))
                    .priority("HIGH")
                    .extraData(Map.of(
                            "url", STUDENT_COURSES_URL,
                            "enrollmentId", enrollment.getId(),
                            "courseId", enrollment.getCourseId(),
                            "courseTitle", courseTitle,
                            "holdEndDate", enrollment.getHoldEndDate().toString()))
                    .build());
        }

        enrollment.setHoldExpirationNotifiedAt(LocalDateTime.now(VIETNAM));
        enrollmentRepository.save(enrollment);
        eventPublisher.publishEvent(new EnrollmentHoldExpiredEvent(enrollment.getId()));
        return true;
    }
}
