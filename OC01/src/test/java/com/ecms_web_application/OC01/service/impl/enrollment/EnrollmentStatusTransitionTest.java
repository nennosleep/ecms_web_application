package com.ecms_web_application.OC01.service.impl.enrollment;

import com.ecms_web_application.OC01.config.SecurityUtils;
import com.ecms_web_application.OC01.dto.request.enrollment.CompleteEnrollmentRequest;
import com.ecms_web_application.OC01.dto.request.enrollment.ReopenCompletionRequest;
import com.ecms_web_application.OC01.dto.request.enrollment.ReserveEnrollmentRequest;
import com.ecms_web_application.OC01.dto.request.enrollment.TerminateEnrollmentRequest;
import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.entity.Enrollment;
import com.ecms_web_application.OC01.entity.certificate.IssuedDocument;
import com.ecms_web_application.OC01.entity.EnrollmentStatusLog;
import com.ecms_web_application.OC01.entity.Role;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.enums.CompletionResult;
import com.ecms_web_application.OC01.entity.enums.CourseStatus;
import com.ecms_web_application.OC01.entity.enums.CourseType;
import com.ecms_web_application.OC01.entity.enums.EnrollmentStatus;
import com.ecms_web_application.OC01.entity.enums.RequestStatus;
import com.ecms_web_application.OC01.entity.enums.RequestType;
import com.ecms_web_application.OC01.entity.request.Request;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import com.ecms_web_application.OC01.repository.AccountRepository;
import com.ecms_web_application.OC01.repository.AttendanceRecordRepository;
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
import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;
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
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.PlatformTransactionManager;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EnrollmentStatusTransitionTest {

    @Mock EnrollmentRepository enrollmentRepository;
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
    @Mock Query nativeQuery;
    @Mock PlatformTransactionManager transactionManager;
    @Mock RequestRepository requestRepository;
    @Mock ApplicationEventPublisher eventPublisher;
    @Mock IssuedDocumentRepository issuedDocumentRepository;
    @InjectMocks EnrollmentServiceImpl service;

    @BeforeEach
    void loginAs() {
        setCurrentAccount("ADMIN");
    }

    @AfterEach
    void logout() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void activeBecomesReservedWithAuditLog() {
        Enrollment enrollment = enrollment(EnrollmentStatus.ACTIVE);
        Course course = course(CourseType.OFFLINE, CourseStatus.ONGOING);
        stubBase(enrollment, course);

        ReserveEnrollmentRequest request = new ReserveEnrollmentRequest();
        request.setReason("Chuyển sang lớp khác");
        request.setStartDate(LocalDate.now());
        request.setEndDate(LocalDate.now().plusDays(30));

        service.reserve(1L, request);

        assertEquals(EnrollmentStatus.RESERVED, enrollment.getStatus());
        assertEquals("Chuyển sang lớp khác", enrollment.getHoldReason());
        assertNotNull(enrollment.getHoldStartDate());
        assertNotNull(enrollment.getHoldEndDate());
        assertLog(EnrollmentStatus.ACTIVE, EnrollmentStatus.RESERVED, "Chuyển sang lớp khác");
    }

    @Test
    void pendingCanBeReserved() {
        Enrollment enrollment = enrollment(EnrollmentStatus.PENDING);
        stubBase(enrollment, course(CourseType.OFFLINE, CourseStatus.PUBLISHED));

        ReserveEnrollmentRequest request = new ReserveEnrollmentRequest();
        request.setReason("Thử bảo lưu");
        request.setStartDate(LocalDate.now());
        request.setEndDate(LocalDate.now().plusDays(30));

        service.reserve(1L, request);

        assertEquals(EnrollmentStatus.RESERVED, enrollment.getStatus());
        assertEquals("Thử bảo lưu", enrollment.getHoldReason());
        assertLog(EnrollmentStatus.PENDING, EnrollmentStatus.RESERVED, "Thử bảo lưu");
    }

    @Test
    void secondReservationOfSameCourseIsRejected() {
        Enrollment enrollment = enrollment(EnrollmentStatus.ACTIVE);
        stubBase(enrollment, course(CourseType.OFFLINE, CourseStatus.ONGOING));
        EnrollmentStatusLog previous = new EnrollmentStatusLog();
        previous.setNewStatus(EnrollmentStatus.RESERVED);
        when(statusLogRepository.findByEnrollmentIdOrderByChangedAtDesc(1L)).thenReturn(List.of(previous));

        ReserveEnrollmentRequest request = new ReserveEnrollmentRequest();
        request.setReason("Bảo lưu lần 2");
        request.setStartDate(LocalDate.now());
        request.setEndDate(LocalDate.now().plusDays(30));

        ErrorHandler error = assertThrows(ErrorHandler.class, () -> service.reserve(1L, request));
        assertEquals(HttpStatus.CONFLICT, error.getStatus());
        assertTrue(error.getMessage().contains("chỉ được bảo lưu một lần"));
        verify(enrollmentRepository, never()).save(any());
    }

    @Test
    void reservedCanBeTerminatedWithAuditLog() {
        Enrollment enrollment = enrollment(EnrollmentStatus.RESERVED);
        Course course = course(CourseType.OFFLINE, CourseStatus.ONGOING);
        stubBase(enrollment, course);

        TerminateEnrollmentRequest request = new TerminateEnrollmentRequest();
        request.setReason("Học viên xin chấm dứt ghi danh sau bảo lưu");

        service.terminate(1L, request);

        assertEquals(EnrollmentStatus.TERMINATED, enrollment.getStatus());
        assertEquals("Học viên xin chấm dứt ghi danh sau bảo lưu", enrollment.getTerminationReason());
        assertNotNull(enrollment.getTerminatedAt());
        assertLog(EnrollmentStatus.RESERVED, EnrollmentStatus.TERMINATED,
                "Học viên xin chấm dứt ghi danh sau bảo lưu");
    }

    @Test
    void pendingCannotBeTerminated() {
        Enrollment enrollment = enrollment(EnrollmentStatus.PENDING);
        stubBase(enrollment, course(CourseType.OFFLINE, CourseStatus.PUBLISHED));

        TerminateEnrollmentRequest request = new TerminateEnrollmentRequest();
        request.setReason("Thử chấm dứt ghi danh chờ khai giảng");

        ErrorHandler error = assertThrows(ErrorHandler.class, () -> service.terminate(1L, request));

        assertEquals(HttpStatus.CONFLICT, error.getStatus());
        assertEquals("Chỉ có thể chuyển ghi danh đang học hoặc bảo lưu sang chấm dứt ghi danh", error.getMessage());
        assertEquals(EnrollmentStatus.PENDING, enrollment.getStatus());
        verify(enrollmentRepository, never()).save(any());
    }

    @Test
    void activeBecomesTerminatedWithAuditLog() {
        Enrollment enrollment = enrollment(EnrollmentStatus.ACTIVE);
        stubBase(enrollment, course(CourseType.OFFLINE, CourseStatus.ONGOING));

        TerminateEnrollmentRequest request = new TerminateEnrollmentRequest();
        request.setReason("Rút học phí, thôi học");

        service.terminate(1L, request);

        assertEquals(EnrollmentStatus.TERMINATED, enrollment.getStatus());
        assertEquals("Rút học phí, thôi học", enrollment.getTerminationReason());
        assertNotNull(enrollment.getTerminatedAt());
        assertEquals(99L, enrollment.getTerminatedBy());
        assertLog(EnrollmentStatus.ACTIVE, EnrollmentStatus.TERMINATED, "Rút học phí, thôi học");
    }

    @Test
    void completedEnrollmentCannotBeTerminated() {
        Enrollment enrollment = enrollment(EnrollmentStatus.COMPLETED);
        stubBase(enrollment, course(CourseType.OFFLINE, CourseStatus.FINISHED));

        TerminateEnrollmentRequest request = new TerminateEnrollmentRequest();
        request.setReason("Thử thôi học");

        ErrorHandler error = assertThrows(ErrorHandler.class, () -> service.terminate(1L, request));
        assertEquals(HttpStatus.CONFLICT, error.getStatus());
        assertEquals("Ghi danh đã kết thúc vòng đời", error.getMessage());
        verify(enrollmentRepository, never()).save(any());
    }

    @Test
    void activeBecomesCompletedWithAuditLog() {
        setCurrentAccount("INSTRUCTOR");
        Enrollment enrollment = enrollment(EnrollmentStatus.ACTIVE);
        IssuedDocument doc = new IssuedDocument();
        doc.setEnrollmentId(1L);
        doc.setScores(Map.of("TOTAL", BigDecimal.valueOf(80)));
        when(issuedDocumentRepository.findByEnrollmentIdOrderByCreatedAtDesc(1L)).thenReturn(List.of(doc));
        Course course = course(CourseType.OFFLINE, CourseStatus.FINISHED);
        course.setTeacher(currentAccount());
        stubBase(enrollment, course);
        Request approved = new Request();
        approved.setStatus(RequestStatus.APPROVED);
        approved.setPayload(Map.of("passScore", 50));
        when(requestRepository.findLatestByTargetAndType("COURSE", 10L, RequestType.COURSE_GRADE_APPROVAL))
                .thenReturn(Optional.of(approved));
        when(sessionRepository.findConductedSessions(eq(10L), any())).thenReturn(List.of());

        service.complete(1L, new CompleteEnrollmentRequest(CompletionResult.PASSED));

        assertEquals(EnrollmentStatus.COMPLETED, enrollment.getStatus());
        assertEquals(CompletionResult.PASSED, enrollment.getCompletionResult());
        assertNotNull(enrollment.getCompletedAt());
        assertLog(EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED, "Hoàn thành khóa học (Đạt)");
    }

    @Test
    void completedBecomesActiveAgainWhenReopened() {
        setCurrentAccount("INSTRUCTOR");
        Enrollment enrollment = enrollment(EnrollmentStatus.COMPLETED);
        enrollment.setCompletedAt(java.time.LocalDateTime.now());
        enrollment.setCompletionResult(CompletionResult.FAILED);
        Course course = course(CourseType.OFFLINE, CourseStatus.FINISHED);
        course.setTeacher(currentAccount());
        stubBase(enrollment, course);

        service.reopenCompletion(1L, new ReopenCompletionRequest("Xét lại kết quả"));

        assertEquals(EnrollmentStatus.ACTIVE, enrollment.getStatus());
        assertNull(enrollment.getCompletedAt());
        assertNull(enrollment.getCompletionResult());
        assertLog(EnrollmentStatus.COMPLETED, EnrollmentStatus.ACTIVE,
                "Hoàn tác xét hoàn thành: Xét lại kết quả");
    }

    @Test
    void sameStatusChangeIsRejected() {
        Enrollment enrollment = enrollment(EnrollmentStatus.ACTIVE);
        stubBase(enrollment, course(CourseType.OFFLINE, CourseStatus.ONGOING));

        ErrorHandler error = assertThrows(ErrorHandler.class,
                () -> ReflectionTestUtils.invokeMethod(service, "changeStatus",
                        enrollment, EnrollmentStatus.ACTIVE, "Đổi cùng trạng thái"));

        assertEquals(HttpStatus.CONFLICT, error.getStatus());
        assertEquals("Ghi danh đã ở trạng thái này", error.getMessage());
        verify(enrollmentRepository, never()).save(any());
    }

    private void setCurrentAccount(String roleCode) {
        Role role = new Role();
        role.setCode(roleCode);
        Account account = currentAccount();
        account.setRole(role);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(account, null, List.of()));
    }

    private Account currentAccount() {
        Account account = SecurityUtils.getCurrentAccount();
        if (account != null) return account;
        account = new Account();
        account.setId(99L);
        return account;
    }

    private void stubBase(Enrollment enrollment, Course course) {
        lenient().when(enrollmentRepository.findByIdForUpdate(1L)).thenReturn(Optional.of(enrollment));
        lenient().when(enrollmentRepository.save(any(Enrollment.class))).thenAnswer(i -> i.getArgument(0));
        lenient().when(courseRepository.findById(10L)).thenReturn(Optional.of(course));
        lenient().when(courseRepository.findByIdForUpdate(10L)).thenReturn(Optional.of(course));
        lenient().when(studentRepository.findById(anyLong())).thenReturn(Optional.empty());
        lenient().when(invoiceRepository.findById(anyLong())).thenReturn(Optional.empty());
        lenient().when(attendanceRepository.countThresholdAbsences(anyLong(), anyLong(), any())).thenReturn(0L);
        lenient().when(statusLogRepository.findByEnrollmentIdOrderByChangedAtDesc(1L)).thenReturn(List.of());
        lenient().when(entityManager.createNativeQuery(anyString())).thenReturn(nativeQuery);
        lenient().when(nativeQuery.setParameter(anyString(), any())).thenReturn(nativeQuery);
    }

    private void assertLog(EnrollmentStatus oldStatus, EnrollmentStatus newStatus, String reason) {
        ArgumentCaptor<EnrollmentStatusLog> captor = ArgumentCaptor.forClass(EnrollmentStatusLog.class);
        verify(statusLogRepository).save(captor.capture());
        EnrollmentStatusLog log = captor.getValue();
        assertEquals(1L, log.getEnrollmentId());
        assertEquals(oldStatus, log.getOldStatus());
        assertEquals(newStatus, log.getNewStatus());
        assertEquals(reason, log.getReason());
        assertEquals(99L, log.getChangedBy());
    }

    private Enrollment enrollment(EnrollmentStatus status) {
        Enrollment enrollment = new Enrollment();
        enrollment.setId(1L);
        enrollment.setStudentId(5L);
        enrollment.setCourseId(10L);
        enrollment.setInvoiceId(7L);
        enrollment.setStatus(status);
        return enrollment;
    }

    private Course course(CourseType type, CourseStatus status) {
        Course course = new Course();
        course.setId(10L);
        course.setCode("CRS-DEMO");
        course.setTitle("Khóa demo");
        course.setCourseType(type);
        course.setStatus(status);
        return course;
    }
}
