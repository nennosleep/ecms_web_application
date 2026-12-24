package com.ecms_web_application.OC01.dto.response.tuition;

import com.ecms_web_application.OC01.entity.PaymentWebhookLog;
import com.ecms_web_application.OC01.entity.enums.WebhookProcessingStatus;

import java.time.LocalDateTime;

/** Dữ liệu đối soát đã loại bỏ payload thô và các thông tin giao dịch nhạy cảm. */
public record PaymentReconciliationResponse(
        Long id,
        Long invoiceId,
        String gateway,
        boolean signatureValid,
        WebhookProcessingStatus processingStatus,
        String processingNote,
        LocalDateTime receivedAt,
        LocalDateTime processedAt
) {
    public static PaymentReconciliationResponse from(PaymentWebhookLog log) {
        return new PaymentReconciliationResponse(log.getId(), log.getInvoiceId(), log.getGateway(),
                log.isSignatureValid(), log.getProcessingStatus(), log.getProcessingNote(),
                log.getReceivedAt(), log.getProcessedAt());
    }
}
