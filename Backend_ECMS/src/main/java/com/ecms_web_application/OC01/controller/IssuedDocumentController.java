package com.ecms_web_application.OC01.controller;

import com.ecms_web_application.OC01.dto.request.certificate.IssueDocumentRequest;
import com.ecms_web_application.OC01.dto.request.certificate.RevokeDocumentRequest;
import com.ecms_web_application.OC01.dto.request.certificate.SubmitDocumentApprovalRequest;
import com.ecms_web_application.OC01.dto.request.certificate.UpdateDraftDocumentRequest;
import com.ecms_web_application.OC01.dto.response.certificate.DocumentVerificationResponse;
import com.ecms_web_application.OC01.dto.response.certificate.IssuedDocumentResponse;
import com.ecms_web_application.OC01.dto.response.certificate.ScoreImportResult;
import com.ecms_web_application.OC01.dto.response.request.RequestDetailResponse;
import com.ecms_web_application.OC01.service.IssuedDocumentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/issued-documents")
@RequiredArgsConstructor
public class IssuedDocumentController {

    private final IssuedDocumentService issuedDocumentService;

    /** 1. Tạo bản nháp bảng điểm / chứng chỉ (status = DRAFT) để nhập điểm trước khi xuất */
    @PostMapping("/draft")
    @PreAuthorize("hasAnyRole('ADMIN', 'ACADEMIC_ADMIN', 'STAFF', 'INSTRUCTOR')")
    public ResponseEntity<IssuedDocumentResponse> createDraft(
            @Valid @RequestBody IssueDocumentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(issuedDocumentService.createDraft(request));
    }

    /** 2. Cập nhật điểm số / xếp loại trên bản nháp (DRAFT) */
    @PutMapping("/{id}/draft")
    @PreAuthorize("hasAnyRole('ADMIN', 'ACADEMIC_ADMIN', 'STAFF', 'INSTRUCTOR')")
    public ResponseEntity<IssuedDocumentResponse> updateDraft(
            @PathVariable Long id,
            @RequestBody UpdateDraftDocumentRequest request) {
        return ResponseEntity.ok(issuedDocumentService.updateDraft(id, request));
    }

    /** 3. Xóa bản nháp (DRAFT) */
    @DeleteMapping("/{id}/draft")
    @PreAuthorize("hasAnyRole('ADMIN', 'ACADEMIC_ADMIN', 'STAFF', 'INSTRUCTOR')")
    public ResponseEntity<Void> deleteDraft(@PathVariable Long id) {
        issuedDocumentService.deleteDraft(id);
        return ResponseEntity.noContent().build();
    }

    /** 4. Gửi yêu cầu phê duyệt sang module Request (DRAFT -> PENDING_APPROVAL) */
    @PostMapping("/{id}/submit-approval")
    @PreAuthorize("hasAnyRole('ADMIN', 'ACADEMIC_ADMIN', 'STAFF', 'INSTRUCTOR')")
    public ResponseEntity<RequestDetailResponse> submitForApproval(
            @PathVariable Long id,
            @RequestBody(required = false) SubmitDocumentApprovalRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(issuedDocumentService.submitForApproval(id, request));
    }

    /** 4b. Gửi duyệt danh sách chứng chỉ bản nháp của cả khóa học */
    @PostMapping("/courses/{courseId}/submit-approval")
    @PreAuthorize("hasAnyRole('ADMIN', 'ACADEMIC_ADMIN', 'STAFF', 'INSTRUCTOR')")
    public ResponseEntity<RequestDetailResponse> submitCourseCertificatesForApproval(
            @PathVariable Long courseId,
            @RequestBody(required = false) SubmitDocumentApprovalRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(issuedDocumentService.submitCourseCertificatesForApproval(courseId, request));
    }

    /** 5. Chốt phát hành chính thức bản nháp / chờ duyệt -> ISSUED & sinh PDF */
    @PostMapping("/{id}/publish")
    @PreAuthorize("hasAnyRole('ADMIN', 'ACADEMIC_ADMIN')")
    public ResponseEntity<IssuedDocumentResponse> publishDocument(@PathVariable Long id) {
        return ResponseEntity.ok(issuedDocumentService.publishDocument(id));
    }

