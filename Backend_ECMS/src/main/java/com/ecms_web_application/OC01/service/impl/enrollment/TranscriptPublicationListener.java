package com.ecms_web_application.OC01.service.impl.enrollment;

import com.ecms_web_application.OC01.event.EnrollmentCompletedEvent;
import com.ecms_web_application.OC01.service.IssuedDocumentService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/** Publishes transcript-only course scores after the completion transaction commits. */
@Component
@RequiredArgsConstructor
@Slf4j
public class TranscriptPublicationListener {

    private final IssuedDocumentService issuedDocumentService;

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void publishTranscript(EnrollmentCompletedEvent event) {
        try {
            issuedDocumentService.publishTranscriptForCompletedEnrollment(event.enrollmentId());
        } catch (Exception ex) {
            log.error("[TranscriptPublication] Không thể công bố bảng điểm enrollmentId={}: {}",
                    event.enrollmentId(), ex.getMessage(), ex);
        }
    }
}
