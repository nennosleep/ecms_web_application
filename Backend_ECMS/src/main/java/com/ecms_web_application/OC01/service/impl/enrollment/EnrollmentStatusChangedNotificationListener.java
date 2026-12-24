package com.ecms_web_application.OC01.service.impl.enrollment;

import com.ecms_web_application.OC01.dto.request.NotificationRequest;
import com.ecms_web_application.OC01.entity.Enrollment;
import com.ecms_web_application.OC01.entity.Student;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.enums.EnrollmentStatus;
import com.ecms_web_application.OC01.event.EnrollmentStatusChangedEvent;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.EnrollmentRepository;
import com.ecms_web_application.OC01.repository.StudentRepository;
import com.ecms_web_application.OC01.service.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Chuông theo từng chuyển trạng thái ghi danh (trừ COMPLETED đã có listener riêng). */
@Component
@RequiredArgsConstructor
@Slf4j
public class EnrollmentStatusChangedNotificationListener {
    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final String STUDENT_COURSES_URL = "/student/courses";
    private static final String ADMIN_ENROLLMENT_URL = "/admin/enrollments?enrollmentId=";

    private final EnrollmentRepository enrollmentRepository;
    private final CourseRepository courseRepository;
    private final StudentRepository studentRepository;
    private final NotificationService notificationService;

    @Async("notificationExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void notifyByStatus(EnrollmentStatusChangedEvent event) {
        try {
            Enrollment enrollment = enrollmentRepository.findById(event.enrollmentId()).orElse(null);
            if (enrollment == null) return;
            Course course = courseRepository.findById(enrollment.getCourseId()).orElse(null);
            String courseTitle = course == null ? "Khóa học #" + enrollment.getCourseId() : course.getTitle();
            Student student = enrollment.getStudentId() == null ? null
                    : studentRepository.findById(enrollment.getStudentId()).orElse(null);
            Long studentAccountId = student == null ? null : student.getUserId();

            if (event.oldStatus() == EnrollmentStatus.PENDING
                    && event.newStatus() == EnrollmentStatus.ACTIVE) {
                notifyStarted(enrollment, courseTitle, studentAccountId, event);
                return;
            }
            if (event.newStatus() == EnrollmentStatus.RESERVED) {
                notifyReserved(enrollment, courseTitle, studentAccountId, course, event);
                return;
            }
            if (event.newStatus() == EnrollmentStatus.TERMINATED) {
                notifyTerminated(enrollment, courseTitle, student, course, event);
            }
            // ACTIVE sau các chuyển trạng thái hợp lệ / COMPLETED / reopen: giữ nguyên luồng chuông hiện có.
        } catch (Exception ex) {
            log.warn("[EnrollmentStatusChanged] Gửi chuông ghi danh {} thất bại: {}",
                    event.enrollmentId(), ex.getMessage());
        }
    }

    private void notifyStarted(Enrollment enrollment, String courseTitle, Long studentAccountId,
                               EnrollmentStatusChangedEvent event) {
        if (studentAccountId == null) return;
        send(enrollment, "Trạng thái ghi danh: Đang học",
                "Khóa học '" + courseTitle + "' đã chính thức khai giảng. Trạng thái ghi danh của bạn "
                        + "đã chuyển từ Chờ khai giảng sang Đang học.",
                List.of(studentAccountId), STUDENT_COURSES_URL, "NORMAL", event);
    }

    private void notifyReserved(Enrollment enrollment, String courseTitle, Long studentAccountId,
                                Course course, EnrollmentStatusChangedEvent event) {
        String period = (enrollment.getHoldStartDate() != null ? enrollment.getHoldStartDate().format(DATE_FORMAT)
                : "...") + " → "
                + (enrollment.getHoldEndDate() != null ? enrollment.getHoldEndDate().format(DATE_FORMAT) : "...");
        String reason = event.reason() != null && !event.reason().isBlank()
                ? " Lý do: " + event.reason() + "." : "";
        String content = "Hồ sơ bảo lưu khóa học '" + courseTitle + "' đã được ghi nhận thành công. "
                + "Thời gian bảo lưu: " + period + "." + reason;

        if (studentAccountId != null) {
            send(enrollment, "Hồ sơ bảo lưu thành công", content,
                    List.of(studentAccountId), STUDENT_COURSES_URL, "HIGH", event);
        }
        Long instructorId = course == null || course.getTeacher() == null
                ? null : course.getTeacher().getId();
        if (instructorId != null) {
            send(enrollment, "Hồ sơ bảo lưu thành công", content,
                    List.of(instructorId), ADMIN_ENROLLMENT_URL + enrollment.getId(), "NORMAL", event);
        }
    }

    private void notifyTerminated(Enrollment enrollment, String courseTitle, Student student,
                                  Course course, EnrollmentStatusChangedEvent event) {
        Long instructorId = course == null || course.getTeacher() == null
                ? null : course.getTeacher().getId();
        Long studentAccountId = student == null ? null : student.getUserId();
        String studentName = student == null || student.getFullName() == null
                ? "Học viên" : student.getFullName();
        String reason = event.reason() != null && !event.reason().isBlank()
                ? " Lý do: " + event.reason() + "." : "";
        String content = "Ghi danh của " + studentName + " đã chấm dứt khỏi khóa học '" + courseTitle + "'."
                + reason;
        // Với chuyển khóa, InvoicePaidEvent gửi một thông báo gộp xác nhận thanh toán
        // và ghi danh mới cho học viên; tránh gửi thêm chuông chấm dứt ghi danh nguồn.
        boolean transfer = event.reason() != null && event.reason().startsWith("Chuyển khóa sang ");
        if (studentAccountId != null && !transfer) {
            send(enrollment, "Ghi danh đã chấm dứt", content,
                    List.of(studentAccountId), STUDENT_COURSES_URL, "HIGH", event);
        }
        if (instructorId != null) {
            send(enrollment, "Ghi danh đã chấm dứt", content,
                    List.of(instructorId), ADMIN_ENROLLMENT_URL + enrollment.getId(), "HIGH", event);
        }
    }

    private void send(Enrollment enrollment, String title, String content, List<Long> receiverIds,
                      String url, String priority, EnrollmentStatusChangedEvent event) {
        Map<String, Object> extra = new HashMap<>();
        extra.put("url", url);
        extra.put("targetUrl", url);
        extra.put("enrollmentId", enrollment.getId());
        extra.put("oldStatus", event.oldStatus().name());
        extra.put("newStatus", event.newStatus().name());
        if (event.reason() != null) {
            extra.put("reason", event.reason());
        }

        notificationService.sendNotification(NotificationRequest.builder()
                .senderAccountId(event.actorId())
                .notificationType("ENROLLMENT_STATUS")
                .title(title)
                .content(content)
                .referenceType("ENROLLMENT")
                .referenceId(enrollment.getId())
                .receiverAccountIds(receiverIds)
                .priority(priority)
                .extraData(extra)
                .build());
    }
}
