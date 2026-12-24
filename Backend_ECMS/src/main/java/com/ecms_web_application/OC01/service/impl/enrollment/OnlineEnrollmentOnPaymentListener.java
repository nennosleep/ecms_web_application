package com.ecms_web_application.OC01.service.impl.enrollment;

import com.ecms_web_application.OC01.dto.request.NotificationRequest;
import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.Invoice;
import com.ecms_web_application.OC01.entity.Student;
import com.ecms_web_application.OC01.entity.enums.CourseType;
import com.ecms_web_application.OC01.entity.enums.InvoiceStatus;
import com.ecms_web_application.OC01.entity.enums.InvoiceType;
import com.ecms_web_application.OC01.entity.enums.PaymentMethod;
import com.ecms_web_application.OC01.event.InvoicePaidEvent;
import com.ecms_web_application.OC01.repository.AccountRepository;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.EnrollmentRepository;
import com.ecms_web_application.OC01.repository.InvoiceRepository;
import com.ecms_web_application.OC01.repository.LeadRepository;
import com.ecms_web_application.OC01.repository.StudentRepository;
import com.ecms_web_application.OC01.service.EnrollmentService;
import com.ecms_web_application.OC01.service.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.annotation.Order;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.List;
import java.util.Map;

@Slf4j
@Component
@RequiredArgsConstructor
@Order(2)
public class OnlineEnrollmentOnPaymentListener {
    private final InvoiceRepository invoiceRepository;
    private final CourseRepository courseRepository;
    private final StudentRepository studentRepository;
    private final AccountRepository accountRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final LeadRepository leadRepository;
    private final EnrollmentService enrollmentService;
    private final NotificationService notificationService;

    @org.springframework.core.annotation.Order(2)
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void createEnrollmentWhenPaid(InvoicePaidEvent event) {
        try {
            Invoice invoice = invoiceRepository.findById(event.invoiceId()).orElse(null);
            if (invoice == null || invoice.getType() != InvoiceType.TUITION_PAYMENT
                    || invoice.getStatus() != InvoiceStatus.PAID) return;

            if (invoice.getLeadId() != null) {
                leadRepository.findById(invoice.getLeadId()).ifPresent(lead -> {
                    lead.setNote("[MUA NGAY - ĐÃ THANH TOÁN] Khách đã thanh toán hóa đơn " + invoice.getInvoiceCode() + " (" + String.format("%,.0f đ", invoice.getAmount()) + ") & tự động ghi danh.");
                    if (!"CONSULTED".equalsIgnoreCase(lead.getStatus())) {
                        lead.setStatus("CONSULTED");
                        lead.setConsultedAt(java.time.LocalDateTime.now());
                    }
                    if (lead.getConvertedAt() == null) {
                        lead.setConvertedAt(java.time.LocalDateTime.now());
                    }
                    leadRepository.save(lead);
                });
            }
            Course course = courseRepository.findById(invoice.getCourseId()).orElse(null);
            if (course != null && course.getCourseType() == CourseType.ONLINE) {
                enrollmentService.createOnlineFromPaidInvoice(invoice.getId());
            }
        } catch (Exception ex) {
            // This AFTER_COMMIT listener must not prevent later listeners from sending the receipt.
            log.error("Không thể hoàn tất xử lý ghi danh ONLINE cho sự kiện thanh toán hóa đơn {}: {}",
                    event.invoiceId(), ex.getMessage(), ex);
        }
    }

    // Phải chạy trên executor riêng: listener này nằm ở AFTER_COMMIT của transaction thanh
    // toán, nếu gọi NotificationService (@Transactional) trên cùng thread thì thao tác ghi
    // sẽ tham gia transaction đã commit và bị rollback mất (không có bản ghi notification).
    @Async("notificationExecutor")
    @org.springframework.core.annotation.Order(3)
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void notifyWhenPaid(InvoicePaidEvent event) {
        try {
            Invoice invoice = invoiceRepository.findById(event.invoiceId()).orElse(null);
            if (invoice == null || invoice.getType() != InvoiceType.TUITION_PAYMENT
                    || invoice.getStatus() != InvoiceStatus.PAID) return;
            Course course = courseRepository.findById(invoice.getCourseId()).orElse(null);
            if (invoice.getPaymentMethod() == PaymentMethod.BANK_TRANSFER) {
                // Chuyển khoản đã thanh toán luôn phải báo kế toán, kể cả khi luồng khác
                // tắt các thông báo thanh toán mặc định để tránh gửi trùng.
                sendAccountantBankTransferNotification(invoice, course);
            }
            sendPaymentNotification(invoice, course);
            if (invoice.getPaymentMethod() == PaymentMethod.BANK_TRANSFER) return;
            if (!event.sendDefaultNotification()) return;
            sendAdminPaymentNotification(invoice, course);
        } catch (Exception ex) {
            // Notification failures must not prevent the paid-invoice email listener from running.
            log.warn("Không thể phát notification cho sự kiện thanh toán hóa đơn {}: {}",
                    event.invoiceId(), ex.getMessage(), ex);
        }
    }

