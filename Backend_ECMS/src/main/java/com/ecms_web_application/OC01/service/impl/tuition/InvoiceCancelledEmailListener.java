package com.ecms_web_application.OC01.service.impl.tuition;

import com.ecms_web_application.OC01.entity.Invoice;
import com.ecms_web_application.OC01.entity.Lead;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.enums.InvoiceStatus;
import com.ecms_web_application.OC01.entity.enums.InvoiceType;
import com.ecms_web_application.OC01.event.InvoiceCancelledEvent;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.InvoiceRepository;
import com.ecms_web_application.OC01.repository.LeadRepository;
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
public class InvoiceCancelledEmailListener {
    private final InvoiceRepository invoiceRepository;
    private final LeadRepository leadRepository;
    private final CourseRepository courseRepository;
    private final EmailService emailService;

    /** Notify the payer only after cancellation commits; email errors do not undo cancellation. */
    @Async("notificationExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void sendInvoiceCancelledEmail(InvoiceCancelledEvent event) {
        Invoice invoice = invoiceRepository.findById(event.invoiceId()).orElse(null);
        if (invoice == null || invoice.getType() != InvoiceType.TUITION_PAYMENT
                || invoice.getStatus() != InvoiceStatus.CANCELLED) {
            return;
        }

        Lead lead = invoice.getLeadId() == null
                ? null : leadRepository.findById(invoice.getLeadId()).orElse(null);
        if (invoice.getStudentId() != null || (lead != null && lead.getStudentId() != null)) {
            log.info("[InvoiceCancellation] Không gửi email hủy cho hóa đơn học viên cũ {}",
                    invoice.getInvoiceCode());
            return;
        }

        String recipient = firstNonBlank(lead == null ? null : lead.getEmail(), invoice.getPayerEmail());
        if (recipient == null) {
            log.warn("[InvoiceCancellation] Không gửi email {}: không tìm thấy email người nộp",
                    invoice.getInvoiceCode());
            return;
        }

        Course course = courseRepository.findById(invoice.getCourseId()).orElse(null);
        String courseTitle = course == null ? "Khóa học #" + invoice.getCourseId() : course.getTitle();
        String fullName = firstNonBlank(lead == null ? null : lead.getFullName(), invoice.getPayerName());
        if (fullName == null) fullName = "bạn";

        try {
            emailService.sendTuitionInvoiceCancelledEmail(
                    recipient, fullName, invoice.getInvoiceCode(), courseTitle,
                    invoice.getAmount(), invoice.getReason());
            log.info("[InvoiceCancellation] Đã gửi email hủy hóa đơn {} tới {}",
                    invoice.getInvoiceCode(), recipient);
        } catch (Exception ex) {
            log.warn("[InvoiceCancellation] Gửi email hủy hóa đơn {} tới {} thất bại: {}",
                    invoice.getInvoiceCode(), recipient, ex.getMessage());
        }
    }

    private String firstNonBlank(String primary, String fallback) {
        if (primary != null && !primary.isBlank()) return primary.trim();
        if (fallback != null && !fallback.isBlank()) return fallback.trim();
        return null;
    }
}
