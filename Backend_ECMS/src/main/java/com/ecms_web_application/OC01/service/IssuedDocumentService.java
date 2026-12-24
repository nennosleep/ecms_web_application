package com.ecms_web_application.OC01.service;

import com.ecms_web_application.OC01.dto.request.certificate.IssueDocumentRequest;
import com.ecms_web_application.OC01.dto.request.certificate.RevokeDocumentRequest;
import com.ecms_web_application.OC01.dto.request.certificate.SubmitDocumentApprovalRequest;
import com.ecms_web_application.OC01.dto.request.certificate.UpdateDraftDocumentRequest;
import com.ecms_web_application.OC01.dto.response.certificate.DocumentVerificationResponse;
import com.ecms_web_application.OC01.dto.response.certificate.IssuedDocumentResponse;
import com.ecms_web_application.OC01.dto.response.certificate.ScoreImportResult;
import com.ecms_web_application.OC01.dto.response.request.RequestDetailResponse;
import org.springframework.core.io.Resource;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

public interface IssuedDocumentService {

    /** 1. Tạo bản nháp bảng điểm / chứng chỉ (status = DRAFT, chưa sinh PDF, học viên chưa thấy) */
    IssuedDocumentResponse createDraft(IssueDocumentRequest request);

    /** 2. Cập nhật điểm số / xếp loại trên bản nháp (chỉ khi status = DRAFT) */
    IssuedDocumentResponse updateDraft(Long id, UpdateDraftDocumentRequest request);

    /** 3. Xóa bản nháp (chỉ khi status = DRAFT) */
    void deleteDraft(Long id);

    /** 4. Gửi yêu cầu phê duyệt sang module Request (DRAFT -> PENDING_APPROVAL) */
    RequestDetailResponse submitForApproval(Long id, SubmitDocumentApprovalRequest request);

    /** Kiểm tra điều kiện gửi duyệt cho yêu cầu chứng chỉ tạo qua module Request. */
    void validateCertificateApprovalPrerequisites(Long documentId, Long enrollmentId, Long courseId);

    /** 4b. Gửi duyệt danh sách chứng chỉ bản nháp của cả khóa học */
    RequestDetailResponse submitCourseCertificatesForApproval(Long courseId, SubmitDocumentApprovalRequest request);

    /** 5. Phát hành trực tiếp hoặc chốt phát hành bản nháp/chờ duyệt -> ISSUED + render PDF */
    IssuedDocumentResponse publishDocument(Long id);

    /** 6. Cấp & phát hành trực tiếp 1 bước cho 1 enrollment (status = ISSUED) */
    IssuedDocumentResponse issueDocument(IssueDocumentRequest request);

    /** 7. Cấp hàng loạt cho học viên đã COMPLETED của 1 khóa học */
    List<IssuedDocumentResponse> issueBulkForCourse(Long courseId, String documentKind, boolean asDraft);

    /** Công bố bảng điểm tự động sau khi xét hoàn thành cho khóa không cấp chứng chỉ. */
    void publishTranscriptForCompletedEnrollment(Long enrollmentId);

    /** 8. Thu hồi văn bằng đã phát hành (ISSUED -> REVOKED) */
    IssuedDocumentResponse revokeDocument(Long id, RevokeDocumentRequest request);

    /** Các hàm nội bộ phục vụ CertificateRequestHandler khi duyệt / từ chối Request */
    void markPendingApprovalFromRequest(Long documentId, Long enrollmentId, String documentKind);
    void approveAndPublishFromRequest(Long documentId, Long enrollmentId, String documentKind, Long reviewerId);
    void returnToDraftFromRequest(Long documentId, Long enrollmentId, String documentKind);

    /** Queries & Download & Public Verify */
    IssuedDocumentResponse getById(Long id);
    List<IssuedDocumentResponse> getByCourse(Long courseId, String documentKind, String status);
    List<IssuedDocumentResponse> getByStudent(Long studentId);
    List<IssuedDocumentResponse> getMyDocuments();
    byte[] previewPdf(Long id);
    Resource downloadPdf(Long id);
    DocumentVerificationResponse verifyPublic(String verificationCode);

    /** Export & Import Excel bảng điểm theo khóa học */
    byte[] generateCourseScoreTemplate(Long courseId);
    ScoreImportResult importCourseScoresFromExcel(Long courseId, MultipartFile file);
}
