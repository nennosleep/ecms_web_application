package com.ecms_web_application.OC01.service.impl.enrollment;

import com.ecms_web_application.OC01.dto.request.enrollment.CompleteEnrollmentRequest;
import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.entity.AttendanceRecord;
import com.ecms_web_application.OC01.entity.Enrollment;
import com.ecms_web_application.OC01.entity.EnrollmentStatusLog;
import com.ecms_web_application.OC01.entity.Role;
import com.ecms_web_application.OC01.entity.Student;
import com.ecms_web_application.OC01.entity.certificate.IssuedDocument;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.course.Session;
import com.ecms_web_application.OC01.entity.enums.AttendanceStatus;
import com.ecms_web_application.OC01.entity.enums.CompletionResult;
import com.ecms_web_application.OC01.entity.enums.CourseStatus;
import com.ecms_web_application.OC01.entity.enums.CourseType;
import com.ecms_web_application.OC01.entity.enums.EnrollmentStatus;
import com.ecms_web_application.OC01.entity.enums.RequestStatus;
import com.ecms_web_application.OC01.entity.enums.RequestType;
import com.ecms_web_application.OC01.entity.enums.SessionStatus;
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
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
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
class CourseCompletionTest {

    private static final Long COURSE_ID = 10L;
    private static final Long ENROLLMENT_ID = 50L;
    private static final Long STUDENT_ID = 60L;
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

    private Course course;
    private Enrollment enrollment;

    @BeforeEach
    void setUp() {
        login("INSTRUCTOR", TEACHER_ID);

        Account teacher = account(TEACHER_ID, "INSTRUCTOR");
        course = new Course();
        course.setId(COURSE_ID);
        course.setCode("CRS-COMPLETE");
        course.setTitle("Khóa xét hoàn thành");
        course.setCourseType(CourseType.OFFLINE);
        course.setStatus(CourseStatus.FINISHED);
        course.setTeacher(teacher);

        enrollment = new Enrollment();
        enrollment.setId(ENROLLMENT_ID);
        enrollment.setCourseId(COURSE_ID);
        enrollment.setStudentId(STUDENT_ID);
        enrollment.setStatus(EnrollmentStatus.ACTIVE);
        enrollment.setEnrolledAt(LocalDateTime.now().minusDays(30));

        Student student = new Student();
        student.setId(STUDENT_ID);
        student.setUserId(5L);
        student.setStudentCode("SV-COMPLETE");
        student.setFullName("Học viên hoàn thành");

        Request approvedGrade = new Request();
        approvedGrade.setId(77L);
        approvedGrade.setStatus(RequestStatus.APPROVED);
        approvedGrade.setPayload(Map.of("passScore", new BigDecimal("50")));

        lenient().when(courseRepository.findById(COURSE_ID)).thenReturn(Optional.of(course));
        lenient().when(enrollmentRepository.findByIdForUpdate(ENROLLMENT_ID)).thenReturn(Optional.of(enrollment));
        lenient().when(enrollmentRepository.save(any(Enrollment.class))).thenAnswer(inv -> inv.getArgument(0));
        lenient().when(studentRepository.findById(STUDENT_ID)).thenReturn(Optional.of(student));
        lenient().when(accountRepository.findById(5L)).thenReturn(Optional.of(account(5L, "STUDENT")));
        lenient().when(invoiceRepository.findById(any())).thenReturn(Optional.empty());
        lenient().when(attendanceRepository.countThresholdAbsences(anyLong(), anyLong(), any())).thenReturn(0L);
        lenient().when(requestRepository.findLatestByTargetAndType(
                "COURSE", COURSE_ID, RequestType.COURSE_GRADE_APPROVAL))
                .thenReturn(Optional.of(approvedGrade));
        lenient().when(sessionRepository.findConductedSessions(anyLong(), any())).thenReturn(List.of());
        lenient().when(attendanceRepository.findByEnrollmentIdAndSessionIdIn(anyLong(), anySet()))
                .thenReturn(List.of());
        lenient().when(issuedDocumentRepository.findByEnrollmentIdOrderByCreatedAtDesc(ENROLLMENT_ID))
                .thenReturn(List.of(documentWithScore("85")));
    }

