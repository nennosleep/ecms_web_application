package com.ecms_web_application.OC01.service.handler;

import com.ecms_web_application.OC01.config.SecurityUtils;
import com.ecms_web_application.OC01.dto.request.NotificationRequest;
import com.ecms_web_application.OC01.dto.request.request.RequestCreateRequest;
import com.ecms_web_application.OC01.dto.request.request.RequestReviewRequest;
import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.entity.Enrollment;
import com.ecms_web_application.OC01.entity.enums.RequestType;
import com.ecms_web_application.OC01.entity.request.Request;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import com.ecms_web_application.OC01.repository.AccountRepository;
import com.ecms_web_application.OC01.repository.EnrollmentRepository;
import com.ecms_web_application.OC01.service.IssuedDocumentService;
import com.ecms_web_application.OC01.service.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Stream;

/**
 * Handler cho RequestType.CERTIFICATE_REQUEST (targetEntityType = ENROLLMENT, approverRoleCode = ACADEMIC_ADMIN).
 * - validateCreate : kiểm tra quyền + enrollment tồn tại
 * - onCreate       : DRAFT -> PENDING_APPROVAL + thông báo cho ACADEMIC_ADMIN / ADMIN kèm extraData
 * - onApprove      : PENDING_APPROVAL -> ISSUED + render PDF/QR + thông báo học viên & người trình duyệt
 * - onReject       : PENDING_APPROVAL -> DRAFT + thông báo lý do từ chối cho người trình duyệt
 * - onCancel       : PENDING_APPROVAL -> DRAFT
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class CertificateRequestHandler implements RequestHandler {

    private final EnrollmentRepository enrollmentRepository;
    private final AccountRepository accountRepository;
    private final IssuedDocumentService issuedDocumentService;
    private final NotificationService notificationService;

    @Override
    public RequestType supportedType() {
        return RequestType.CERTIFICATE_REQUEST;
    }

    // ============================================================
    // VALIDATE — kiểm tra quyền + enrollment
    // ============================================================
    @Override
    public void validateCreate(RequestCreateRequest req, RequestType type) {
        Long currentId = SecurityUtils.requireCurrentAccountId();

        if (req.getTargetEntityId() == null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "Yêu cầu cấp chứng chỉ phải chỉ định enrollmentId (targetEntityId)");
        }

        Enrollment enrollment = enrollmentRepository.findById(req.getTargetEntityId())
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND,
                        "Không tìm thấy bản ghi ghi danh (enrollmentId=" + req.getTargetEntityId() + ")"));

        String documentKind = extractString(req.getPayload(), "documentKind");
        if (!"CERTIFICATE".equalsIgnoreCase(documentKind)) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Bảng điểm được công bố sau khi xét hoàn thành và không cần gửi duyệt cấp chứng chỉ");
        }
        Long documentId = extractLong(req.getPayload(), "issuedDocumentId");
        if (documentId == null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Thiếu issuedDocumentId trong yêu cầu duyệt chứng chỉ");
        }
        issuedDocumentService.validateCertificateApprovalPrerequisites(documentId, enrollment.getId(), null);

        boolean isStaffOrTeacher = SecurityUtils.hasRole("ADMIN")
                || SecurityUtils.hasRole("ACADEMIC_ADMIN")
                || SecurityUtils.hasRole("STAFF")
                || SecurityUtils.hasRole("TEACHER")
                || SecurityUtils.hasRole("INSTRUCTOR");
        if (!isStaffOrTeacher) {
            log.warn("[CertificateRequestHandler] User {} không có quyền gửi duyệt chứng chỉ cho enrollment {}",
                    currentId, enrollment.getId());
            throw new ErrorHandler(HttpStatus.FORBIDDEN,
                    "Bạn không có quyền gửi yêu cầu phê duyệt chứng chỉ/bảng điểm");
        }
    }
    // ============================================================
    // onCreate — DRAFT -> PENDING_APPROVAL + Thông báo ACADEMIC_ADMIN / ADMIN
    // ============================================================
    @Override
    public void onCreate(Request request, RequestCreateRequest req) {
        Long documentId = extractLong(req.getPayload(), "issuedDocumentId");
        String documentKind = extractString(req.getPayload(), "documentKind");

        issuedDocumentService.markPendingApprovalFromRequest(
                documentId, request.getTargetEntityId(), documentKind);

        log.info("[CertificateRequestHandler] DRAFT -> PENDING_APPROVAL, enrollmentId={}, docId={}",
                request.getTargetEntityId(), documentId);

        notifyApproversOnSubmitted(request, documentId, documentKind);
    }

    private void notifyApproversOnSubmitted(Request request, Long documentId, String documentKind) {
        try {
            Long requesterId = request.getRequesterId();
            List<Long> approverIds = Stream.concat(
                            accountRepository.findByRoleCode("ACADEMIC_ADMIN").stream(),
                            accountRepository.findByRoleCode("ADMIN").stream()
                    )
                    .filter(a -> Boolean.TRUE.equals(a.getIsActive()) && a.getDeletedAt() == null)
                    .map(Account::getId)
                    .filter(id -> !Objects.equals(id, requesterId))
                    .distinct()
                    .toList();

            if (approverIds.isEmpty()) {
                log.warn("[CertificateRequestHandler] Không tìm thấy ACADEMIC_ADMIN/ADMIN active để gửi thông báo cho request {}",
                        request.getRequestCode());
                return;
            }

            Map<String, Object> extra = buildExtraData(request, documentId, documentKind, "PENDING_APPROVAL");

            NotificationRequest noti = NotificationRequest.builder()
                    .senderAccountId(requesterId)
                    .receiverAccountIds(approverIds)
                    .notificationType("CERTIFICATE_SUBMITTED")
                    .title("Yêu cầu phê duyệt phát hành văn bằng mới")
                    .content(String.format("%s (%s) vừa được gửi yêu cầu phê duyệt.",
                            request.getTitle(), request.getRequestCode()))
                    .referenceType("ISSUED_DOCUMENT")
                    .referenceId(documentId != null ? documentId : request.getTargetEntityId())
                    .extraData(extra)
                    .priority("HIGH")
                    .sendEmail(false)
                    .build();

            notificationService.sendNotification(noti);
        } catch (Exception e) {
            log.warn("[CertificateRequestHandler] Gửi thông báo cho người duyệt thất bại (request={}): {}",
                    request.getRequestCode(), e.getMessage());
        }
    }

    // ============================================================
    // onApprove — PENDING_APPROVAL -> ISSUED + Render PDF & Thông báo
    // ============================================================
    @Override
    public void onApprove(Request request, RequestReviewRequest review) {
        Long documentId = extractLong(request.getPayload(), "issuedDocumentId");
        String documentKind = extractString(request.getPayload(), "documentKind");

        issuedDocumentService.approveAndPublishFromRequest(
                documentId, request.getTargetEntityId(), documentKind, request.getResolvedBy());

        log.info("[CertificateRequestHandler] PENDING_APPROVAL -> ISSUED, enrollmentId={}, docId={}",
                request.getTargetEntityId(), documentId);

        notifyRequesterResult(
                request,
                documentId,
                documentKind,
                "ISSUED",
                "CERTIFICATE_APPROVED",
                "Yêu cầu cấp văn bằng đã được phê duyệt",
                String.format("%s (%s) đã được phê duyệt và xuất bản chính thức cho học viên.",
                        request.getTitle(), request.getRequestCode())
        );
    }

    // ============================================================
    // onReject — PENDING_APPROVAL -> DRAFT + Thông báo người trình duyệt
    // ============================================================
    @Override
    public void onReject(Request request, RequestReviewRequest review) {
        Long documentId = extractLong(request.getPayload(), "issuedDocumentId");
        String documentKind = extractString(request.getPayload(), "documentKind");

        issuedDocumentService.returnToDraftFromRequest(
                documentId, request.getTargetEntityId(), documentKind);

        log.info("[CertificateRequestHandler] PENDING_APPROVAL -> DRAFT (rejected), enrollmentId={}, docId={}",
                request.getTargetEntityId(), documentId);

        String reason = (review != null && StringUtils.hasText(review.getNote()))
                ? review.getNote().trim()
                : request.getRejectReason();

        notifyRequesterResult(
                request,
                documentId,
                documentKind,
                "DRAFT",
                "CERTIFICATE_REJECTED",
                "Yêu cầu cấp văn bằng bị từ chối",
                String.format("%s (%s) bị từ chối và đã trả về bản nháp để chỉnh sửa.%s",
                        request.getTitle(), request.getRequestCode(),
                        StringUtils.hasText(reason) ? " Lý do: " + reason : "")
        );
    }

    // ============================================================
    // onCancel — PENDING_APPROVAL -> DRAFT
    // ============================================================
    @Override
    public void onCancel(Request request) {
        Long documentId = extractLong(request.getPayload(), "issuedDocumentId");
        String documentKind = extractString(request.getPayload(), "documentKind");

        issuedDocumentService.returnToDraftFromRequest(
                documentId, request.getTargetEntityId(), documentKind);

        log.info("[CertificateRequestHandler] PENDING_APPROVAL -> DRAFT (cancelled), enrollmentId={}, docId={}",
                request.getTargetEntityId(), documentId);
    }

    // ============================================================
    // HELPERS
    // ============================================================
    private void notifyRequesterResult(
            Request request, Long documentId, String documentKind,
            String docStatus, String notiType, String title, String content) {
        try {
            Long currentActorId = SecurityUtils.getCurrentAccountId();
            Long requesterId = request.getRequesterId();
            if (requesterId == null || Objects.equals(requesterId, currentActorId)) {
                return;
            }

            Map<String, Object> extra = buildExtraData(request, documentId, documentKind, docStatus);

            notificationService.sendNotification(NotificationRequest.builder()
                    .senderAccountId(currentActorId)
                    .receiverAccountIds(List.of(requesterId))
                    .notificationType(notiType)
                    .title(title)
                    .content(content)
                    .referenceType("ISSUED_DOCUMENT")
                    .referenceId(documentId != null ? documentId : request.getTargetEntityId())
                    .extraData(extra)
                    .priority("HIGH")
                    .sendEmail(true)
                    .build());
        } catch (Exception e) {
            log.warn("[CertificateRequestHandler] Gửi thông báo kết quả duyệt thất bại (request={}): {}",
                    request.getRequestCode(), e.getMessage());
        }
    }

    private Map<String, Object> buildExtraData(
            Request request, Long documentId, String documentKind, String docStatus) {
        Map<String, Object> extra = new LinkedHashMap<>();
        if (documentId != null) extra.put("issuedDocumentId", documentId);
        if (documentKind != null) extra.put("documentKind", documentKind);
        if (docStatus != null) extra.put("status", docStatus);
        if (request.getTargetEntityId() != null) extra.put("enrollmentId", request.getTargetEntityId());
        if (request.getPayload() != null) {
            if (request.getPayload().get("documentNo") != null) {
                extra.put("documentNo", request.getPayload().get("documentNo"));
            }
            if (request.getPayload().get("courseId") != null) {
                extra.put("courseId", request.getPayload().get("courseId"));
            }
            if (request.getPayload().get("studentId") != null) {
                extra.put("studentId", request.getPayload().get("studentId"));
            }
        }
        if (request.getId() != null) extra.put("requestId", request.getId());
        if (request.getRequestCode() != null) extra.put("requestCode", request.getRequestCode());
        if (request.getRequestType() != null) extra.put("requestType", request.getRequestType().getCode());
        return extra;
    }

    private Long extractLong(Map<String, Object> payload, String key) {
        if (payload == null || payload.get(key) == null) return null;
        Object val = payload.get(key);
        if (val instanceof Number num) return num.longValue();
        try {
            return Long.parseLong(val.toString().trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private String extractString(Map<String, Object> payload, String key) {
        if (payload == null || payload.get(key) == null) return null;
        return String.valueOf(payload.get(key));
    }
}