    private void sendAdminPaymentNotification(Invoice invoice, Course course) {
        try {
            String courseName = course != null ? course.getTitle() : "Khóa học #" + invoice.getCourseId();
            String payer = invoice.getPayerName() != null && !invoice.getPayerName().isBlank()
                    ? invoice.getPayerName()
                    : "Học viên";
            NotificationRequest request = NotificationRequest.builder()
                    .notificationType("ORDER")
                    .title("Đơn mua khóa học thanh toán thành công")
                    .content(payer + " vừa thanh toán thành công khóa học '" + courseName + "' (Hóa đơn "
                            + invoice.getInvoiceCode() + ", "
                            + String.format("%,.0f đ", invoice.getAmount()) + ").")
                    .referenceType("invoice")
                    .referenceId(invoice.getId())
                    .receiverRole("ADMIN_AND_CONSULTANT")
                    .priority("HIGH")
                    .extraData(java.util.Map.of(
                            "url", "/admin/tuition",
                            "invoiceCode", invoice.getInvoiceCode()
                    ))
                    .build();
            notificationService.sendNotification(request);
            log.info("[PaymentNotification] Đã phát thông báo thanh toán thành công tới Admin/TVV cho hóa đơn {}", invoice.getInvoiceCode());
        } catch (Exception ex) {
            log.warn("Không gửi được notification thanh toán cho Admin: {}", ex.getMessage());
        }
    }

    /** Thanh toán chuyển khoản thành công → kế toán nhận chuông riêng. */
    private void sendAccountantBankTransferNotification(Invoice invoice, Course course) {
        try {
            List<Long> accountantIds = accountRepository.findByRoleCode("ACCOUNTANT").stream()
                    .filter(a -> Boolean.TRUE.equals(a.getIsActive()) && a.getDeletedAt() == null)
                    .map(Account::getId)
                    .distinct()
                    .toList();
            if (accountantIds.isEmpty()) {
                log.warn("Không tìm thấy tài khoản kế toán nhận thông báo cho hóa đơn {}",
                        invoice.getInvoiceCode());
                return;
            }

            String courseName = course != null ? course.getTitle() : "Khóa học #" + invoice.getCourseId();
            notificationService.sendNotification(NotificationRequest.builder()
                    .notificationType("INVOICE")
                    .title("Hóa đơn chuyển khoản đã được thanh toán")
                    .content("Hóa đơn " + invoice.getInvoiceCode() + " cho khóa học '" + courseName + "' ("
                            + String.format("%,.0f đ", invoice.getAmount()) + ") đã thanh toán bằng chuyển khoản.")
                    .referenceType("INVOICE")
                    .referenceId(invoice.getId())
                    .receiverAccountIds(accountantIds)
                    .priority("HIGH")
                    .extraData(Map.of(
                            "url", "/admin/tuition",
                            "invoiceCode", invoice.getInvoiceCode()))
                    .build());
            log.info("[PaymentNotification] Đã báo kế toán thanh toán chuyển khoản cho hóa đơn {}",
                    invoice.getInvoiceCode());
        } catch (Exception ex) {
            log.warn("Không gửi được notification thanh toán chuyển khoản cho kế toán: {}", ex.getMessage());
        }
    }

    private void sendPaymentNotification(Invoice invoice, Course course) {
        // The learner gets one final confirmation after the enrollment has committed.
        if (!enrollmentRepository.existsByInvoiceId(invoice.getId())) return;
        try {
            Long recipientAccountId = invoice.getStudentId() == null ? null
                    : studentRepository.findById(invoice.getStudentId())
                            .map(Student::getUserId).orElse(null);
            if (recipientAccountId == null) return;

            String courseName = course != null ? course.getTitle() : "Khóa học #" + invoice.getCourseId();
            NotificationRequest request = NotificationRequest.builder()
                    .notificationType("ORDER")
                    .title("Thanh toán và ghi danh thành công")
                    .content("Hóa đơn " + invoice.getInvoiceCode() + " cho khóa học '" + courseName + "' ("
                            + String.format("%,.0f đ", invoice.getAmount())
                            + ") đã thanh toán thành công và bạn đã được ghi danh.")
                    .referenceType("invoice")
                    .referenceId(invoice.getId())
                    .receiverAccountIds(List.of(recipientAccountId))
                    .priority("HIGH")
                    .build();
            notificationService.sendNotification(request);
        } catch (Exception ex) {
            log.warn("Không gửi được notification thanh toán: {}", ex.getMessage());
        }
    }
}