    /** 6. Cấp & phát hành trực tiếp 1 bước cho 1 enrollment (status = ISSUED) */
    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'ACADEMIC_ADMIN')")
    public ResponseEntity<IssuedDocumentResponse> issueDocument(
            @Valid @RequestBody IssueDocumentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(issuedDocumentService.issueDocument(request));
    }

    /** 7. Tạo nháp hoặc cấp hàng loạt cho toàn bộ học viên đã COMPLETED của 1 khóa học */
    @PostMapping("/courses/{courseId}/issue-bulk")
    @PreAuthorize("hasAnyRole('ADMIN', 'ACADEMIC_ADMIN', 'STAFF', 'INSTRUCTOR')")
    public ResponseEntity<List<IssuedDocumentResponse>> issueBulkForCourse(
            @PathVariable Long courseId,
            @RequestParam(required = false) String documentKind,
            @RequestParam(defaultValue = "true") boolean asDraft) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(issuedDocumentService.issueBulkForCourse(courseId, documentKind, asDraft));
    }

    /** 8. Thu hồi văn bằng đã phát hành */
    @PatchMapping("/{id}/revoke")
    @PreAuthorize("hasAnyRole('ADMIN', 'ACADEMIC_ADMIN')")
    public ResponseEntity<IssuedDocumentResponse> revokeDocument(
            @PathVariable Long id,
            @Valid @RequestBody RevokeDocumentRequest request) {
        return ResponseEntity.ok(issuedDocumentService.revokeDocument(id, request));
    }

    /** 9. Tải file Excel mẫu nhập điểm chứng chỉ theo quy ước của khóa học */
    @GetMapping("/courses/{courseId}/score-template")
    @PreAuthorize("hasAnyRole('ADMIN', 'ACADEMIC_ADMIN', 'STAFF', 'INSTRUCTOR')")
    public ResponseEntity<byte[]> downloadCourseScoreTemplate(@PathVariable Long courseId) {
        byte[] bytes = issuedDocumentService.generateCourseScoreTemplate(courseId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"course-" + courseId + "-certificate-scores-template.xlsx\"")
                .contentType(MediaType.parseMediaType(
                        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .body(bytes);
    }

    /** 10. Import bảng điểm chứng chỉ hàng loạt từ file Excel (.xlsx) vào bản nháp DRAFT */
    @PostMapping(value = "/courses/{courseId}/import-scores", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('ADMIN', 'ACADEMIC_ADMIN', 'STAFF', 'INSTRUCTOR')")
    public ResponseEntity<ScoreImportResult> importCourseScores(
            @PathVariable Long courseId,
            @RequestPart("file") MultipartFile file) {
        return ResponseEntity.ok(issuedDocumentService.importCourseScoresFromExcel(courseId, file));
    }

    /** Xem chi tiết 1 văn bằng */
    @GetMapping("/{id}")
    public ResponseEntity<IssuedDocumentResponse> getById(@PathVariable Long id) {
        return ResponseEntity.ok(issuedDocumentService.getById(id));
    }

    /** Danh sách văn bằng (kể cả DRAFT/PENDING_APPROVAL) trong 1 khóa học */
    @GetMapping("/courses/{courseId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'ACADEMIC_ADMIN', 'STAFF', 'INSTRUCTOR')")
    public ResponseEntity<List<IssuedDocumentResponse>> getByCourse(
            @PathVariable Long courseId,
            @RequestParam(required = false) String documentKind,
            @RequestParam(required = false) String status) {
        return ResponseEntity.ok(issuedDocumentService.getByCourse(courseId, documentKind, status));
    }

    /** Danh sách văn bằng của 1 học viên */
    @GetMapping("/students/{studentId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'ACADEMIC_ADMIN', 'STAFF')")
    public ResponseEntity<List<IssuedDocumentResponse>> getByStudent(@PathVariable Long studentId) {
        return ResponseEntity.ok(issuedDocumentService.getByStudent(studentId));
    }

    /** Danh sách văn bằng đã phát hành của chính học viên đang đăng nhập */
    @GetMapping("/my")
    public ResponseEntity<List<IssuedDocumentResponse>> getMyDocuments() {
        return ResponseEntity.ok(issuedDocumentService.getMyDocuments());
    }

    /** Xem trước PDF văn bằng (bản nháp/chờ duyệt/chưa công bố) */
    @GetMapping("/{id}/preview")
    @PreAuthorize("hasAnyRole('ADMIN', 'ACADEMIC_ADMIN', 'STAFF', 'INSTRUCTOR')")
    public ResponseEntity<byte[]> previewPdf(@PathVariable Long id) {
        IssuedDocumentResponse doc = issuedDocumentService.getById(id);
        byte[] pdf = issuedDocumentService.previewPdf(id);
        String filename = doc.getDocumentNo() + "-preview.pdf";

        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + filename + "\"")
                .body(pdf);
    }

    /** Tải file PDF văn bằng từ private-storage */
    @GetMapping("/{id}/download")
    @PreAuthorize("hasAnyRole('ADMIN', 'ACADEMIC_ADMIN', 'STAFF', 'INSTRUCTOR', 'STUDENT')")
    public ResponseEntity<Resource> downloadPdf(@PathVariable Long id) {
        IssuedDocumentResponse doc = issuedDocumentService.getById(id);
        Resource pdfResource = issuedDocumentService.downloadPdf(id);
        String filename = doc.getDocumentNo() + ".pdf";

        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + filename + "\"")
                .body(pdfResource);
    }

    /** API công khai xác thực văn bằng qua mã QR / verificationCode */
    @GetMapping("/public/verify/{verificationCode}")
    public ResponseEntity<DocumentVerificationResponse> verifyPublic(
            @PathVariable String verificationCode) {
        return ResponseEntity.ok(issuedDocumentService.verifyPublic(verificationCode));
    }
}