    @AfterEach
    void logout() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void passedCompletionIsRecordedWithAuditLog() {
        service.complete(ENROLLMENT_ID, new CompleteEnrollmentRequest(CompletionResult.PASSED));

        assertEquals(EnrollmentStatus.COMPLETED, enrollment.getStatus());
        assertEquals(CompletionResult.PASSED, enrollment.getCompletionResult());
        assertNotNull(enrollment.getCompletedAt());
        assertEquals(TEACHER_ID, enrollment.getCompletedBy());
        assertLog("Hoàn thành khóa học (Đạt)");
    }

    @Test
    void completionBlockedBeforeGradeApproval() {
        Request pending = new Request();
        pending.setStatus(RequestStatus.PENDING);
        when(requestRepository.findLatestByTargetAndType(
                "COURSE", COURSE_ID, RequestType.COURSE_GRADE_APPROVAL))
                .thenReturn(Optional.of(pending));

        ErrorHandler error = assertThrows(ErrorHandler.class,
                () -> service.complete(ENROLLMENT_ID, new CompleteEnrollmentRequest(CompletionResult.PASSED)));

        assertEquals(HttpStatus.CONFLICT, error.getStatus());
        assertEquals("Bảng điểm chưa được duyệt, chưa thể xét hoàn thành", error.getMessage());
        verify(enrollmentRepository, never()).save(any(Enrollment.class));
    }

    @Test
    void completionBlockedWhenCertificateScoreMissing() {
        when(issuedDocumentRepository.findByEnrollmentIdOrderByCreatedAtDesc(ENROLLMENT_ID)).thenReturn(List.of());

        ErrorHandler error = assertThrows(ErrorHandler.class,
                () -> service.complete(ENROLLMENT_ID, new CompleteEnrollmentRequest(CompletionResult.PASSED)));

        assertEquals(HttpStatus.CONFLICT, error.getStatus());
        assertEquals("Cần nhập điểm chứng chỉ trước khi xét hoàn thành", error.getMessage());
        verify(enrollmentRepository, never()).save(any(Enrollment.class));
    }

    @Test
    void completionBlockedWhenSessionNotMarked() {
        Session session = session(20L);
        when(sessionRepository.findConductedSessions(eq(COURSE_ID), any())).thenReturn(List.of(session));
        when(attendanceRepository.findByEnrollmentIdAndSessionIdIn(ENROLLMENT_ID, java.util.Set.of(20L)))
                .thenReturn(List.of());

        ErrorHandler error = assertThrows(ErrorHandler.class,
                () -> service.complete(ENROLLMENT_ID, new CompleteEnrollmentRequest(CompletionResult.PASSED)));

        assertEquals(HttpStatus.CONFLICT, error.getStatus());
        assertEquals("Còn 1 buổi chưa điểm danh; hãy hoàn tất điểm danh trước khi xét hoàn thành",
                error.getMessage());
        verify(enrollmentRepository, never()).save(any(Enrollment.class));
    }

    @Test
    void passedBelowApprovedPassScoreIsBlocked() {
        when(issuedDocumentRepository.findByEnrollmentIdOrderByCreatedAtDesc(ENROLLMENT_ID))
                .thenReturn(List.of(documentWithScore("40")));

        ErrorHandler error = assertThrows(ErrorHandler.class,
                () -> service.complete(ENROLLMENT_ID, new CompleteEnrollmentRequest(CompletionResult.PASSED)));

        assertEquals(HttpStatus.CONFLICT, error.getStatus());
        assertTrue(error.getMessage().contains("thấp hơn điểm chuẩn đạt 50"));
        verify(enrollmentRepository, never()).save(any(Enrollment.class));
    }

