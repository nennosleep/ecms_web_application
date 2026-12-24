package com.ecms_web_application.OC01.dto.response.certificate;

import lombok.Builder;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.Map;

@Getter
@Setter
@Builder
public class DocumentVerificationResponse {
    private boolean valid;
    private String status;
    private String documentKind;
    private String documentNo;
    private String verificationCode;
    private String studentName;
    private String studentCode;
    private String courseTitle;
    private String courseCode;
    private String certificateTypeName;
    private String issuerName;
    private Map<String, Object> scores;
    private String cefrLevel;
    private String overallResult;
    private LocalDateTime issuedAt;
    private LocalDateTime expiresAt;
    private boolean expired;
    private LocalDateTime revokedAt;
    private String revokedReason;
    private boolean integrityVerified;
}