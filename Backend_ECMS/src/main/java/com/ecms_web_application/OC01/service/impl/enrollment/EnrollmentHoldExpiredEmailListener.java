package com.ecms_web_application.OC01.service.impl.enrollment;

import com.ecms_web_application.OC01.entity.Enrollment;
import com.ecms_web_application.OC01.entity.Student;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.event.EnrollmentHoldExpiredEvent;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.EnrollmentRepository;
import com.ecms_web_application.OC01.repository.StudentRepository;
import com.ecms_web_application.OC01.service.EmailService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
@RequiredArgsConstructor
@Slf4j
public class EnrollmentHoldExpiredEmailListener {
    private final EnrollmentRepository enrollmentRepository;
    private final StudentRepository studentRepository;
    private final CourseRepository courseRepository;
    private final EmailService emailService;

    @Async("notificationExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void sendHoldExpiredEmail(EnrollmentHoldExpiredEvent event) {
        try {
            Enrollment enrollment = enrollmentRepository.findById(event.enrollmentId()).orElse(null);
            if (enrollment == null || enrollment.getHoldExpirationNotifiedAt() == null) return;
            Student student = studentRepository.findById(enrollment.getStudentId()).orElse(null);
            if (student == null || student.getEmail() == null || student.getEmail().isBlank()) return;
            Course course = courseRepository.findById(enrollment.getCourseId()).orElse(null);
            String courseTitle = course == null ? "khóa học #" + enrollment.getCourseId() : course.getTitle();
            emailService.sendEnrollmentHoldExpiredEmail(
                    student.getEmail(), student.getFullName(), courseTitle, enrollment.getHoldEndDate());
        } catch (Exception ex) {
            log.warn("[EnrollmentHoldExpiration] Gửi email hết hạn bảo lưu cho ghi danh {} thất bại: {}",
                    event.enrollmentId(), ex.getMessage());
        }
    }
}
