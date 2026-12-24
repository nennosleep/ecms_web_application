package com.ecms_web_application.OC01.service.impl.tuition;

import com.ecms_web_application.OC01.entity.Invoice;
import com.ecms_web_application.OC01.entity.enums.InvoiceStatus;
import com.ecms_web_application.OC01.entity.enums.InvoiceType;
import com.ecms_web_application.OC01.event.CourseCancellationEmailEvent;
import com.ecms_web_application.OC01.event.InvoiceCancelledEvent;
import com.ecms_web_application.OC01.repository.InvoiceRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.context.ApplicationEventPublisher;

import java.util.List;

/** Hủy các hóa đơn chưa thanh toán sau khi khóa học được hủy. */
@Component
@RequiredArgsConstructor
@Slf4j
public class CourseCancellationInvoiceListener {
    private final InvoiceRepository invoiceRepository;
    private final ApplicationEventPublisher eventPublisher;

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void cancelUnpaidInvoices(CourseCancellationEmailEvent event) {
        try {
            List<Invoice> unpaidInvoices = invoiceRepository.findByCourseIdAndTypeAndStatusInForUpdate(
                    event.courseId(), InvoiceType.TUITION_PAYMENT,
                    List.of(InvoiceStatus.PENDING, InvoiceStatus.OVERDUE));
            for (Invoice invoice : unpaidInvoices) {
                invoice.setStatus(InvoiceStatus.CANCELLED);
                invoice.setReason("Khóa học bị hủy: " + event.reason().trim());
                invoiceRepository.save(invoice);
                eventPublisher.publishEvent(new InvoiceCancelledEvent(invoice.getId()));
            }
        } catch (Exception ex) {
            log.error("Không thể tự hủy các hóa đơn chưa thanh toán của khóa {}: {}",
                    event.courseId(), ex.getMessage(), ex);
        }
    }
}
