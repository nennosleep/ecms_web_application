package com.ecms_web_application.OC01.service.impl.enrollment;

import com.ecms_web_application.OC01.entity.Enrollment;
import com.ecms_web_application.OC01.entity.enums.EnrollmentStatus;
import com.ecms_web_application.OC01.repository.EnrollmentRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.ZoneId;

@Component
@RequiredArgsConstructor
@Slf4j
public class EnrollmentHoldExpirationScheduler {
    private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");

    private final EnrollmentRepository enrollmentRepository;
    private final EnrollmentHoldExpirationService expirationService;

    /** Hạn bảo lưu có hiệu lực hết ngày holdEndDate; thông báo từ ngày hôm sau. */
    @Scheduled(cron = "0 5 0 * * *", zone = "Asia/Ho_Chi_Minh")
    public void notifyExpiredHolds() {
        LocalDate today = LocalDate.now(VIETNAM);
        int notified = 0;
        for (Enrollment enrollment : enrollmentRepository
                .findByStatusAndHoldEndDateBeforeAndHoldExpirationNotifiedAtIsNull(
                        EnrollmentStatus.RESERVED, today)) {
            try {
                if (expirationService.notifyExpiredHold(enrollment.getId(), today)) notified++;
            } catch (Exception ex) {
                log.warn("[EnrollmentHoldExpiration] Không thể thông báo ghi danh {}: {}",
                        enrollment.getId(), ex.getMessage());
            }
        }
        if (notified > 0) {
            log.info("[EnrollmentHoldExpiration] Đã gửi thông báo hết hạn bảo lưu cho {} ghi danh", notified);
        }
    }
}
