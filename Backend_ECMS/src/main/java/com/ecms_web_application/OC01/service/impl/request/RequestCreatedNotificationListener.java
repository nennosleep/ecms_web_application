package com.ecms_web_application.OC01.service.impl.request;

import com.ecms_web_application.OC01.dto.request.NotificationRequest;
import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.course.Session;
import com.ecms_web_application.OC01.entity.enums.RequestType;
import com.ecms_web_application.OC01.entity.request.Request;
import com.ecms_web_application.OC01.event.RequestCreatedEvent;
import com.ecms_web_application.OC01.repository.AccountRepository;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.RequestRepository;
import com.ecms_web_application.OC01.repository.SessionRepository;
import com.ecms_web_application.OC01.service.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Chuông khi tạo request: đơn nghỉ phép → giảng viên; bảng điểm → Admin/Academic Admin. */
@Component
@RequiredArgsConstructor
@Slf4j
public class RequestCreatedNotificationListener {
    private final RequestRepository requestRepository;
    private final SessionRepository sessionRepository;
    private final CourseRepository courseRepository;
    private final AccountRepository accountRepository;
    private final NotificationService notificationService;

    @Async("notificationExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void notifyTargets(RequestCreatedEvent event) {
        try {
            Request request = requestRepository.findById(event.requestId()).orElse(null);
            if (request == null) return;
            if (request.getRequestType() == RequestType.LEAVE_FEEDBACK) {
                notifyInstructor(request);
            } else if (request.getRequestType() == RequestType.COURSE_GRADE_APPROVAL) {
                notifyAcademicApprovers(request);
            }
        } catch (Exception ex) {
            log.warn("[RequestCreatedNotification] Gửi chuông request {} thất bại: {}",
                    event.requestId(), ex.getMessage());
        }
    }

    private void notifyInstructor(Request request) {
        Session session = sessionRepository.findById(request.getTargetEntityId()).orElse(null);
        if (session == null) return;
        Long instructorId = session.getEffectiveTeacherId() != null
                ? session.getEffectiveTeacherId()
                : (session.getTeacher() == null ? null : session.getTeacher().getId());
        if (instructorId == null) return;

        Course course = session.getCourse() == null ? null
                : courseRepository.findById(session.getCourse().getId()).orElse(null);
        String courseTitle = course == null ? "Khóa học #" + request.getTargetEntityId() : course.getTitle();
        String targetUrl = course == null
                ? "/instructor/schedule"
                : "/instructor/courses/" + course.getId()
                        + "/edit?tab=attendance&sessionId=" + session.getId()
                        + enrollmentTargetQuery(request);

        notificationService.sendNotification(NotificationRequest.builder()
                .senderAccountId(request.getRequesterId())
                .notificationType("REQUEST")
                .title("Có đơn xin nghỉ phép mới")
                .content("Học viên vừa tạo đơn xin nghỉ phép cho buổi '" + session.getTitle()
                        + "' của khóa học '" + courseTitle + "'.")
                .referenceType("REQUEST")
                .referenceId(request.getId())
                .receiverAccountIds(List.of(instructorId))
                .priority("HIGH")
                .extraData(Map.of(
                        "url", targetUrl,
                        "requestCode", request.getRequestCode()))
                .build());
    }

    private String enrollmentTargetQuery(Request request) {
        Object enrollmentId = request.getPayload() == null
                ? null : request.getPayload().get("enrollmentId");
        if (enrollmentId instanceof Number number && number.longValue() > 0) {
            return "&enrollmentId=" + number.longValue();
        }
        if (enrollmentId instanceof String value && value.matches("[1-9][0-9]*")) {
            return "&enrollmentId=" + value;
        }
        return "";
    }

    private void notifyAcademicApprovers(Request request) {
        Course course = courseRepository.findById(request.getTargetEntityId()).orElse(null);
        if (course == null) return;
        List<Long> receiverIds = new ArrayList<>();
        receiverIds.addAll(activeAccountIds("ADMIN"));
        receiverIds.addAll(activeAccountIds("ACADEMIC_ADMIN"));
        List<Long> distinctIds = receiverIds.stream().distinct().toList();
        if (distinctIds.isEmpty()) return;

        notificationService.sendNotification(NotificationRequest.builder()
                .senderAccountId(request.getRequesterId())
                .notificationType("REQUEST")
                .title("Bảng điểm chứng chỉ chờ phê duyệt")
                .content("Giảng viên đã gửi bảng điểm chứng chỉ của khóa '" + course.getTitle() + "' để phê duyệt.")
                .referenceType("REQUEST")
                .referenceId(request.getId())
                .receiverAccountIds(distinctIds)
                .priority("HIGH")
                .extraData(Map.of(
                        "url", "/admin/requests?tab=grade_review&requestId=" + request.getId(),
                        "requestCode", request.getRequestCode(),
                        "courseId", course.getId()))
                .build());
    }

    private List<Long> activeAccountIds(String roleCode) {
        return accountRepository.findByRoleCode(roleCode).stream()
                .filter(a -> Boolean.TRUE.equals(a.getIsActive()) && a.getDeletedAt() == null)
                .map(Account::getId)
                .toList();
    }
}
