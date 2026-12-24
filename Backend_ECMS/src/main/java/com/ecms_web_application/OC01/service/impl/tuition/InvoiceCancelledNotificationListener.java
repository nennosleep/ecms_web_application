package com.ecms_web_application.OC01.service.impl.tuition;

import com.ecms_web_application.OC01.dto.request.NotificationRequest;
import com.ecms_web_application.OC01.entity.Invoice;
import com.ecms_web_application.OC01.entity.Student;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.enums.InvoiceStatus;
import com.ecms_web_application.OC01.entity.enums.InvoiceType;
import com.ecms_web_application.OC01.event.InvoiceCancelledEvent;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.InvoiceRepository;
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

/** Chuông báo hủy hóa đơn cho học viên kèm lý do (email hủy chỉ dành cho lead). */
@Component
@RequiredArgsConstructor
@Slf4j
public class InvoiceCancelledNotificationListener {
    private final InvoiceRepository invoiceRepository;
    private final CourseRepository courseRepository;
    private final StudentRepository studentRepository;
    private final NotificationService notificationService;

    @Async("notificationExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void notifyStudent(InvoiceCancelledEvent event) {
        try {
            Invoice invoice = invoiceRepository.findById(event.invoiceId()).orElse(null);
            if (invoice == null || invoice.getType() != InvoiceType.TUITION_PAYMENT
                    || invoice.getStatus() != InvoiceStatus.CANCELLED || invoice.getStudentId() == null) {
                return;
            }
            Long studentAccountId = studentRepository.findById(invoice.getStudentId())
                    .map(Student::getUserId)
                    .orElse(null);
            if (studentAccountId == null) return;

            Course course = courseRepository.findById(invoice.getCourseId()).orElse(null);
            String courseTitle = course == null ? "Khóa học #" + invoice.getCourseId() : course.getTitle();
            String reason = invoice.getReason() == null || invoice.getReason().isBlank()
                    ? "(không có)" : invoice.getReason().trim();
            String content = "Hóa đơn " + invoice.getInvoiceCode() + " cho khóa học '" + courseTitle
                    + "' đã hủy. Lý do: " + reason + ". Link thanh toán không còn hiệu lực.";

            notificationService.sendNotification(NotificationRequest.builder()
                    .senderAccountId(invoice.getConfirmedBy())
                    .notificationType("INVOICE")
                    .title("Hóa đơn đã hủy")
                    .content(content)
                    .referenceType("INVOICE")
                    .referenceId(invoice.getId())
                    .receiverAccountIds(List.of(studentAccountId))
                    .priority("HIGH")
                    .extraData(Map.of(
                            "url", "/student/tuition",
                            "invoiceCode", invoice.getInvoiceCode(),
                            "reason", reason))
                    .build());
        } catch (Exception ex) {
            log.warn("[InvoiceCancelledNotification] Gửi chuông hủy hóa đơn {} thất bại: {}",
                    event.invoiceId(), ex.getMessage());
        }
    }
}
