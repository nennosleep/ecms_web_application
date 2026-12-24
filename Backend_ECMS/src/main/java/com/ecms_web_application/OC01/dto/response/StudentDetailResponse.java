package com.ecms_web_application.OC01.dto.response;

import com.ecms_web_application.OC01.entity.StudentStatusLog;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
public class StudentDetailResponse extends StudentResponse {

    private List<GuardianResponse> guardians = new ArrayList<>();
    private List<AcademicHistoryResponse> academicHistories = new ArrayList<>();
    private List<StudentStatusLog> statusLogs = new ArrayList<>();

    // Hồ sơ 360°
    private List<EnrollmentSummary> enrollments = new ArrayList<>();
    private PlacementTestInfo placementTest;
    private List<QuizResultInfo> quizResults = new ArrayList<>();
    private List<CertificateInfo> certificates = new ArrayList<>();
    private List<InvoiceSummary> invoices = new ArrayList<>();
    private BigDecimal totalPaidAmount = BigDecimal.ZERO;
    private BigDecimal totalPendingAmount = BigDecimal.ZERO;

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class EnrollmentSummary {
        private Long enrollmentId;
        private Long courseId;
        private String courseCode;
        private String courseTitle;
        private String courseType;
        private String status;
        private LocalDateTime enrolledAt;
        private long totalMarkedSessions;
        private long presentCount;
        private long absentCount;
        private long excusedCount;
        private double attendanceRate;
        private int consecutiveAbsences;
        private boolean atRisk;
        private List<UpcomingSessionInfo> upcomingSessions;
    }

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class UpcomingSessionInfo {
        private Long sessionId;
        private Integer sessionNumber;
        private String title;
        private LocalDateTime startTime;
        private LocalDateTime endTime;
        private String roomName;
    }

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PlacementTestInfo {
        private String testStatus;
        private BigDecimal testScore;
        private String recommendedLevel;
        private LocalDateTime evaluatedAt;
        private String notes;
    }

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class QuizResultInfo {
        private Long attemptId;
        private String courseTitle;
        private String quizTitle;
        private BigDecimal score;
        private BigDecimal maxScore;
        private Boolean isPassed;
        private LocalDateTime submittedAt;
    }

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CertificateInfo {
        private Long id;
        private String documentKind;
        private String documentNo;
        private String courseTitle;
        private String cefrLevel;
        private String overallResult;
        private LocalDateTime issuedAt;
        private String status;
        private String pdfUrl;
    }

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class InvoiceSummary {
        private Long id;
        private String invoiceCode;
        private String courseTitle;
        private BigDecimal amount;
        private String status;
        private String type;
        private String paymentMethod;
        private LocalDateTime dueAt;
        private LocalDateTime paidAt;
        private LocalDateTime createdAt;
    }
}

