package com.ecms_web_application.OC01.dto.response.certificate;

import lombok.Builder;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.Map;

@Getter
@Setter
@Builder
public class IssuedDocumentResponse {
    private Long id;
    private String documentKind;
    private String documentNo;
    private Long certificateTypeId;
    private String certificateTypeCode;
    private String certificateTypeName;
    private Long studentId;
    private String studentCode;
    private String studentName;
    private Long enrollmentId;
    private Long courseId;
    private String courseCode;
    private String courseTitle;
    private LocalDateTime issuedAt;
    private Long issuedBy;
    private LocalDateTime expiresAt;
    private String status;
    private boolean expired;
    private boolean editable;
    private String downloadUrl;
    private String verificationCode;
    private String verificationUrl;
    private Map<String, Object> snapshotData;
    private Map<String, Object> scores;
    private String cefrLevel;
    private String overallResult;
    private LocalDateTime revokedAt;
    private String revokedReason;
    private Long revokedBy;
    private LocalDateTime createdAt;
}