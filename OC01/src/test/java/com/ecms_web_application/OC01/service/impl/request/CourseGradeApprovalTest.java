package com.ecms_web_application.OC01.service.impl.request;

import com.ecms_web_application.OC01.dto.request.request.RequestReviewRequest;
import com.ecms_web_application.OC01.dto.response.request.RequestDetailResponse;
import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.entity.Enrollment;
import com.ecms_web_application.OC01.entity.Role;
import com.ecms_web_application.OC01.entity.certificate.IssuedDocument;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.enums.CourseStatus;
import com.ecms_web_application.OC01.entity.enums.CourseType;
import com.ecms_web_application.OC01.entity.enums.EnrollmentStatus;
import com.ecms_web_application.OC01.entity.enums.RequestStatus;
import com.ecms_web_application.OC01.entity.enums.RequestType;
import com.ecms_web_application.OC01.entity.request.Request;
import com.ecms_web_application.OC01.event.RequestReviewedEvent;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import com.ecms_web_application.OC01.generic.mapper.RequestMapper;
import com.ecms_web_application.OC01.generic.validator.RequestValidator;
import com.ecms_web_application.OC01.repository.AccountRepository;
import com.ecms_web_application.OC01.repository.AttendanceRecordRepository;
import com.ecms_web_application.OC01.repository.AuditLogRepository;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.EnrollmentRepository;
import com.ecms_web_application.OC01.repository.IssuedDocumentRepository;
import com.ecms_web_application.OC01.repository.RequestRepository;
import com.ecms_web_application.OC01.repository.SessionRepository;
import com.ecms_web_application.OC01.repository.StudentRepository;
import com.ecms_web_application.OC01.service.CourseConflictService;
import com.ecms_web_application.OC01.service.handler.CourseGradeApprovalHandler;
import com.ecms_web_application.OC01.service.handler.GenericHandler;
import com.ecms_web_application.OC01.service.handler.RequestHandlerRegistry;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class CourseGradeApprovalTest {

    private static final Long COURSE_ID = 10L;
    private static final Long ENROLLMENT_ID = 50L;
    private static final Long REQUEST_ID = 77L;
    private static final Long ADMIN_ID = 1L;

    @Mock RequestRepository requestRepository;
    @Mock AccountRepository accountRepository;
    @Mock CourseRepository courseRepository;
    @Mock SessionRepository sessionRepository;
    @Mock ApplicationEventPublisher eventPublisher;
    @Mock CourseConflictService courseConflictService;
    @Mock AttendanceRecordRepository attendanceRecordRepository;
    @Mock AuditLogRepository auditLogRepository;
    @Mock EnrollmentRepository enrollmentRepository;
    @Mock StudentRepository studentRepository;
    @Mock IssuedDocumentRepository issuedDocumentRepository;

    private RequestServiceImpl service;
    private Course course;
    private Enrollment enrollment;
    private Request pending;
    private Account admin;

    @BeforeEach
    void setUp() {
        admin = account(ADMIN_ID, "ACADEMIC_ADMIN");

        course = new Course();
        course.setId(COURSE_ID);
        course.setCode("CRS-GRADE");
        course.setTitle("Khóa duyệt điểm");
        course.setCourseType(CourseType.OFFLINE);
        course.setStatus(CourseStatus.FINISHED);

        enrollment = new Enrollment();
        enrollment.setId(ENROLLMENT_ID);
        enrollment.setCourseId(COURSE_ID);
        enrollment.setStatus(EnrollmentStatus.ACTIVE);

        pending = new Request();
        pending.setId(REQUEST_ID);
        pending.setRequestCode("REQ-GRADE-0001");
        pending.setRequestType(RequestType.COURSE_GRADE_APPROVAL);
        pending.setRequesterId(99L);
        pending.setTargetEntityType("COURSE");
        pending.setTargetEntityId(COURSE_ID);
        pending.setTitle("Phê duyệt bảng điểm: Khóa duyệt điểm");
        pending.setStatus(RequestStatus.PENDING);
        pending.setPayload(gradePayload());

        CourseGradeApprovalHandler handler = new CourseGradeApprovalHandler(
                courseRepository, attendanceRecordRepository, enrollmentRepository, issuedDocumentRepository);
        RequestHandlerRegistry registry = new RequestHandlerRegistry(
                List.of(handler), new GenericHandler());
        service = new RequestServiceImpl(
                requestRepository, accountRepository, courseRepository, sessionRepository,
                new RequestValidator(), new RequestMapper(), registry, eventPublisher, courseConflictService);

        login("ACADEMIC_ADMIN", ADMIN_ID);

        lenient().when(requestRepository.findByIdForUpdate(REQUEST_ID)).thenReturn(Optional.of(pending));
        lenient().when(accountRepository.findByIdWithRoleAndProfile(ADMIN_ID)).thenReturn(Optional.of(admin));
        lenient().when(requestRepository.save(any(Request.class))).thenAnswer(inv -> inv.getArgument(0));
        lenient().when(courseRepository.findById(COURSE_ID)).thenReturn(Optional.of(course));
        lenient().when(enrollmentRepository.findByCourseIdAndStatus(COURSE_ID, EnrollmentStatus.ACTIVE))
                .thenReturn(List.of(enrollment));
        lenient().when(issuedDocumentRepository.findByEnrollmentIdOrderByCreatedAtDesc(ENROLLMENT_ID))
                .thenReturn(List.of(documentWithScore("85.00")));
        lenient().when(attendanceRecordRepository.countActiveEnrollmentsWithUnmarkedSessions(
                eq(COURSE_ID), eq(EnrollmentStatus.ACTIVE), any())).thenReturn(0L);
    }

    @AfterEach
    void logout() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void adminApprovesAndPublishesGradeSnapshot() {
        RequestDetailResponse response = service.review(REQUEST_ID, approve("Duyệt bảng điểm"));

        assertEquals("APPROVED", response.getStatus());
        assertEquals(RequestStatus.APPROVED, pending.getStatus());
        assertEquals(ADMIN_ID, pending.getResolvedBy());
        assertNotNull(pending.getResolvedAt());

        Map<String, Object> published = pending.getResponseData();
        assertEquals(Boolean.TRUE, published.get("published"));
        assertNotNull(published.get("publishedAt"));
        assertEquals("Duyệt bảng điểm", published.get("note"));
        assertEquals(0, ((BigDecimal) published.get("passScore")).compareTo(new BigDecimal("50")));
        assertEquals("CRS-GRADE", published.get("courseCode"));
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> grades = (List<Map<String, Object>>) published.get("grades");
        assertEquals(1, grades.size());
        assertEquals(ENROLLMENT_ID, grades.get(0).get("enrollmentId"));
        verify(eventPublisher).publishEvent(new RequestReviewedEvent(REQUEST_ID, true));
    }

    @Test
    void approvalBlockedWhenAScoreIsMissing() {
        org.mockito.Mockito.when(issuedDocumentRepository.findByEnrollmentIdOrderByCreatedAtDesc(ENROLLMENT_ID))
                .thenReturn(List.of());

        ErrorHandler error = assertThrows(ErrorHandler.class,
                () -> service.review(REQUEST_ID, approve("Duyệt")));

        assertEquals(HttpStatus.CONFLICT, error.getStatus());
        assertTrue(error.getMessage().contains("Còn 1 học viên chưa có điểm chứng chỉ"));
    }

    @Test
    void approvalBlockedWhenAttendanceNotComplete() {
        org.mockito.Mockito.when(attendanceRecordRepository.countActiveEnrollmentsWithUnmarkedSessions(
                eq(COURSE_ID), eq(EnrollmentStatus.ACTIVE), any())).thenReturn(1L);

        ErrorHandler error = assertThrows(ErrorHandler.class,
                () -> service.review(REQUEST_ID, approve("Duyệt")));

        assertEquals(HttpStatus.CONFLICT, error.getStatus());
        assertTrue(error.getMessage().contains("chưa điểm danh đủ buổi"));
    }

    @Test
    void approvalBlockedWhenSnapshotNoLongerMatchesCurrentGrades() {
        org.mockito.Mockito.when(issuedDocumentRepository.findByEnrollmentIdOrderByCreatedAtDesc(ENROLLMENT_ID))
                .thenReturn(List.of(documentWithScore("90.00")));

        ErrorHandler error = assertThrows(ErrorHandler.class,
                () -> service.review(REQUEST_ID, approve("Duyệt")));

        assertEquals(HttpStatus.CONFLICT, error.getStatus());
        assertTrue(error.getMessage().contains("đã thay đổi sau khi gửi duyệt"));
    }

    @Test
    void approvalBlockedBeforeCourseFinished() {
        course.setStatus(CourseStatus.ONGOING);

        ErrorHandler error = assertThrows(ErrorHandler.class,
                () -> service.review(REQUEST_ID, approve("Duyệt")));

        assertEquals(HttpStatus.CONFLICT, error.getStatus());
        assertEquals("Chỉ duyệt bảng điểm sau khi khóa học kết thúc", error.getMessage());
    }

    private RequestReviewRequest approve(String note) {
        RequestReviewRequest review = new RequestReviewRequest();
        review.setApproved(true);
        review.setNote(note);
        return review;
    }

    private Map<String, Object> gradePayload() {
        Map<String, Object> payload = new HashMap<>();
        payload.put("courseId", COURSE_ID);
        payload.put("courseCode", "CRS-GRADE");
        payload.put("courseTitle", "Khóa duyệt điểm");
        payload.put("submittedAt", LocalDateTime.now().toString());
        payload.put("passScore", new BigDecimal("50"));
        payload.put("maxCertificateScore", 100);
        payload.put("totalStudents", 1);
        payload.put("passedCount", 1);
        payload.put("failedCount", 0);
        payload.put("noScoreCount", 0);
        payload.put("grades", List.of(Map.of(
                "enrollmentId", ENROLLMENT_ID,
                "certificateScore", new BigDecimal("85.00"),
                "passed", true)));
        return payload;
    }

    private IssuedDocument documentWithScore(String total) {
        IssuedDocument document = new IssuedDocument();
        document.setId(1L);
        document.setEnrollmentId(ENROLLMENT_ID);
        document.setScores(Map.of("TOTAL", new BigDecimal(total)));
        return document;
    }

    private void login(String roleCode, Long accountId) {
        Account current = account(accountId, roleCode);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(current, null, List.of()));
    }

    private Account account(Long id, String roleCode) {
        Account account = new Account();
        account.setId(id);
        Role role = new Role();
        role.setCode(roleCode);
        account.setRole(role);
        return account;
    }
}
