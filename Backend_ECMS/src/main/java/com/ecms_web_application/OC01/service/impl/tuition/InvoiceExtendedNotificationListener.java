package com.ecms_web_application.OC01.service.impl.tuition;

import com.ecms_web_application.OC01.dto.request.NotificationRequest;
import com.ecms_web_application.OC01.entity.Invoice;
import com.ecms_web_application.OC01.entity.Student;
import com.ecms_web_application.OC01.entity.enums.InvoiceStatus;
import com.ecms_web_application.OC01.entity.enums.InvoiceType;
import com.ecms_web_application.OC01.event.InvoiceExtendedEvent;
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

/** Chuông báo gia hạn hóa đơn cho học viên cũ (email gia hạn chỉ dành cho lead). */
@Component
@RequiredArgsConstructor
@Slf4j
public class InvoiceExtendedNotificationListener {
    private static final DateTimeFormatter DUE_FORMAT = DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy");

    private final InvoiceRepository invoiceRepository;
    private final StudentRepository studentRepository;
    private final TuitionPaymentLinkService paymentLinkService;
    private final NotificationService notificationService;

    @Async("notificationExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void notifyStudent(InvoiceExtendedEvent event) {
        try {
            Invoice invoice = invoiceRepository.findById(event.invoiceId()).orElse(null);
            if (invoice == null || invoice.getType() != InvoiceType.TUITION_PAYMENT
                    || invoice.getStatus() != InvoiceStatus.PENDING || invoice.getStudentId() == null) {
                return;
            }
            Long studentAccountId = studentRepository.findById(invoice.getStudentId())
                    .map(Student::getUserId)
                    .orElse(null);
            if (studentAccountId == null) return;

            String dueText = invoice.getDueAt() == null ? "" : ", hạn mới " + invoice.getDueAt().format(DUE_FORMAT);
            String content = "Hóa đơn " + invoice.getInvoiceCode() + " đã được gia hạn thành công"
                    + dueText + ". Vui lòng thanh toán sớm.";

            Map<String, Object> extraData = new HashMap<>();
            extraData.put("invoiceCode", invoice.getInvoiceCode());
            try {
                extraData.put("url", paymentLinkService.createPaymentRedirectUrl(invoice.getId()));
            } catch (Exception ex) {
                log.warn("[InvoiceExtendedNotification] Không tạo được link thanh toán cho hóa đơn {}: {}",
                        invoice.getInvoiceCode(), ex.getMessage());
            }

            notificationService.sendNotification(NotificationRequest.builder()
                    .senderAccountId(invoice.getConfirmedBy())
                    .notificationType("INVOICE")
                    .title("Hóa đơn đã được gia hạn thành công. Vui lòng thanh toán sớm")
                    .content(content)
                    .referenceType("INVOICE")
                    .referenceId(invoice.getId())
                    .receiverAccountIds(List.of(studentAccountId))
                    .priority("HIGH")
                    .extraData(extraData)
                    .build());
        } catch (Exception ex) {
            log.warn("[InvoiceExtendedNotification] Gửi chuông gia hạn hóa đơn {} thất bại: {}",
                    event.invoiceId(), ex.getMessage());
        }
    }
}
