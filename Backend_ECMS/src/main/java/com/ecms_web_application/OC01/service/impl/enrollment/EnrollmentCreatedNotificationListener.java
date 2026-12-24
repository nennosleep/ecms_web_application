package com.ecms_web_application.OC01.service.impl.enrollment;

import com.ecms_web_application.OC01.dto.request.NotificationRequest;
import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.entity.Enrollment;
import com.ecms_web_application.OC01.entity.Invoice;
import com.ecms_web_application.OC01.entity.Student;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.enums.InvoiceStatus;
import com.ecms_web_application.OC01.entity.enums.InvoiceType;
import com.ecms_web_application.OC01.event.EnrollmentCreatedEvent;
import com.ecms_web_application.OC01.repository.AccountRepository;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.EnrollmentRepository;
import com.ecms_web_application.OC01.repository.InvoiceRepository;
import com.ecms_web_application.OC01.repository.StudentRepository;
import com.ecms_web_application.OC01.service.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Ghi danh thành công → học viên + Admin/Academic Admin + giảng viên khóa nhận chuông. */
@Component
@RequiredArgsConstructor
@Slf4j
public class EnrollmentCreatedNotificationListener {
    private final EnrollmentRepository enrollmentRepository;
    private final InvoiceRepository invoiceRepository;
    private final CourseRepository courseRepository;
    private final StudentRepository studentRepository;
    private final AccountRepository accountRepository;
    private final NotificationService notificationService;

    @Async("notificationExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void notifyEnrolled(EnrollmentCreatedEvent event) {
        try {
            Enrollment enrollment = enrollmentRepository.findById(event.enrollmentId()).orElse(null);
            if (enrollment == null) return;
            Course course = courseRepository.findById(enrollment.getCourseId()).orElse(null);
            String courseTitle = course == null ? "Khóa học #" + enrollment.getCourseId() : course.getTitle();

            Long studentAccountId = enrollment.getStudentId() == null ? null
                    : studentRepository.findById(enrollment.getStudentId())
                            .map(Student::getUserId).orElse(null);
            boolean paidTuition = enrollment.getInvoiceId() != null
                    && invoiceRepository.findById(enrollment.getInvoiceId())
                    .filter(invoice -> invoice.getType() == InvoiceType.TUITION_PAYMENT
                            && invoice.getStatus() == InvoiceStatus.PAID)
                    .isPresent();
            if (studentAccountId != null && !paidTuition) {
                send("Ghi danh khóa học thành công",
                        "Bạn đã được ghi danh thành công vào khóa học '" + courseTitle + "'.",
                        List.of(studentAccountId), "/student/courses", "HIGH",
                        enrollment, event.enrollmentId());
            }

            List<Long> staffIds = new ArrayList<>();
            staffIds.addAll(activeAccountIds("ADMIN"));
            staffIds.addAll(activeAccountIds("ACADEMIC_ADMIN"));
            List<Long> distinctStaffIds = staffIds.stream().distinct().toList();
            if (!distinctStaffIds.isEmpty()) {
                send("Ghi danh khóa học thành công",
                        "Ghi danh #" + event.enrollmentId() + " vào khóa học '" + courseTitle
                                + "' đã được tạo thành công.",
                        distinctStaffIds, "/admin/courses/" + enrollment.getCourseId()
                                + "?tab=enrollments&highlight=" + event.enrollmentId(),
                        "NORMAL", enrollment, event.enrollmentId());
            }
        } catch (Exception ex) {
            log.warn("[EnrollmentCreatedNotification] Gửi chuông ghi danh {} thất bại: {}",
                    event.enrollmentId(), ex.getMessage());
        }
    }

    private List<Long> activeAccountIds(String roleCode) {
        return accountRepository.findByRoleCode(roleCode).stream()
                .filter(a -> Boolean.TRUE.equals(a.getIsActive()) && a.getDeletedAt() == null)
                .map(Account::getId)
                .toList();
    }

    private void send(String title, String content, List<Long> receiverIds, String url,
                      String priority, Enrollment enrollment, Long enrollmentId) {
        notificationService.sendNotification(NotificationRequest.builder()
                .senderAccountId(enrollment.getEnrolledBy())
                .notificationType("ENROLLMENT")
                .title(title)
                .content(content)
                .referenceType("ENROLLMENT")
                .referenceId(enrollmentId)
                .receiverAccountIds(receiverIds)
                .priority(priority)
                .extraData(Map.of("url", url, "enrollmentId", enrollmentId,
                        "courseId", enrollment.getCourseId()))
                .build());
    }
}
