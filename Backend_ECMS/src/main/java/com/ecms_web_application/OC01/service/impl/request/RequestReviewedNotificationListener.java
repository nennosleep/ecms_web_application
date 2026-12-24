package com.ecms_web_application.OC01.service.impl.request;

import com.ecms_web_application.OC01.dto.request.NotificationRequest;
import com.ecms_web_application.OC01.entity.Invoice;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.course.Session;
import com.ecms_web_application.OC01.entity.enums.RequestType;
import com.ecms_web_application.OC01.entity.request.Request;
import com.ecms_web_application.OC01.event.RequestReviewedEvent;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.InvoiceRepository;
import com.ecms_web_application.OC01.repository.RequestRepository;
import com.ecms_web_application.OC01.repository.SessionRepository;
import com.ecms_web_application.OC01.service.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * Gửi notification cho requester khi request được duyệt / từ chối.
 * AFTER_COMMIT → không ảnh hưởng transaction chính.
 * Hoàn tiền / nghỉ phép / bảng điểm có title, content và audience riêng.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class RequestReviewedNotificationListener {

    private final RequestRepository requestRepository;
    private final InvoiceRepository invoiceRepository;
    private final SessionRepository sessionRepository;
    private final CourseRepository courseRepository;
    private final NotificationService notificationService;

    @Async("notificationExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void notifyRequester(RequestReviewedEvent event) {
        try {
            Request r = requestRepository.findById(event.requestId()).orElse(null);
            if (r == null) return;

            if (r.getRequestType() == RequestType.INVOICE_REFUND) {
                notifyRefundRequester(r, event.approved());
                return;
            }
            if (event.approved() && r.getRequestType() == RequestType.LEAVE_FEEDBACK) {
                notifyLeaveApproved(r);
                return;
            }
            if (r.getRequestType() == RequestType.COURSE_GRADE_APPROVAL) {
                notifyGradeReviewed(r, event.approved());
                return;
            }
            // COURSE_CERTIFICATE_APPROVAL đã được handler gửi thông báo riêng
            // sau khi phát hành/hoàn tác chứng chỉ; không gửi thêm thông báo chung.
            if (r.getRequestType() == RequestType.COURSE_CERTIFICATE_APPROVAL) {
                return;
            }
            notifyGeneric(r, event.approved());
        } catch (Exception ex) {
            log.warn("[RequestReviewed] Failed to notify: {}", ex.getMessage());
        }
    }

    private void notifyRefundRequester(Request r, boolean approved) {
        String title = approved ? "Yêu cầu hoàn tiền đã được phê duyệt"
                : "Yêu cầu hoàn tiền đã bị từ chối";
        send(r, title, refundContent(r, approved), List.of(r.getRequesterId()),
                approved ? "NORMAL" : "HIGH", "/admin/refunds?requestId=" + r.getId());
    }

    private void notifyLeaveApproved(Request r) {
        Session session = sessionRepository.findById(r.getTargetEntityId()).orElse(null);
        String sessionName = session == null ? "buổi học #" + r.getTargetEntityId() : session.getTitle();
        send(r, "Đơn xin nghỉ phép đã được duyệt",
                "Đơn xin nghỉ phép của bạn cho buổi '" + sessionName + "' đã được giảng viên duyệt.",
                List.of(r.getRequesterId()), "NORMAL", studentSessionUrl(session));
    }

    private void notifyGradeReviewed(Request r, boolean approved) {
        Course course = courseRepository.findById(r.getTargetEntityId()).orElse(null);
        String courseTitle = course == null ? "Khóa học #" + r.getTargetEntityId() : course.getTitle();
        String title = approved ? "Bảng điểm đã được phê duyệt" : "Bảng điểm bị từ chối";
        String content = approved
                ? "Bảng điểm khóa '" + courseTitle + "' đã được phê duyệt."
                : "Bảng điểm khóa '" + courseTitle + "' bị từ chối. Lý do: "
                        + (r.getRejectReason() != null ? r.getRejectReason() : "(không có)");

        List<Long> instructorIds = List.of(
                r.getRequesterId(),
                course == null || course.getTeacher() == null ? null : course.getTeacher().getId())
                .stream().filter(Objects::nonNull).distinct().toList();
        if (!instructorIds.isEmpty()) {
            String targetUrl = course == null || course.getId() == null
                    ? null
                    : "/instructor/courses/" + course.getId()
                            + "/edit?tab=enrollments&showGradeSheet=1";
            send(r, title, content, instructorIds, "HIGH", targetUrl);
        }
    }

    private void notifyGeneric(Request r, boolean approved) {
        String title = approved ? "Yêu cầu đã được duyệt" : "Yêu cầu bị từ chối";
        String content = approved
                ? "Yêu cầu '" + typeName(r) + "' (" + r.getRequestCode() + ") đã được duyệt."
                : "Yêu cầu '" + typeName(r) + "' (" + r.getRequestCode() + ") bị từ chối. Lý do: "
                        + (r.getRejectReason() != null ? r.getRejectReason() : "(không có)");
        send(r, title, content, List.of(r.getRequesterId()),
                approved ? "NORMAL" : "HIGH",
                r.getRequestType() == RequestType.LEAVE_FEEDBACK
                        ? studentSessionUrl(
                                sessionRepository.findById(r.getTargetEntityId()).orElse(null),
                                r.getStatus() == com.ecms_web_application.OC01.entity.enums.RequestStatus.REJECTED)
                        : null);
    }

    private String studentSessionUrl(Session session) {
        return studentSessionUrl(session, false);
    }

    private String studentSessionUrl(Session session, boolean resubmitLeave) {
        if (session == null) return "/student/schedule";
        Course course = session.getCourse();
        if (course == null || course.getId() == null) return "/student/schedule";
        return "/student/courses/" + course.getId()
                + "/learn?tab=attendance&sessionId=" + session.getId()
                + (resubmitLeave ? "&resubmitLeave=1" : "");
    }

    private void send(Request r, String title, String content, List<Long> receiverIds,
                      String priority, String url) {
        NotificationRequest.NotificationRequestBuilder builder = NotificationRequest.builder()
                .notificationType("REQUEST")
                .title(title)
                .content(content)
                .referenceType("REQUEST")
                .referenceId(r.getId())
                .receiverAccountIds(receiverIds)
                .priority(priority);
        if (url != null) {
            builder.extraData(Map.of("url", url, "requestCode", r.getRequestCode()));
        }
        notificationService.sendNotification(builder.build());
        log.info("[RequestReviewed] Notified {} for request {}", receiverIds, r.getRequestCode());
    }

    private String refundContent(Request r, boolean approved) {
        String invoiceCode = invoiceRepository.findById(r.getTargetEntityId())
                .map(Invoice::getInvoiceCode)
                .orElse("#" + r.getTargetEntityId());
        String amount = "";
        Object rawAmount = r.getPayload() == null ? null : r.getPayload().get("amount");
        if (rawAmount != null) {
            try {
                BigDecimal value = rawAmount instanceof BigDecimal bd ? bd : new BigDecimal(String.valueOf(rawAmount));
                amount = " Số tiền dự kiến " + String.format("%,.0f đ", value) + ".";
            } catch (NumberFormatException ignored) {
                // Giữ nội dung cũ nếu payload amount không parse được.
            }
        }

        String base = "Yêu cầu hoàn tiền " + r.getRequestCode() + " cho hóa đơn " + invoiceCode
                + " đã " + (approved ? "được phê duyệt" : "bị từ chối") + "." + amount;
        if (!approved) {
            base += " Lý do: " + (r.getRejectReason() != null ? r.getRejectReason() : "(không có)") + ".";
        }
        return base;
    }

    private String typeName(Request r) {
        return r.getRequestType() != null ? r.getRequestType().getDisplayName() : "yêu cầu";
    }
}
