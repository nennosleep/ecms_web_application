package com.ecms_web_application.OC01.service.impl.enrollment;

import com.ecms_web_application.OC01.dto.request.NotificationRequest;
import com.ecms_web_application.OC01.entity.Enrollment;
import com.ecms_web_application.OC01.entity.Student;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.enums.CompletionResult;
import com.ecms_web_application.OC01.entity.enums.EnrollmentStatus;
import com.ecms_web_application.OC01.event.EnrollmentCompletedEvent;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.EnrollmentRepository;
import com.ecms_web_application.OC01.repository.StudentRepository;
import com.ecms_web_application.OC01.service.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.List;
import java.util.Map;

/** Giảng viên xét hoàn thành → học viên nhận kết quả. */
@Component
@RequiredArgsConstructor
@Slf4j
public class EnrollmentCompletedNotificationListener {
    private final EnrollmentRepository enrollmentRepository;
    private final CourseRepository courseRepository;
    private final StudentRepository studentRepository;
    private final NotificationService notificationService;

    @Async("notificationExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void notifyStudent(EnrollmentCompletedEvent event) {
        try {
            Enrollment enrollment = enrollmentRepository.findById(event.enrollmentId()).orElse(null);
            if (enrollment == null || enrollment.getStatus() != EnrollmentStatus.COMPLETED
                    || enrollment.getStudentId() == null) {
                return;
            }
            Long studentAccountId = studentRepository.findById(enrollment.getStudentId())
                    .map(Student::getUserId)
                    .orElse(null);
            if (studentAccountId == null) return;

            Course course = courseRepository.findById(enrollment.getCourseId()).orElse(null);
            String courseTitle = course == null ? "Khóa học #" + enrollment.getCourseId() : course.getTitle();
            String result = event.result() == CompletionResult.PASSED ? "Đạt" : "Không đạt";

            notificationService.sendNotification(NotificationRequest.builder()
                    .senderAccountId(enrollment.getCompletedBy())
                    .notificationType("ENROLLMENT")
                    .title("Kết quả hoàn thành khóa học")
                    .content("Kết quả xét hoàn thành khóa học '" + courseTitle + "' của bạn: " + result + ".")
                    .referenceType("ENROLLMENT")
                    .referenceId(enrollment.getId())
                    .receiverAccountIds(List.of(studentAccountId))
                    .priority("HIGH")
                    .extraData(Map.of(
                            "targetUrl", "/student/courses/" + enrollment.getCourseId() + "/learn?tab=info",
                            "courseId", enrollment.getCourseId(),
                            "enrollmentId", enrollment.getId(),
                            "result", result))
                    .build());
        } catch (Exception ex) {
            log.warn("[EnrollmentCompletedNotification] Gửi chuông kết quả ghi danh {} thất bại: {}",
                    event.enrollmentId(), ex.getMessage());
        }
    }
}
