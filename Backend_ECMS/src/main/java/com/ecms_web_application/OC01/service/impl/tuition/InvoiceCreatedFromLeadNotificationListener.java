package com.ecms_web_application.OC01.service.impl.tuition;

import com.ecms_web_application.OC01.dto.request.NotificationRequest;
import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.entity.Invoice;
import com.ecms_web_application.OC01.entity.Student;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.enums.InvoiceStatus;
import com.ecms_web_application.OC01.entity.enums.InvoiceType;
import com.ecms_web_application.OC01.entity.enums.PaymentMethod;
import com.ecms_web_application.OC01.event.InvoiceCreatedFromLeadEvent;
import com.ecms_web_application.OC01.repository.AccountRepository;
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

import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Thông báo chuông khi TVV/Admin tạo hóa đơn từ lead. */
@Component
@RequiredArgsConstructor
@Slf4j
public class InvoiceCreatedFromLeadNotificationListener {
    private static final DateTimeFormatter DUE_FORMAT = DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy");

    private final InvoiceRepository invoiceRepository;
    private final CourseRepository courseRepository;
    private final StudentRepository studentRepository;
    private final AccountRepository accountRepository;
    private final NotificationService notificationService;

    @Async("notificationExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void notifyInvoiceCreated(InvoiceCreatedFromLeadEvent event) {
        Invoice invoice = invoiceRepository.findById(event.invoiceId()).orElse(null);
        if (invoice == null || invoice.getType() != InvoiceType.TUITION_PAYMENT
                || (invoice.getStatus() != InvoiceStatus.PENDING && invoice.getStatus() != InvoiceStatus.PAID)) {
            return;
        }

        Course course = courseRepository.findById(invoice.getCourseId()).orElse(null);
        String courseTitle = course == null ? "Khóa học #" + invoice.getCourseId() : course.getTitle();
        String amountText = String.format("%,.0f đ", invoice.getAmount());
        boolean bankTransfer = invoice.getPaymentMethod() == PaymentMethod.BANK_TRANSFER;
        String title = bankTransfer
                ? "Hóa đơn chuyển khoản mới đang chờ thanh toán"
                : "Hóa đơn tiền mặt mới đã thanh toán thành công";
        String content = bankTransfer
                ? "Hóa đơn " + invoice.getInvoiceCode() + " cho khóa học '" + courseTitle + "' ("
                        + amountText + ") đang chờ thanh toán"
                        + (invoice.getDueAt() == null ? "" : ", hạn " + invoice.getDueAt().format(DUE_FORMAT))
                        + "."
                : "Hóa đơn " + invoice.getInvoiceCode() + " cho khóa học '" + courseTitle + "' ("
                        + amountText + ") đã thu tiền mặt thành công.";

        notifyAccountant(invoice, title, content);
        // Paid invoices get one final learner notification after enrollment succeeds.
        // Keep the creation notification only for pending bank-transfer invoices.
        if (invoice.getStatus() == InvoiceStatus.PENDING) {
            notifyStudent(invoice, event, bankTransfer, title, content);
        }
    }

    private void notifyAccountant(Invoice invoice, String title, String content) {
        List<Long> accountantIds = accountRepository.findByRoleCode("ACCOUNTANT").stream()
                .filter(a -> Boolean.TRUE.equals(a.getIsActive()) && a.getDeletedAt() == null)
                .map(Account::getId)
                .distinct()
                .toList();
        if (accountantIds.isEmpty()) {
            log.warn("[InvoiceCreatedNotification] Không tìm thấy tài khoản ACCOUNTANT cho hóa đơn {}",
                    invoice.getInvoiceCode());
            return;
        }
        send(invoice, accountantIds, title, content, "HIGH",
                Map.of("url", "/admin/tuition", "invoiceCode", invoice.getInvoiceCode()));
    }

    private void notifyStudent(Invoice invoice, InvoiceCreatedFromLeadEvent event, boolean bankTransfer,
                               String title, String content) {
        // Quyết định theo cờ chốt tại thời điểm tạo hóa đơn, không đọc lại invoice.studentId:
        // luồng ghi danh OFFLINE chạy sau commit có thể đã gán studentId cho khách hàng mới.
        if (!event.hadStudentAtCreation() || event.studentIdAtCreation() == null) return;
        Long studentAccountId = studentRepository.findById(event.studentIdAtCreation())
                .map(Student::getUserId)
                .orElse(null);
        if (studentAccountId == null) return;

        Map<String, Object> extraData = new HashMap<>();
        extraData.put("invoiceCode", invoice.getInvoiceCode());
        if (bankTransfer) extraData.put("url", "/student/tuition");
        send(invoice, List.of(studentAccountId), title, content, "NORMAL", extraData);
    }

    private void send(Invoice invoice, List<Long> receiverIds, String title, String content,
                      String priority, Map<String, Object> extraData) {
        try {
            notificationService.sendNotification(NotificationRequest.builder()
                    .senderAccountId(invoice.getCreatedBy())
                    .notificationType("INVOICE")
                    .title(title)
                    .content(content)
                    .referenceType("INVOICE")
                    .referenceId(invoice.getId())
                    .receiverAccountIds(receiverIds)
                    .priority(priority)
                    .extraData(extraData)
                    .build());
        } catch (Exception ex) {
            log.warn("[InvoiceCreatedNotification] Gửi thông báo hóa đơn {} thất bại: {}",
                    invoice.getInvoiceCode(), ex.getMessage());
        }
    }
}
