package com.ecms_web_application.OC01.service.impl.enrollment;

import com.ecms_web_application.OC01.dto.request.request.RequestCreateRequest;
import com.ecms_web_application.OC01.dto.response.enrollment.GradeReviewStatusResponse;
import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.entity.Enrollment;
import com.ecms_web_application.OC01.entity.certificate.IssuedDocument;
import com.ecms_web_application.OC01.entity.certificate.IssuedDocument;
import com.ecms_web_application.OC01.entity.Role;
import com.ecms_web_application.OC01.entity.Student;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.enums.CourseStatus;
import com.ecms_web_application.OC01.entity.enums.CourseType;
import com.ecms_web_application.OC01.entity.enums.EnrollmentStatus;
import com.ecms_web_application.OC01.entity.enums.RequestStatus;
import com.ecms_web_application.OC01.entity.enums.RequestType;
import com.ecms_web_application.OC01.entity.request.Request;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import com.ecms_web_application.OC01.repository.AccountRepository;
import com.ecms_web_application.OC01.repository.AttendanceRecordRepository;
import com.ecms_web_application.OC01.repository.AuditLogRepository;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.CourseResourceRepository;
import com.ecms_web_application.OC01.repository.EnrollmentRepository;
import com.ecms_web_application.OC01.repository.EnrollmentStatusLogRepository;
import com.ecms_web_application.OC01.repository.InvoiceRepository;
import com.ecms_web_application.OC01.repository.IssuedDocumentRepository;
import com.ecms_web_application.OC01.repository.LeadRepository;
import com.ecms_web_application.OC01.repository.ProgressRepository;
import com.ecms_web_application.OC01.repository.RequestRepository;
import com.ecms_web_application.OC01.repository.SessionRepository;
import com.ecms_web_application.OC01.repository.StudentRepository;
import com.ecms_web_application.OC01.service.ProgressCalculationService;
import com.ecms_web_application.OC01.service.StudentService;
import com.ecms_web_application.OC01.service.request.RequestService;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.PlatformTransactionManager;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anySet;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class GradeSubmissionTest {

    private static final Long COURSE_ID = 10L;
    private static final Long PASSED_ENROLLMENT_ID = 50L;
    private static final Long FAILED_ENROLLMENT_ID = 51L;
    private static final Long TEACHER_ID = 99L;

    @Mock EnrollmentRepository enrollmentRepository;
    @Mock AuditLogRepository auditLogRepository;
    @Mock EnrollmentStatusLogRepository statusLogRepository;
    @Mock StudentService studentService;
    @Mock AttendanceRecordRepository attendanceRepository;
    @Mock InvoiceRepository invoiceRepository;
    @Mock LeadRepository leadRepository;
    @Mock CourseRepository courseRepository;
    @Mock StudentRepository studentRepository;
    @Mock AccountRepository accountRepository;
    @Mock SessionRepository sessionRepository;
    @Mock CourseResourceRepository courseResourceRepository;
    @Mock ProgressRepository progressRepository;
    @Mock ProgressCalculationService progressCalculationService;
    @Mock EntityManager entityManager;
    @Mock PlatformTransactionManager transactionManager;
    @Mock ApplicationEventPublisher eventPublisher;
    @Mock RequestRepository requestRepository;
    @Mock RequestService requestService;
    @Mock IssuedDocumentRepository issuedDocumentRepository;
    @InjectMocks EnrollmentServiceImpl service;

    private final AtomicReference<Request> latestGradeRequest = new AtomicReference<>();
    private Course course;
    private Enrollment passed;
    private Enrollment failed;

    @BeforeEach
    void setUp() {
        login("INSTRUCTOR", TEACHER_ID);
        latestGradeRequest.set(null);

        Account teacher = account(TEACHER_ID, "INSTRUCTOR");
        course = new Course();
        course.setId(COURSE_ID);
        course.setCode("CRS-GRADE");
        course.setTitle("Khóa gửi duyệt điểm");
        course.setCourseType(CourseType.OFFLINE);
        course.setStatus(CourseStatus.FINISHED);
        course.setTeacher(teacher);

        passed = enrollment(PASSED_ENROLLMENT_ID, 60L, new BigDecimal("85"));
        failed = enrollment(FAILED_ENROLLMENT_ID, 61L, new BigDecimal("40"));
        lenient().when(issuedDocumentRepository.findByEnrollmentIdOrderByCreatedAtDesc(PASSED_ENROLLMENT_ID))
                .thenReturn(List.of(documentWithScore(PASSED_ENROLLMENT_ID, "85")));
        lenient().when(issuedDocumentRepository.findByEnrollmentIdOrderByCreatedAtDesc(FAILED_ENROLLMENT_ID))
                .thenReturn(List.of(documentWithScore(FAILED_ENROLLMENT_ID, "40")));

        Student student1 = student(60L, "SV-01", "Học viên 1");
        Student student2 = student(61L, "SV-02", "Học viên 2");

        lenient().when(courseRepository.findById(COURSE_ID)).thenReturn(Optional.of(course));
        lenient().when(enrollmentRepository.findByCourseIdOrderByEnrolledAtAscIdAsc(COURSE_ID))
                .thenReturn(List.of(passed, failed));
        lenient().when(studentRepository.findAllById(anySet())).thenReturn(List.of(student1, student2));
        lenient().when(sessionRepository.findConductedSessions(anyLong(), any())).thenReturn(List.of());
        lenient().when(attendanceRepository.findByEnrollmentIdAndSessionIdIn(anyLong(), anySet()))
                .thenReturn(List.of());
        lenient().when(attendanceRepository.countActiveEnrollmentsWithUnmarkedSessions(
                eq(COURSE_ID), eq(EnrollmentStatus.ACTIVE), any())).thenReturn(0L);
        lenient().when(requestRepository.existsByRequestTypeAndTargetEntityTypeAndTargetEntityIdAndStatus(
                RequestType.COURSE_GRADE_APPROVAL, "COURSE", COURSE_ID, RequestStatus.PENDING))
                .thenReturn(false);
        lenient().when(requestRepository.findLatestByTargetAndType(
                "COURSE", COURSE_ID, RequestType.COURSE_GRADE_APPROVAL))
                .thenAnswer(inv -> Optional.ofNullable(latestGradeRequest.get()));

        lenient().doAnswer(inv -> {
            RequestCreateRequest req = inv.getArgument(0);
            Request submitted = new Request();
            submitted.setId(77L);
            submitted.setRequestCode("REQ-GRADE-0001");
            submitted.setRequestType(RequestType.COURSE_GRADE_APPROVAL);
            submitted.setRequesterId(TEACHER_ID);
            submitted.setTargetEntityType("COURSE");
            submitted.setTargetEntityId(COURSE_ID);
            submitted.setStatus(RequestStatus.PENDING);
            submitted.setPayload(req.getPayload());
            submitted.setCreatedAt(LocalDateTime.now());
            latestGradeRequest.set(submitted);
            return null;
        }).when(requestService).create(any(RequestCreateRequest.class));
    }

    @AfterEach
    void logout() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void submitsGradeSnapshotWithPassedAndFailedCounts() {
        GradeReviewStatusResponse response = service.submitGradeReview(COURSE_ID);

        ArgumentCaptor<RequestCreateRequest> captor = ArgumentCaptor.forClass(RequestCreateRequest.class);
        verify(requestService).create(captor.capture());
        RequestCreateRequest submitted = captor.getValue();
        assertEquals(RequestType.COURSE_GRADE_APPROVAL.name(), submitted.getRequestType());
        assertEquals(COURSE_ID, submitted.getTargetEntityId());
        assertEquals(0, ((BigDecimal) submitted.getPayload().get("passScore")).compareTo(new BigDecimal("50")));

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> grades = (List<Map<String, Object>>) submitted.getPayload().get("grades");
        assertEquals(2, grades.size());
        assertEquals(PASSED_ENROLLMENT_ID, grades.get(0).get("enrollmentId"));
        assertEquals(Boolean.TRUE, grades.get(0).get("passed"));
        assertEquals(FAILED_ENROLLMENT_ID, grades.get(1).get("enrollmentId"));
        assertEquals(Boolean.FALSE, grades.get(1).get("passed"));
        assertEquals(1, ((Number) submitted.getPayload().get("passedCount")).intValue());
        assertEquals(1, ((Number) submitted.getPayload().get("failedCount")).intValue());

        assertEquals("PENDING_APPROVAL", response.status());
        assertEquals(77L, response.requestId());
        assertTrue(response.canRecall());
    }

    @Test
    void submittingWithMissingScoreIsRejected() {
        when(issuedDocumentRepository.findByEnrollmentIdOrderByCreatedAtDesc(FAILED_ENROLLMENT_ID))
                .thenReturn(List.of());

        ErrorHandler error = assertThrows(ErrorHandler.class, () -> service.submitGradeReview(COURSE_ID));

        assertEquals(HttpStatus.CONFLICT, error.getStatus());
        assertEquals("Còn 1 học viên chưa có điểm chứng chỉ; hãy nhập đủ điểm trước khi gửi duyệt",
                error.getMessage());
        verify(requestService, never()).create(any());
    }

    @Test
    void submittingWithUnmarkedAttendanceIsRejected() {
        when(attendanceRepository.countActiveEnrollmentsWithUnmarkedSessions(
                eq(COURSE_ID), eq(EnrollmentStatus.ACTIVE), any())).thenReturn(1L);

        ErrorHandler error = assertThrows(ErrorHandler.class, () -> service.submitGradeReview(COURSE_ID));

        assertEquals(HttpStatus.CONFLICT, error.getStatus());
        assertTrue(error.getMessage().contains("chưa điểm danh đủ buổi"));
        verify(requestService, never()).create(any());
    }

    @Test
    void submittingTwiceWhilePendingIsRejected() {
        when(requestRepository.existsByRequestTypeAndTargetEntityTypeAndTargetEntityIdAndStatus(
                RequestType.COURSE_GRADE_APPROVAL, "COURSE", COURSE_ID, RequestStatus.PENDING))
                .thenReturn(true);

        ErrorHandler error = assertThrows(ErrorHandler.class, () -> service.submitGradeReview(COURSE_ID));

        assertEquals(HttpStatus.CONFLICT, error.getStatus());
        assertEquals("Bảng điểm đang chờ duyệt, vui lòng không gửi lại", error.getMessage());
        verify(requestService, never()).create(any());
    }

    @Test
    void submittingBeforeCourseFinishedIsRejected() {
        course.setStatus(CourseStatus.ONGOING);

        ErrorHandler error = assertThrows(ErrorHandler.class, () -> service.submitGradeReview(COURSE_ID));

        assertEquals(HttpStatus.CONFLICT, error.getStatus());
        assertEquals("Chỉ gửi duyệt bảng điểm sau khi khóa học kết thúc", error.getMessage());
        verify(requestService, never()).create(any());
    }

    @Test
    void submittingAfterApprovalIsRejected() {
        Request approved = new Request();
        approved.setStatus(RequestStatus.APPROVED);
        latestGradeRequest.set(approved);

        ErrorHandler error = assertThrows(ErrorHandler.class, () -> service.submitGradeReview(COURSE_ID));

        assertEquals(HttpStatus.CONFLICT, error.getStatus());
        assertTrue(error.getMessage().contains("Bảng điểm đã được Quản trị viên phê duyệt"));
        verify(requestService, never()).create(any());
    }

    private Enrollment enrollment(Long id, Long studentId, BigDecimal score) {
        Enrollment enrollment = new Enrollment();
        enrollment.setId(id);
        enrollment.setCourseId(COURSE_ID);
        enrollment.setStudentId(studentId);
        enrollment.setStatus(EnrollmentStatus.ACTIVE);
        enrollment.setEnrolledAt(LocalDateTime.now().minusDays(30));
        return enrollment;
    }

    private IssuedDocument documentWithScore(Long enrollmentId, String total) {
        IssuedDocument document = new IssuedDocument();
        document.setId(enrollmentId);
        document.setEnrollmentId(enrollmentId);
        document.setScores(Map.of("TOTAL", new BigDecimal(total)));
        return document;
    }

    private Student student(Long id, String code, String name) {
        Student student = new Student();
        student.setId(id);
        student.setStudentCode(code);
        student.setFullName(name);
        return student;
    }

    private void login(String roleCode, Long accountId) {
        Account account = account(accountId, roleCode);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(account, null, List.of()));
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
