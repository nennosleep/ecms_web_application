package com.ecms_web_application.OC01.service.handler;

import com.ecms_web_application.OC01.config.SecurityUtils;
import com.ecms_web_application.OC01.dto.request.NotificationRequest;
import com.ecms_web_application.OC01.dto.request.request.RequestCreateRequest;
import com.ecms_web_application.OC01.dto.request.request.RequestReviewRequest;
import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.enums.RequestType;
import com.ecms_web_application.OC01.entity.request.Request;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import com.ecms_web_application.OC01.repository.AccountRepository;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.service.IssuedDocumentService;
import com.ecms_web_application.OC01.service.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Stream;

/**
 * Handler cho RequestType.COURSE_CERTIFICATE_APPROVAL (targetEntityType = COURSE, approver = ACADEMIC_ADMIN/ADMIN).
 * - validateCreate : kiểm tra quyền + khóa học tồn tại + danh sách chứng chỉ
 * - onCreate       : DRAFT -> PENDING_APPROVAL cho toàn bộ danh sách + thông báo ACADEMIC_ADMIN / ADMIN
 * - onApprove      : PENDING_APPROVAL -> ISSUED + render PDF/QR hàng loạt + thông báo người gửi
 * - onReject       : PENDING_APPROVAL -> DRAFT cho toàn bộ danh sách + thông báo lý do từ chối
 * - onCancel       : PENDING_APPROVAL -> DRAFT cho toàn bộ danh sách
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class CourseCertificateApprovalHandler implements RequestHandler {

    private final CourseRepository courseRepository;
    private final AccountRepository accountRepository;
    private final IssuedDocumentService issuedDocumentService;
    private final NotificationService notificationService;

    @Override
    public RequestType supportedType() {
        return RequestType.COURSE_CERTIFICATE_APPROVAL;
    }

    @Override
    public void validateCreate(RequestCreateRequest req, RequestType type) {
        if (req.getTargetEntityId() == null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Thiếu ID khóa học cần duyệt cấp chứng chỉ");
        }
        Course course = courseRepository.findById(req.getTargetEntityId())
                .filter(x -> x.getDeletedAt() == null)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Không tìm thấy khóa học"));
        if (course.getCertificateTypeId() == null) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Khóa học chỉ cấp bảng điểm; không cần gửi duyệt cấp chứng chỉ");
        }

        boolean isStaffOrTeacher = SecurityUtils.hasRole("ADMIN")
                || SecurityUtils.hasRole("ACADEMIC_ADMIN")
                || SecurityUtils.hasRole("STAFF")
                || SecurityUtils.hasRole("TEACHER")
                || SecurityUtils.hasRole("INSTRUCTOR");
        if (!isStaffOrTeacher) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN,
                    "Bạn không có quyền gửi duyệt danh sách cấp chứng chỉ cho khóa " + course.getCode());
        }
        List<BatchItem> items = extractItems(req.getPayload());
        if (items.isEmpty()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Danh sách chứng chỉ gửi duyệt không được để trống");
        }
        for (BatchItem item : items) {
            issuedDocumentService.validateCertificateApprovalPrerequisites(
                    item.documentId(), item.enrollmentId(), course.getId());
        }
    }

    @Override
    public void onCreate(Request request, RequestCreateRequest req) {
        List<BatchItem> items = extractItems(req.getPayload());
        for (BatchItem item : items) {
            issuedDocumentService.markPendingApprovalFromRequest(
                    item.documentId(), item.enrollmentId(), item.documentKind());
        }
        log.info("[CourseCertificateApprovalHandler] DRAFT -> PENDING_APPROVAL ({} văn bằng) cho courseId={}",
                items.size(), request.getTargetEntityId());
        notifyApproversOnSubmitted(request, items.size());
    }

    @Override
    public void onApprove(Request request, RequestReviewRequest review) {
        List<BatchItem> items = extractItems(request.getPayload());
        for (BatchItem item : items) {
            issuedDocumentService.approveAndPublishFromRequest(
                    item.documentId(), item.enrollmentId(), item.documentKind(), request.getResolvedBy());
        }
        log.info("[CourseCertificateApprovalHandler] PENDING_APPROVAL -> ISSUED ({} văn bằng) cho courseId={}",
                items.size(), request.getTargetEntityId());
        notifyRequesterResult(
                request,
                "COURSE_CERTIFICATE_APPROVED",
                "Danh sách cấp chứng chỉ đã được phê duyệt",
                String.format("%s (%s) đã được phê duyệt và xuất bản %d chứng chỉ chính thức.",
                        request.getTitle(), request.getRequestCode(), items.size())
        );
    }

    @Override
    public void onReject(Request request, RequestReviewRequest review) {
        List<BatchItem> items = extractItems(request.getPayload());
        for (BatchItem item : items) {
            issuedDocumentService.returnToDraftFromRequest(
                    item.documentId(), item.enrollmentId(), item.documentKind());
        }
        String reason = review != null && review.getNote() != null && !review.getNote().isBlank()
                ? review.getNote().trim() : "Không đáp ứng điều kiện phát hành";
        notifyRequesterResult(
                request,
                "COURSE_CERTIFICATE_REJECTED",
                "Danh sách cấp chứng chỉ bị từ chối",
                String.format("%s (%s) đã bị từ chối. Lý do: %s. Các bản nháp đã quay về DRAFT để chỉnh sửa.",
                        request.getTitle(), request.getRequestCode(), reason)
        );
    }

    @Override
    public void onCancel(Request request) {
        List<BatchItem> items = extractItems(request.getPayload());
        for (BatchItem item : items) {
            issuedDocumentService.returnToDraftFromRequest(
                    item.documentId(), item.enrollmentId(), item.documentKind());
        }
    }

    private void notifyApproversOnSubmitted(Request request, int count) {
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
            if (approverIds.isEmpty()) return;

            Map<String, Object> extra = new LinkedHashMap<>();
            extra.put("requestId", request.getId());
            extra.put("requestCode", request.getRequestCode());
            extra.put("courseId", request.getTargetEntityId());
            extra.put("count", count);
            extra.put("targetUrl", "/admin/requests?tab=certificate_approval&requestId=" + request.getId());

            notificationService.sendNotification(NotificationRequest.builder()
                    .senderAccountId(requesterId)
                    .receiverAccountIds(approverIds)
                    .notificationType("COURSE_CERTIFICATE_SUBMITTED")
                    .title("Yêu cầu phê duyệt danh sách cấp chứng chỉ")
                    .content(String.format("%s (%s) gồm %d chứng chỉ đang chờ phê duyệt.",
                            request.getTitle(), request.getRequestCode(), count))
                    .referenceType("REQUEST")
                    .referenceId(request.getId())
                    .extraData(extra)
                    .priority("HIGH")
                    .sendEmail(false)
                    .build());
        } catch (Exception e) {
            log.warn("[CourseCertificateApprovalHandler] Gửi thông báo duyệt thất bại: {}", e.getMessage());
        }
    }

    private void notifyRequesterResult(Request request, String type, String title, String content) {
        try {
            if (request.getRequesterId() == null) return;
            Map<String, Object> extra = new LinkedHashMap<>();
            extra.put("requestId", request.getId());
            extra.put("requestCode", request.getRequestCode());
            extra.put("courseId", request.getTargetEntityId());
            extra.put("targetUrl", "/instructor/courses/" + request.getTargetEntityId()
                    + "/edit?tab=certificates&certificateRequestId=" + request.getId());

            notificationService.sendNotification(NotificationRequest.builder()
                    .senderAccountId(request.getResolvedBy())
                    .receiverAccountIds(List.of(request.getRequesterId()))
                    .notificationType(type)
                    .title(title)
                    .content(content)
                    .referenceType("REQUEST")
                    .referenceId(request.getId())
                    .extraData(extra)
                    .priority("HIGH")
                    .sendEmail(false)
                    .build());
        } catch (Exception e) {
            log.warn("[CourseCertificateApprovalHandler] Gửi thông báo kết quả thất bại: {}", e.getMessage());
        }
    }

    private record BatchItem(Long documentId, Long enrollmentId, String documentKind) {}

    private List<BatchItem> extractItems(Map<String, Object> payload) {
        List<BatchItem> result = new ArrayList<>();
        if (payload == null) return result;
        Object rawItems = payload.get("items");
        if (rawItems instanceof List<?> list) {
            for (Object entry : list) {
                if (entry instanceof Map<?, ?> map) {
                    Long docId = toLong(map.get("issuedDocumentId"));
                    Long enrId = toLong(map.get("enrollmentId"));
                    String kind = map.get("documentKind") != null ? String.valueOf(map.get("documentKind")) : null;
                    if (docId != null) {
                        result.add(new BatchItem(docId, enrId, kind));
                    }
                }
            }
        }
        return result;
    }

    private Long toLong(Object value) {
        if (value instanceof Number n) return n.longValue();
        if (value instanceof String s && !s.isBlank()) {
            try {
                return Long.parseLong(s.trim());
            } catch (NumberFormatException ignored) {
            }
        }
        return null;
    }
}
