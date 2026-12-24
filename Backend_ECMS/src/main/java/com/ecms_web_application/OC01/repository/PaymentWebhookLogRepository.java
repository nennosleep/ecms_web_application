package com.ecms_web_application.OC01.repository;

import com.ecms_web_application.OC01.entity.PaymentWebhookLog;
import com.ecms_web_application.OC01.generic.IRepository;
import org.springframework.stereotype.Repository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

@Repository
public interface PaymentWebhookLogRepository extends IRepository<PaymentWebhookLog, Long> {
    Page<PaymentWebhookLog> findAllByOrderByReceivedAtDesc(Pageable pageable);
    Page<PaymentWebhookLog> findAllByProcessingStatusOrderByReceivedAtDesc(
            com.ecms_web_application.OC01.entity.enums.WebhookProcessingStatus status, Pageable pageable);
}
