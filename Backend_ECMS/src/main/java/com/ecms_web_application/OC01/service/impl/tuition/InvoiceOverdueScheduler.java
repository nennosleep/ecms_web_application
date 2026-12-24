package com.ecms_web_application.OC01.service.impl.tuition;

import com.ecms_web_application.OC01.dto.request.NotificationRequest;
import com.ecms_web_application.OC01.entity.Invoice;
import com.ecms_web_application.OC01.entity.Lead;
import com.ecms_web_application.OC01.entity.Student;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.enums.CourseType;
import com.ecms_web_application.OC01.entity.enums.InvoiceStatus;
import com.ecms_web_application.OC01.entity.enums.InvoiceType;
import com.ecms_web_application.OC01.entity.enums.PaymentMethod;
import com.ecms_web_application.OC01.repository.AccountRepository;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.InvoiceRepository;
import com.ecms_web_application.OC01.repository.LeadRepository;
import com.ecms_web_application.OC01.repository.StudentRepository;
import com.ecms_web_application.OC01.service.EmailService;
import com.ecms_web_application.OC01.service.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * Job định kỳ: chuyển hóa đơn học phí PENDING của khóa OFFLINE đã qua hạn thanh toán
 * thành OVERDUE. Chạy mỗi 5 phút và chạy ngay khi khởi động backend để trạng thái lưu
 * trong DB khớp với hạn thanh toán mà học viên nhìn thấy trên trang thanh toán công khai
 * (trước đây job chỉ chạy lúc 01:00 mỗi ngày nên hóa đơn hết hạn giữa ngày vẫn hiển thị
 * "Chờ thanh toán" ở admin cho đến đêm hôm đó, và nếu server không chạy lúc 01:00 thì
 * trạng thái sai lệch mãi).
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class InvoiceOverdueScheduler {
    private static final DateTimeFormatter DUE_FORMAT = DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy");

    private final InvoiceRepository invoiceRepository;
    private final CourseRepository courseRepository;
    private final StudentRepository studentRepository;
    private final LeadRepository leadRepository;
    private final AccountRepository accountRepository;
    private final NotificationService notificationService;
    private final EmailService emailService;
    private final TuitionPaymentLinkService paymentLinkService;

    @Scheduled(fixedDelay = 300_000)
    @Transactional
    public void markOfflineInvoicesOverdue() {
        List<Invoice> overdueInvoices = new ArrayList<>();
        for (Invoice invoice : invoiceRepository.findDueInvoicesForUpdate(
                InvoiceType.TUITION_PAYMENT, InvoiceStatus.PENDING, LocalDateTime.now(), CourseType.OFFLINE)) {
            invoice.setStatus(InvoiceStatus.OVERDUE);
            overdueInvoices.add(invoice);
        }
        if (overdueInvoices.isEmpty()) return;

        log.info("Marked {} offline tuition invoices OVERDUE", overdueInvoices.size());
        List<Invoice> snapshot = List.copyOf(overdueInvoices);
        runAfterCommit(() -> snapshot.forEach(this::notifyOverdueInvoiceSafely));
    }

    /**
     * Nhắc 1 lần khi hóa đơn học phí OFFLINE chuyển khoản PENDING còn khoảng <= 3 giờ là hết hạn.
     * - Có tài khoản học viên: nhắc qua thông báo trong ứng dụng.
     * - Khách (chưa có tài khoản học viên): nhắc qua email.
     */
    @Scheduled(fixedDelay = 300_000)
    @Transactional
    public void remindUpcomingDueInvoices() {
        LocalDateTime now = LocalDateTime.now();
        List<Invoice> invoices = invoiceRepository.findInvoicesDueForReminderForUpdate(
                InvoiceType.TUITION_PAYMENT, InvoiceStatus.PENDING, PaymentMethod.BANK_TRANSFER,
                now, now.plusHours(3), CourseType.OFFLINE);
        if (invoices.isEmpty()) return;

        int reminded = 0;
        for (Invoice invoice : invoices) {
            try {
                remindInvoice(invoice);
                invoice.setDueReminderSentAt(now);
                reminded++;
            } catch (Exception ex) {
                log.warn("[InvoiceDueReminder] Không gửi được nhắc hạn cho hóa đơn {}: {}",
                        invoice.getInvoiceCode(), ex.getMessage());
            }
        }
        if (reminded > 0) {
            log.info("[InvoiceDueReminder] Đã nhắc hạn thanh toán cho {} hóa đơn OFFLINE chuyển khoản", reminded);
        }
    }

    private void remindInvoice(Invoice invoice) {
        Course course = courseRepository.findById(invoice.getCourseId()).orElse(null);
        String courseTitle = course == null ? "Khóa học #" + invoice.getCourseId() : course.getTitle();
        String dueText = invoice.getDueAt() == null ? "" : invoice.getDueAt().format(DUE_FORMAT);

        Long studentAccountId = resolveStudentAccountId(invoice);
        if (studentAccountId != null) {
            notifyStudent(invoice, studentAccountId, courseTitle, dueText);
            return;
        }

        sendGuestEmail(invoice, courseTitle);
    }

    private Long resolveStudentAccountId(Invoice invoice) {
        if (invoice.getStudentId() != null) {
            Long accountId = studentRepository.findById(invoice.getStudentId())
                    .map(Student::getUserId).orElse(null);
            if (accountId != null) return accountId;
        }
        if (invoice.getLeadId() != null) {
            Lead lead = leadRepository.findById(invoice.getLeadId()).orElse(null);
            if (lead != null && lead.getStudentId() != null) {
                return studentRepository.findById(lead.getStudentId())
                        .map(Student::getUserId).orElse(null);
            }
        }
        return null;
    }

    private void notifyStudent(Invoice invoice, Long studentAccountId, String courseTitle, String dueText) {
        String content = "Hóa đơn " + invoice.getInvoiceCode() + " cho khóa học '" + courseTitle
                + "' sẽ hết hạn thanh toán lúc " + dueText
                + ". Vui lòng thanh toán trước hạn.";
        notificationService.sendNotification(NotificationRequest.builder()
                .notificationType("INVOICE")
                .title("Nhắc thanh toán học phí (còn 3 giờ)")
                .content(content)
                .referenceType("INVOICE")
                .referenceId(invoice.getId())
                .receiverAccountIds(List.of(studentAccountId))
                .priority("HIGH")
                .extraData(Map.of(
                        "url", "/student/tuition",
                        "invoiceCode", invoice.getInvoiceCode()))
                .build());
    }

    private void notifyOverdueInvoiceSafely(Invoice invoice) {
        try {
            notifyOverdueInvoice(invoice);
        } catch (Exception ex) {
            log.warn("[InvoiceOverdue] Không gửi được thông báo quá hạn cho hóa đơn {}: {}",
                    invoice.getInvoiceCode(), ex.getMessage());
        }
    }

    private void notifyOverdueInvoice(Invoice invoice) {
        Course course = courseRepository.findById(invoice.getCourseId()).orElse(null);
        String courseTitle = course == null ? "Khóa học #" + invoice.getCourseId() : course.getTitle();
        String dueText = invoice.getDueAt() == null ? "" : invoice.getDueAt().format(DUE_FORMAT);

        List<Long> accountantIds = accountRepository.findByRoleCode("ACCOUNTANT").stream()
                .map(account -> account.getId())
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        notifyAccountantsOverdue(invoice, courseTitle, dueText, accountantIds);
        notifyStudentOverdue(invoice, courseTitle, dueText, accountantIds);
    }

    private void notifyAccountantsOverdue(Invoice invoice, String courseTitle, String dueText, List<Long> accountantIds) {
        if (accountantIds.isEmpty()) {
            log.warn("[InvoiceOverdue] Không tìm thấy tài khoản ACCOUNTANT cho hóa đơn {}", invoice.getInvoiceCode());
            return;
        }

        String content = "Hóa đơn " + invoice.getInvoiceCode() + " cho khóa học '" + courseTitle + "' đã quá hạn thanh toán"
                + (dueText.isBlank() ? "" : " (hạn: " + dueText + ")")
                + ". Vui lòng kiểm tra và xử lý.";

        notificationService.sendNotification(NotificationRequest.builder()
                .notificationType("INVOICE")
                .title("Hóa đơn học phí đã quá hạn")
                .content(content)
                .referenceType("INVOICE")
                .referenceId(invoice.getId())
                .receiverAccountIds(accountantIds)
                .priority("HIGH")
                .extraData(Map.of(
                        "url", "/admin/tuition",
                        "invoiceCode", invoice.getInvoiceCode()))
                .build());
    }

    private void notifyStudentOverdue(Invoice invoice, String courseTitle, String dueText, List<Long> accountantIds) {
        Set<Long> receiverIds = new LinkedHashSet<>();
        Long studentAccountId = resolveStudentAccountId(invoice);
        if (studentAccountId != null) {
            receiverIds.add(studentAccountId);
        }
        // Đơn online có thể lưu createdBy là account học viên nhưng chưa link studentId theo cùng path.
        if (invoice.getCreatedBy() != null && !accountantIds.contains(invoice.getCreatedBy())) {
            receiverIds.add(invoice.getCreatedBy());
        }
        if (receiverIds.isEmpty()) return;

        String content = "Hóa đơn " + invoice.getInvoiceCode() + " cho khóa học '" + courseTitle + "' đã quá hạn thanh toán"
                + (dueText.isBlank() ? "" : " (hạn: " + dueText + ")")
                + ". Vui lòng liên hệ trung tâm để được hỗ trợ.";

        notificationService.sendNotification(NotificationRequest.builder()
                .notificationType("INVOICE")
                .title("Hóa đơn học phí đã quá hạn")
                .content(content)
                .referenceType("INVOICE")
                .referenceId(invoice.getId())
                .receiverAccountIds(new ArrayList<>(receiverIds))
                .priority("HIGH")
                .extraData(Map.of(
                        "url", "/student/tuition",
                        "invoiceCode", invoice.getInvoiceCode()))
                .build());
    }

    private void runAfterCommit(Runnable action) {
        if (TransactionSynchronizationManager.isActualTransactionActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    action.run();
                }
            });
            return;
        }
        action.run();
    }

    private void sendGuestEmail(Invoice invoice, String courseTitle) {
        String recipient = resolveGuestEmail(invoice);
        if (recipient == null || recipient.isBlank()) {
            log.warn("[InvoiceDueReminder] Không tìm thấy email khách cho hóa đơn {}", invoice.getInvoiceCode());
            return;
        }
        String fullName = resolveGuestName(invoice);
        String paymentUrl = paymentLinkService.createPaymentRedirectUrl(invoice.getId());
        emailService.sendTuitionPaymentDueReminderEmail(
                recipient, fullName, invoice.getInvoiceCode(), courseTitle,
                invoice.getAmount(), invoice.getDueAt(), paymentUrl);
    }

    private String resolveGuestEmail(Invoice invoice) {
        String payerEmail = trimToNull(invoice.getPayerEmail());
        if (payerEmail != null) return payerEmail;
        if (invoice.getLeadId() != null) {
            return leadRepository.findById(invoice.getLeadId())
                    .map(Lead::getEmail)
                    .map(this::trimToNull)
                    .orElse(null);
        }
        return null;
    }

    private String resolveGuestName(Invoice invoice) {
        String payerName = trimToNull(invoice.getPayerName());
        if (payerName != null) return payerName;
        if (invoice.getLeadId() != null) {
            String leadName = leadRepository.findById(invoice.getLeadId())
                    .map(Lead::getFullName)
                    .map(this::trimToNull)
                    .orElse(null);
            if (leadName != null) return leadName;
        }
        return "bạn";
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
