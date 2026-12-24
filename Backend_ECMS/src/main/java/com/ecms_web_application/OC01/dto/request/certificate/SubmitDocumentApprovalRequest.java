package com.ecms_web_application.OC01.dto.request.certificate;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class SubmitDocumentApprovalRequest {
    /** Tiêu đề yêu cầu phê duyệt (tùy chọn, nếu trống sẽ tự sinh theo tên học viên & khóa học) */
    private String title;

    /** Ghi chú / nhận xét của giảng viên hoặc giáo vụ gửi người duyệt */
    private String description;
}