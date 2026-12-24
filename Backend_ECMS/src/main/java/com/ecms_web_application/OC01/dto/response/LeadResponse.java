package com.ecms_web_application.OC01.dto.response;

import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Getter
@Setter
public class LeadResponse {

    private Long id;
    private String fullName;
    private String email;
    private String phone;
    private Long courseId;
    private Long studentId;
    private Long matchedStudentId;
    private String status;
    private LocalDateTime consultedAt;
    private String latestInteractionResult;
    private Boolean hasPaidInvoice;
    private Boolean hasEnrollment;
    private LocalDateTime convertedAt;
    private String sourceName;
    private String channelType;
    private Long sourceId;
    private Long assignedConsultantId;
    private String assignedConsultantName;
    private String assignedConsultantEmail;
    private String note;
    /** Lead đang có hóa đơn học phí ở trạng thái PENDING/PAID/OVERDUE. */
    private Boolean hasOpenInvoice;
    private String placementTestStatus;
    private BigDecimal placementTestScore;
    private String placementRecommendedLevel;
    private String placementTestNotes;
    private LocalDateTime placementEvaluatedAt;
    private LocalDateTime placementTestCreatedAt;
    private LocalDateTime claimedAt;
    private LocalDateTime nextFollowUpAt;
    private String lostReason;
    private Integer registrationCount;
    private Long duplicateCount;
    private String duplicateType; // PHONE | EMAIL | BOTH
    private String sharedContactWarning;
    private Integer leadScore;
    private String leadScoreTier; // HOT | WARM | COLD
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
