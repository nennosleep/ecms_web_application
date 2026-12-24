package com.ecms_web_application.OC01.dto.request.certificate;

import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

import java.util.Map;

@Getter
@Setter
public class IssueDocumentRequest {

    @NotNull(message = "enrollmentId không được để trống")
    private Long enrollmentId;

    /** CERTIFICATE hoặc TRANSCRIPT (mặc định CERTIFICATE nếu khóa học có certificateTypeId, ngược lại TRANSCRIPT) */
    private String documentKind;

    /** Tùy chọn ghi đè điểm chi tiết từng kỹ năng/môn (nếu không truyền sẽ tự tính từ Enrollment & QuizAttempt) */
    private Map<String, Object> scores;

    /** Tùy chọn ghi đè mức CEFR (vd: B1, B2, C1) */
    private String cefrLevel;

    /** Tùy chọn ghi đè kết quả (PASSED / FAILED / COMPLETED) */
    private String overallResult;

    /** Tùy chọn HTML/CSS tùy chỉnh cho từng văn bằng */
    private String templateHtml;
    private String templateCss;
}