    @Test
    void failedResultIsAllowedForLowScore() {
        when(issuedDocumentRepository.findByEnrollmentIdOrderByCreatedAtDesc(ENROLLMENT_ID))
                .thenReturn(List.of(documentWithScore("40")));

        service.complete(ENROLLMENT_ID, new CompleteEnrollmentRequest(CompletionResult.FAILED));

        assertEquals(EnrollmentStatus.COMPLETED, enrollment.getStatus());
        assertEquals(CompletionResult.FAILED, enrollment.getCompletionResult());
        assertLog("Hoàn thành khóa học (Không đạt)");
    }

    @Test
    void tooManyAbsencesBlockPassedResult() {
        List<Session> sessions = sessions(5);
        List<AttendanceRecord> records = new ArrayList<>();
        records.add(record(20L, AttendanceStatus.ABSENT));
        records.add(record(21L, AttendanceStatus.ABSENT));
        for (long id = 22L; id <= 24L; id++) {
            records.add(record(id, AttendanceStatus.PRESENT));
        }
        when(sessionRepository.findConductedSessions(eq(COURSE_ID), any())).thenReturn(sessions);
        when(attendanceRepository.findByEnrollmentIdAndSessionIdIn(anyLong(), anySet())).thenReturn(records);

        ErrorHandler error = assertThrows(ErrorHandler.class,
                () -> service.complete(ENROLLMENT_ID, new CompleteEnrollmentRequest(CompletionResult.PASSED)));

        assertEquals(HttpStatus.CONFLICT, error.getStatus());
        assertTrue(error.getMessage().contains("Vượt ngưỡng vắng tối đa 20.0%"));
        verify(enrollmentRepository, never()).save(any(Enrollment.class));
    }

    @Test
    void excusedAbsencesDoNotBlockPassedResult() {
        List<Session> sessions = sessions(5);
        List<AttendanceRecord> records = new ArrayList<>();
        records.add(record(20L, AttendanceStatus.EXCUSED));
        records.add(record(21L, AttendanceStatus.EXCUSED));
        for (long id = 22L; id <= 24L; id++) {
            records.add(record(id, AttendanceStatus.PRESENT));
        }
        when(sessionRepository.findConductedSessions(eq(COURSE_ID), any())).thenReturn(sessions);
        when(attendanceRepository.findByEnrollmentIdAndSessionIdIn(anyLong(), anySet())).thenReturn(records);

        service.complete(ENROLLMENT_ID, new CompleteEnrollmentRequest(CompletionResult.PASSED));

        assertEquals(EnrollmentStatus.COMPLETED, enrollment.getStatus());
        assertEquals(CompletionResult.PASSED, enrollment.getCompletionResult());
        assertLog("Hoàn thành khóa học (Đạt)");
    }

    private void assertLog(String reason) {
        ArgumentCaptor<EnrollmentStatusLog> captor = ArgumentCaptor.forClass(EnrollmentStatusLog.class);
        verify(statusLogRepository).save(captor.capture());
        EnrollmentStatusLog log = captor.getValue();
        assertEquals(ENROLLMENT_ID, log.getEnrollmentId());
        assertEquals(EnrollmentStatus.ACTIVE, log.getOldStatus());
        assertEquals(EnrollmentStatus.COMPLETED, log.getNewStatus());
        assertEquals(reason, log.getReason());
        assertEquals(TEACHER_ID, log.getChangedBy());
    }

    private List<Session> sessions(int count) {
        List<Session> result = new ArrayList<>();
        for (long id = 20L; id < 20L + count; id++) {
            result.add(session(id));
        }
        return result;
    }

    private Session session(Long id) {
        Session session = new Session();
        session.setId(id);
        session.setCourse(course);
        session.setSessionNumber(id.intValue());
        session.setTitle("Buổi " + id);
        session.setStatus(SessionStatus.COMPLETED);
        session.setStartTime(LocalDateTime.now().minusDays(1));
        session.setEndTime(LocalDateTime.now().minusDays(1).plusHours(2));
        session.setSessionDate(session.getStartTime().toLocalDate());
        return session;
    }

    private AttendanceRecord record(Long sessionId, AttendanceStatus status) {
        AttendanceRecord record = new AttendanceRecord();
        record.setEnrollmentId(ENROLLMENT_ID);
        record.setSessionId(sessionId);
        record.setStatus(status);
        return record;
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
