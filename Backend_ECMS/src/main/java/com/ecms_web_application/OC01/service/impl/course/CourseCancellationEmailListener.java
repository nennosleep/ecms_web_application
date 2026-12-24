package com.ecms_web_application.OC01.service.impl.course;

import com.ecms_web_application.OC01.entity.Student;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.event.CourseCancellationEmailEvent;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.StudentRepository;
import com.ecms_web_application.OC01.service.EmailService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.List;

/** Gửi email hủy khóa cho học viên sau khi việc hủy đã được commit. */
@Component
@RequiredArgsConstructor
@Slf4j
public class CourseCancellationEmailListener {
    private final CourseRepository courseRepository;
    private final StudentRepository studentRepository;
    private final EmailService emailService;

    @Async("notificationExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void sendCancellationEmails(CourseCancellationEmailEvent event) {
        try {
            Course course = courseRepository.findById(event.courseId()).orElse(null);
            if (course == null) return;

            List<Long> studentIds = event.studentIds();
            if (studentIds == null || studentIds.isEmpty()) return;

            for (Student student : studentRepository.findAllById(studentIds)) {
                if (student.getEmail() == null || student.getEmail().isBlank()) continue;
                try {
                    emailService.sendCourseCancellationEmail(
                            student.getEmail(), student.getFullName(), course.getTitle(),
                            course.getCode(), event.reason());
                } catch (Exception ex) {
                    log.warn("[CourseCancellationEmail] Gửi email cho học viên {} của khóa {} thất bại: {}",
                            student.getId(), event.courseId(), ex.getMessage());
                }
            }
        } catch (Exception ex) {
            log.warn("[CourseCancellationEmail] Gửi email hủy khóa {} thất bại: {}",
                    event.courseId(), ex.getMessage());
        }
    }
}
