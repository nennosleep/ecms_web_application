package com.ecms_web_application.OC01.service.impl.tuition;

import com.ecms_web_application.OC01.dto.request.NotificationRequest;
import com.ecms_web_application.OC01.entity.Invoice;
import com.ecms_web_application.OC01.entity.Student;
import com.ecms_web_application.OC01.entity.enums.InvoiceStatus;
import com.ecms_web_application.OC01.entity.enums.InvoiceType;
import com.ecms_web_application.OC01.event.InvoiceRefundedEvent;
import com.ecms_web_application.OC01.repository.InvoiceRepository;
import com.ecms_web_application.OC01.repository.StudentRepository;
import com.ecms_web_application.OC01.service.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Kế toán ghi nhận hoàn tiền → học viên nhận chuông xác nhận. */
@Component
@RequiredArgsConstructor
@Slf4j
public class RefundRecordedNotificationListener {
    private final InvoiceRepository invoiceRepository;
    private final StudentRepository studentRepository;
    private final NotificationService notificationService;

    @Async("notificationExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void notifyStudent(InvoiceRefundedEvent event) {
        try {
            Invoice refund = invoiceRepository.findById(event.refundInvoiceId()).orElse(null);
            if (refund == null || refund.getType() != InvoiceType.REFUND
                    || refund.getStatus() != InvoiceStatus.PAID || refund.getStudentId() == null) {
                return;
            }
            Long studentAccountId = studentRepository.findById(refund.getStudentId())
                    .map(Student::getUserId)
                    .orElse(null);
            if (studentAccountId == null) return;

            Invoice original = refund.getOriginalInvoiceId() == null ? null
                    : invoiceRepository.findById(refund.getOriginalInvoiceId()).orElse(null);
            String invoiceCode = original == null ? refund.getInvoiceCode() : original.getInvoiceCode();
            String amountText = String.format("%,.0f đ", refund.getAmount());
            String reason = refund.getReason() == null || refund.getReason().isBlank()
                    ? "" : ". Lý do: " + refund.getReason().trim();

            Map<String, Object> extraData = new HashMap<>();
            extraData.put("url", "/student/tuition");
            extraData.put("invoiceCode", invoiceCode);
            extraData.put("refundCode", refund.getInvoiceCode());

            notificationService.sendNotification(NotificationRequest.builder()
                    .senderAccountId(refund.getConfirmedBy())
                    .notificationType("INVOICE")
                    .title("Hoàn tiền thành công")
                    .content("Hóa đơn " + invoiceCode + " đã hoàn tiền thành công số tiền "
                            + amountText + reason + ".")
                    .referenceType("INVOICE")
                    .referenceId(original == null ? refund.getId() : original.getId())
                    .receiverAccountIds(List.of(studentAccountId))
                    .priority("NORMAL")
                    .extraData(extraData)
                    .build());
        } catch (Exception ex) {
            log.warn("[RefundRecordedNotification] Gửi chuông hoàn tiền {} thất bại: {}",
                    event.refundInvoiceId(), ex.getMessage());
        }
    }
}
