package com.ecms_web_application.OC01.service.impl.tuition;

import com.ecms_web_application.OC01.entity.Invoice;
import com.ecms_web_application.OC01.entity.enums.CourseType;
import com.ecms_web_application.OC01.entity.enums.CourseStatus;
import com.ecms_web_application.OC01.entity.enums.InvoiceStatus;
import com.ecms_web_application.OC01.entity.enums.InvoiceType;
import com.ecms_web_application.OC01.event.InvoicePaidEvent;
import com.ecms_web_application.OC01.repository.InvoiceRepository;
import com.ecms_web_application.OC01.service.EnrollmentService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;

/** Retries paid ONLINE and OFFLINE invoices whose enrollment transaction previously failed. */
@Slf4j
@Component
@RequiredArgsConstructor
public class PaidEnrollmentReconciliationJob {
    private static final int BATCH_SIZE = 50;

    private final InvoiceRepository invoiceRepository;
    private final EnrollmentService enrollmentService;
    private final ApplicationEventPublisher eventPublisher;
    private final PlatformTransactionManager transactionManager;

    @Scheduled(fixedDelayString = "${app.tuition.enrollment-retry-delay-ms:${app.tuition.online-enrollment-retry-delay-ms:60000}}")
    public void retryPaidInvoicesWithoutEnrollment() {
        for (CourseType courseType : List.of(CourseType.ONLINE, CourseType.OFFLINE)) {
            Long afterId = 0L;
            while (true) {
                List<Invoice> pending = invoiceRepository.findPaidInvoicesWithoutEnrollmentAfterId(
                        InvoiceType.TUITION_PAYMENT,
                        InvoiceStatus.PAID,
                        InvoiceType.REFUND,
                        InvoiceStatus.PAID,
                        courseType,
                        List.of(CourseStatus.PUBLISHED, CourseStatus.ONGOING),
                        afterId,
                        PageRequest.of(0, BATCH_SIZE));
                if (pending.isEmpty()) break;

                for (Invoice invoice : pending) {
                    afterId = invoice.getId();
                    try {
                        if (courseType == CourseType.ONLINE) {
                            enrollmentService.createOnlineFromPaidInvoice(invoice.getId());
                        } else {
                            enrollmentService.createOfflineAfterPayment(invoice.getId());
                        }
                        // Transactional listeners require a transaction to register their AFTER_COMMIT work.
                        new TransactionTemplate(transactionManager).executeWithoutResult(status ->
                                eventPublisher.publishEvent(new InvoicePaidEvent(invoice.getId())));
                        log.info("Đã tự động hoàn tất ghi danh {} cho hóa đơn thanh toán {}",
                                courseType, invoice.getInvoiceCode());
                    } catch (Exception ex) {
                        log.error("Chưa thể tự động ghi danh {} cho hóa đơn {}: {}",
                                courseType, invoice.getInvoiceCode(), ex.getMessage(), ex);
                    }
                }
            }
        }
    }
}
