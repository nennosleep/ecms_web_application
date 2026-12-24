package com.ecms_web_application.OC01.service.impl.enrollment;

import com.ecms_web_application.OC01.event.OnlineEnrollmentCompletionCheckEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/** Checks completion only after the progress update is committed. */
@Component
@RequiredArgsConstructor
@Slf4j
public class OnlineEnrollmentAutoCompletionListener {
    private final OnlineEnrollmentAutoCompletionService autoCompletionService;

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void completeIfReady(OnlineEnrollmentCompletionCheckEvent event) {
        try {
            autoCompletionService.completeIfEligible(event.enrollmentId(), event.courseId());
        } catch (Exception ex) {
            log.error("Không thể tự động xét hoàn thành ghi danh ONLINE {}: {}",
                    event.enrollmentId(), ex.getMessage(), ex);
        }
    }
}
