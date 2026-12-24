package com.ecms_web_application.OC01.service.impl.enrollment;

import com.ecms_web_application.OC01.dto.request.NotificationRequest;
import com.ecms_web_application.OC01.entity.Enrollment;
import com.ecms_web_application.OC01.entity.Student;
import com.ecms_web_application.OC01.entity.course.Session;
import com.ecms_web_application.OC01.entity.enums.AttendanceStatus;
import com.ecms_web_application.OC01.event.SessionAttendanceSavedEvent;
import com.ecms_web_application.OC01.repository.EnrollmentRepository;
import com.ecms_web_application.OC01.repository.SessionRepository;
import com.ecms_web_application.OC01.repository.StudentRepository;
import com.ecms_web_application.OC01.service.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.enums.CourseType;
import com.ecms_web_application.OC01.service.ProgressCalculationService;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Sau mỗi lần lưu điểm danh buổi học → từng học viên nhận kết quả của mình. */
@Component
@RequiredArgsConstructor
@Slf4j
public class SessionAttendanceNotificationListener {
    private static final DateTimeFormatter TIME_FORMAT = DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy");

    private final SessionRepository sessionRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final StudentRepository studentRepository;
    private final NotificationService notificationService;
    private final ProgressCalculationService progressCalculationService;
    @Async("notificationExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void notifyStudents(SessionAttendanceSavedEvent event) {
        try {
            Session session = sessionRepository.findById(event.sessionId()).orElse(null);
            if (session == null || event.statuses() == null || event.statuses().isEmpty()) return;
            String sessionName = "Buổi " + session.getSessionNumber() + " - " + session.getTitle();
            if (session.getStartTime() != null) {
                sessionName += " (" + session.getStartTime().format(TIME_FORMAT) + ")";
            }

            // Batch-load để tránh N+1 query khi lưu điểm danh cả danh sách (gây delay realtime).
            List<Long> enrollmentIds = new ArrayList<>(event.statuses().keySet());
            Map<Long, Enrollment> enrollmentById = enrollmentRepository.findAllById(enrollmentIds).stream()
                    .collect(Collectors.toMap(Enrollment::getId, Function.identity(), (a, b) -> a));
            Set<Long> studentIds = enrollmentById.values().stream()
                    .map(Enrollment::getStudentId)
                    .filter(Objects::nonNull)
                    .collect(Collectors.toSet());
            Map<Long, Student> studentById = studentRepository.findAllById(studentIds).stream()
                    .collect(Collectors.toMap(Student::getId, Function.identity(), (a, b) -> a));

            for (Map.Entry<Long, AttendanceStatus> entry : event.statuses().entrySet()) {
                try {
                    Enrollment enrollment = enrollmentById.get(entry.getKey());
                    Student student = enrollment == null || enrollment.getStudentId() == null
                            ? null : studentById.get(enrollment.getStudentId());
                    Long studentAccountId = student == null ? null : student.getUserId();
                    if (studentAccountId == null) continue;

                    AttendanceStatus status = entry.getValue();
                    Long courseId = event.courseId();
                    String targetUrl = courseId == null
                            ? "/student/schedule"
                            : "/student/courses/" + courseId + "/learn?tab=attendance&sessionId=" + session.getId();
                    notificationService.sendNotification(NotificationRequest.builder()
                            .notificationType("ATTENDANCE")
                            .title("Kết quả điểm danh buổi học")
                            .content(sessionName + ": bạn được ghi nhận " + statusText(status) + ".")
                            .referenceType("SESSION")
                            .referenceId(session.getId())
                            .receiverAccountIds(List.of(studentAccountId))
                            .priority("NORMAL")
                            .extraData(Map.of(
                                    "url", targetUrl,
                                    "courseId", courseId == null ? 0L : courseId,
                                    "sessionId", session.getId(),
                                    "enrollmentId", entry.getKey(),
                                    "status", status.name()))
                            .build());
                } catch (Exception ex) {
                    log.warn("[AttendanceNotification] Gửi chuông cho ghi danh {} thất bại: {}",
                            entry.getKey(), ex.getMessage());
                }
            }
        } catch (Exception ex) {
            log.warn("[AttendanceNotification] Gửi chuông điểm danh buổi {} thất bại: {}",
                    event.sessionId(), ex.getMessage());
        }
    }

    private String statusText(AttendanceStatus status) {
        if (status == AttendanceStatus.PRESENT) return "có mặt";
        if (status == AttendanceStatus.ABSENT) return "vắng mặt";
        if (status == AttendanceStatus.EXCUSED) return "vắng có phép";
        return "chưa điểm danh";
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recalculateOfflineProgress(SessionAttendanceSavedEvent event) {
        if (event == null || event.sessionId() == null || event.statuses() == null || event.statuses().isEmpty()) {
            return;
        }

        try {
            Session session = sessionRepository.findById(event.sessionId()).orElse(null);
            if (session == null || session.getCourse() == null) {
                return;
            }

            Course course = session.getCourse();
            if (course.getCourseType() != CourseType.OFFLINE) {
                return;
            }

            Long courseId = course.getId();
            for (Long enrollmentId : event.statuses().keySet()) {
                try {
                    progressCalculationService.recalculateForEnrollment(enrollmentId, courseId);
                } catch (Exception ex) {
                    log.warn("[AttendanceProgress] Tính lại tiến độ cho enrollmentId={}, courseId={} thất bại: {}",
                            enrollmentId, courseId, ex.getMessage());
                }
            }
        } catch (Exception ex) {
            log.warn("[AttendanceProgress] Tính lại tiến độ buổi {} thất bại: {}",
                    event.sessionId(), ex.getMessage());
        }
    }

}
