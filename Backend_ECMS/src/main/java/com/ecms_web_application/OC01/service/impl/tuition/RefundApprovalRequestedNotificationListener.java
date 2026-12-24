package com.ecms_web_application.OC01.service.impl.tuition;

import com.ecms_web_application.OC01.dto.request.NotificationRequest;
import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.entity.Invoice;
import com.ecms_web_application.OC01.entity.request.Request;
import com.ecms_web_application.OC01.event.RefundApprovalRequestedEvent;
import com.ecms_web_application.OC01.repository.AccountRepository;
import com.ecms_web_application.OC01.repository.InvoiceRepository;
import com.ecms_web_application.OC01.repository.RequestRepository;
import com.ecms_web_application.OC01.service.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

/** Kế toán gửi duyệt hoàn tiền → Admin nhận chuông. */
@Component
@RequiredArgsConstructor
@Slf4j
public class RefundApprovalRequestedNotificationListener {
    private final RequestRepository requestRepository;
    private final InvoiceRepository invoiceRepository;
    private final AccountRepository accountRepository;
    private final NotificationService notificationService;

    @Async("notificationExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void notifyAdmins(RefundApprovalRequestedEvent event) {
        try {
            Request request = requestRepository.findById(event.requestId()).orElse(null);
            Invoice invoice = invoiceRepository.findById(event.invoiceId()).orElse(null);
            List<Long> adminIds = accountRepository.findByRoleCode("ADMIN").stream()
                    .filter(a -> Boolean.TRUE.equals(a.getIsActive()) && a.getDeletedAt() == null)
                    .map(Account::getId)
                    .distinct()
                    .toList();
            if (request == null || invoice == null || adminIds.isEmpty()) return;

            String invoiceCode = invoice.getInvoiceCode();
            String amountText = formatAmount(request.getPayload() == null
                    ? null : request.getPayload().get("amount"));
            String reason = request.getPayload() == null || request.getPayload().get("reason") == null
                    ? (request.getDescription() != null ? request.getDescription() : "(không có)")
                    : String.valueOf(request.getPayload().get("reason"));

            notificationService.sendNotification(NotificationRequest.builder()
                    .senderAccountId(event.requesterId())
                    .notificationType("REQUEST")
                    .title("Yêu cầu phê duyệt hoàn tiền mới")
                    .content("Yêu cầu " + request.getRequestCode() + " đề xuất hoàn tiền hóa đơn "
                            + invoiceCode + " (số tiền dự kiến " + amountText + "). Lý do: " + reason + ".")
                    .referenceType("REQUEST")
                    .referenceId(request.getId())
                    .receiverAccountIds(adminIds)
                    .priority("HIGH")
                    .extraData(Map.of(
                            "targetUrl", "/admin/requests?tab=finance&requestId=" + request.getId(),
                            "requestCode", request.getRequestCode(),
                            "invoiceCode", invoiceCode,
                            "requestType", "INVOICE_REFUND"))
                    .build());
        } catch (Exception ex) {
            log.warn("[RefundRequestNotification] Gửi chuông yêu cầu hoàn tiền {} thất bại: {}",
                    event.requestId(), ex.getMessage());
        }
    }

    private String formatAmount(Object value) {
        if (value == null) return "0 đ";
        try {
            BigDecimal amount = value instanceof BigDecimal bd ? bd : new BigDecimal(String.valueOf(value));
            return String.format("%,.0f đ", amount);
        } catch (NumberFormatException ex) {
            return String.valueOf(value) + " đ";
        }
    }
}
