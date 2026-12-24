package com.ecms_web_application.OC01.dto.request.certificate;

import lombok.Getter;
import lombok.Setter;

import java.util.Map;

@Getter
@Setter
public class UpdateDraftDocumentRequest {

    /** Cập nhật bảng điểm chi tiết từng kỹ năng/môn */
    private Map<String, Object> scores;

    /** Ghi đè mức CEFR (nếu bỏ trống sẽ tự tính lại từ scores & cefrMapping) */
    private String cefrLevel;

    /** Ghi đè kết quả tổng (PASSED / FAILED / COMPLETED) */
    private String overallResult;

    /** Tùy chỉnh HTML/CSS mẫu in trước khi xuất PDF */
    private String templateHtml;
    private String templateCss;
}