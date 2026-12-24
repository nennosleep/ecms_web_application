package com.ecms_web_application.OC01.service.impl.tuition;

import com.ecms_web_application.OC01.dto.request.NotificationRequest;
import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.entity.Invoice;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.event.TransferInvoiceCreatedEvent;
import com.ecms_web_application.OC01.repository.AccountRepository;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.InvoiceRepository;
import com.ecms_web_application.OC01.service.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.List;
import java.util.Map;

/** Gửi chuông cho kế toán khi chuyển khóa tạo hóa đơn 0đ. */
@Component
@RequiredArgsConstructor
@Slf4j
public class TransferInvoiceCreatedNotificationListener {
    private final InvoiceRepository invoiceRepository;
    private final CourseRepository courseRepository;
    private final AccountRepository accountRepository;
    private final NotificationService notificationService;

    @Async("notificationExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void notifyAccountants(TransferInvoiceCreatedEvent event) {
        try {
            Invoice invoice = invoiceRepository.findById(event.invoiceId()).orElse(null);
            if (invoice == null) return;

            List<Long> accountantIds = accountRepository.findByRoleCode("ACCOUNTANT").stream()
                    .filter(account -> Boolean.TRUE.equals(account.getIsActive()) && account.getDeletedAt() == null)
                    .map(Account::getId)
                    .distinct()
                    .toList();
            if (accountantIds.isEmpty()) {
                log.warn("[TransferInvoiceNotification] Không tìm thấy tài khoản ACCOUNTANT cho hóa đơn {}",
                        invoice.getInvoiceCode());
                return;
            }

            Course course = courseRepository.findById(invoice.getCourseId()).orElse(null);
            String courseTitle = course == null ? "Khóa học #" + invoice.getCourseId() : course.getTitle();
            String content = "Hóa đơn " + invoice.getInvoiceCode() + " cho khóa học '" + courseTitle
                    + "' được tạo do chuyển khóa. Số tiền: 0 đ; không thu thêm học phí.";

            notificationService.sendNotification(NotificationRequest.builder()
                    .senderAccountId(invoice.getCreatedBy())
                    .notificationType("INVOICE")
                    .title("Hóa đơn 0đ do chuyển khóa")
                    .content(content)
                    .referenceType("INVOICE")
                    .referenceId(invoice.getId())
                    .receiverAccountIds(accountantIds)
                    .priority("NORMAL")
                    .extraData(Map.of("url", "/admin/tuition", "invoiceCode", invoice.getInvoiceCode()))
                    .build());
        } catch (Exception ex) {
            log.warn("[TransferInvoiceNotification] Gửi chuông hóa đơn {} thất bại: {}",
                    event.invoiceId(), ex.getMessage());
        }
    }
}
