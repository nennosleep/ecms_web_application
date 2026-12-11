package com.ecms_web_application.OC01.service.impl.enrollment;

import com.ecms_web_application.OC01.dto.request.enrollment.SaveSessionAttendanceRequest;
import com.ecms_web_application.OC01.dto.response.enrollment.SessionAttendanceResponse;
import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.entity.AttendanceRecord;
import com.ecms_web_application.OC01.entity.AuditLog;
import com.ecms_web_application.OC01.entity.Enrollment;
import com.ecms_web_application.OC01.entity.Role;
import com.ecms_web_application.OC01.entity.Student;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.course.Session;
import com.ecms_web_application.OC01.entity.enums.AttendanceStatus;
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
import org.mockito.ArgumentMatchers;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.PlatformTransactionManager;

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
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SessionAttendanceSaveTest {

    private static final Long COURSE_ID = 10L;
    private static final Long SESSION_ID = 20L;
    private static final Long ENROLLMENT_ID = 50L;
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

    private final List<AttendanceRecord> storedRecords = new ArrayList<>();
    private Session session;

    @BeforeEach
    void setUp() {
        login("INSTRUCTOR", TEACHER_ID);

        Account teacher = account(TEACHER_ID, "INSTRUCTOR");
        Course course = new Course();
        course.setId(COURSE_ID);
        course.setCode("CRS-ATTENDANCE");
        course.setTitle("Khóa điểm danh");
        course.setCourseType(CourseType.OFFLINE);
        course.setStatus(CourseStatus.ONGOING);
        course.setTeacher(teacher);

        session = new Session();
        session.setId(SESSION_ID);
        session.setCourse(course);
        session.setTeacher(teacher);
        session.setSessionNumber(1);
        session.setTitle("Buổi 1");
        session.setStatus(SessionStatus.SCHEDULED);
        session.setStartTime(LocalDateTime.now().minusHours(2));
        session.setEndTime(LocalDateTime.now().plusHours(1));
        session.setSessionDate(session.getStartTime().toLocalDate());

        Enrollment enrollment = new Enrollment();
        enrollment.setId(ENROLLMENT_ID);
        enrollment.setCourseId(COURSE_ID);
        enrollment.setStudentId(60L);
        enrollment.setStatus(EnrollmentStatus.ACTIVE);
        enrollment.setEnrolledAt(LocalDateTime.now().minusDays(7));

        storedRecords.clear();
        lenient().when(sessionRepository.findByIdForUpdate(SESSION_ID)).thenReturn(Optional.of(session));
        lenient().when(sessionRepository.findAllById(anySet())).thenReturn(List.of(session));
        lenient().when(courseRepository.findById(COURSE_ID)).thenReturn(Optional.of(course));
        lenient().when(enrollmentRepository.findByCourseIdAndStatus(COURSE_ID, EnrollmentStatus.ACTIVE))
                .thenReturn(List.of(enrollment));
        lenient().when(enrollmentRepository.findAllById(anySet())).thenReturn(List.of(enrollment));
        lenient().when(studentRepository.findAllById(anySet())).thenReturn(List.of());
        lenient().when(attendanceRepository.findBySessionIdOrderByEnrollmentIdAsc(SESSION_ID))
                .thenAnswer(inv -> List.copyOf(storedRecords));
        lenient().when(attendanceRepository.saveAll(ArgumentMatchers.<Iterable<AttendanceRecord>>any()))
                .thenAnswer(inv -> {
                    Iterable<AttendanceRecord> iterable = inv.getArgument(0);
                    List<AttendanceRecord> saved = new ArrayList<>();
                    iterable.forEach(saved::add);
                    saved.forEach(record -> {
                        if (!storedRecords.contains(record)) {
                            storedRecords.add(record);
                        }
                    });
                    return saved;
                });
        lenient().when(requestRepository.findLatestByTargetAndType(
                        eq("COURSE"), eq(COURSE_ID), eq(RequestType.COURSE_GRADE_APPROVAL)))
                .thenReturn(Optional.empty());
        lenient().when(requestRepository.findAllByTargetsAndType(
                        eq("SESSION"), anySet(), eq(RequestType.LEAVE_FEEDBACK)))
                .thenReturn(List.of());
        lenient().when(requestRepository.findAllByRequestTypeAndTargetEntityTypeAndTargetEntityIdAndStatus(
                        eq(RequestType.LEAVE_FEEDBACK), eq("SESSION"), eq(SESSION_ID), eq(RequestStatus.APPROVED)))
                .thenReturn(List.of());
    }

    @AfterEach
    void logout() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void instructorMarksPresentAndAuditLogIsCreated() {
        SessionAttendanceResponse response = service.saveSessionAttendance(
                COURSE_ID, SESSION_ID,
                attendanceRequest(record(ENROLLMENT_ID, AttendanceStatus.PRESENT, "Có mặt đúng giờ")));

        assertTrue(response.editable());
        assertEquals(SESSION_ID, response.sessionId());
        assertEquals(1, response.records().size());
        assertEquals(AttendanceStatus.PRESENT, response.records().get(0).status());

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<AttendanceRecord>> captor = ArgumentCaptor.forClass(List.class);
        verify(attendanceRepository).saveAll(captor.capture());
        AttendanceRecord saved = captor.getValue().get(0);
        assertEquals(ENROLLMENT_ID, saved.getEnrollmentId());
        assertEquals(SESSION_ID, saved.getSessionId());
        assertEquals(AttendanceStatus.PRESENT, saved.getStatus());
        assertEquals("Có mặt đúng giờ", saved.getNote());
        assertEquals(TEACHER_ID, saved.getMarkedBy());
        assertEquals(TEACHER_ID, saved.getUpdatedBy());

        ArgumentCaptor<AuditLog> logCaptor = ArgumentCaptor.forClass(AuditLog.class);
        verify(auditLogRepository).save(logCaptor.capture());
        AuditLog log = logCaptor.getValue();
        assertEquals("CREATE", log.getAction());
        assertEquals("SESSION_ATTENDANCE", log.getEntityType());
        assertEquals(SESSION_ID, log.getEntityId());
        assertEquals("NOT_MARKED", log.getOldValue().get("status"));
        assertEquals("PRESENT", log.getNewValue().get("status"));
    }

    @Test
    void updatingExistingAbsenceWritesUpdateAuditLog() {
        AttendanceRecord existing = new AttendanceRecord();
        existing.setId(1L);
        existing.setEnrollmentId(ENROLLMENT_ID);
        existing.setSessionId(SESSION_ID);
        existing.setStatus(AttendanceStatus.ABSENT);
        existing.setNote("Vắng mặt");
        storedRecords.add(existing);

        service.saveSessionAttendance(COURSE_ID, SESSION_ID,
                attendanceRequest(record(ENROLLMENT_ID, AttendanceStatus.PRESENT, "Đã đi học bù")));

        assertEquals(AttendanceStatus.PRESENT, existing.getStatus());
        assertEquals("Đã đi học bù", existing.getNote());
        assertEquals(TEACHER_ID, existing.getUpdatedBy());
        verify(attendanceRepository).saveAll(ArgumentMatchers.argThat(records -> {
            List<AttendanceRecord> list = new ArrayList<>();
            records.forEach(list::add);
            return list.size() == 1 && list.get(0) == existing;
        }));

        ArgumentCaptor<AuditLog> logCaptor = ArgumentCaptor.forClass(AuditLog.class);
        verify(auditLogRepository).save(logCaptor.capture());
        assertEquals("UPDATE", logCaptor.getValue().getAction());
        assertEquals("ABSENT", logCaptor.getValue().getOldValue().get("status"));
        assertEquals("PRESENT", logCaptor.getValue().getNewValue().get("status"));
    }

    @Test
    void duplicateEnrollmentInPayloadIsRejected() {
        ErrorHandler error = assertThrows(ErrorHandler.class,
                () -> service.saveSessionAttendance(COURSE_ID, SESSION_ID, attendanceRequest(
                        record(ENROLLMENT_ID, AttendanceStatus.PRESENT, null),
                        record(ENROLLMENT_ID, AttendanceStatus.ABSENT, null))));

        assertEquals(HttpStatus.BAD_REQUEST, error.getStatus());
        assertTrue(error.getMessage().contains("một trạng thái điểm danh hợp lệ"));
        verify(attendanceRepository, never()).saveAll(ArgumentMatchers.<Iterable<AttendanceRecord>>any());
    }

    @Test
    void enrollmentOutsideSessionIsRejected() {
        ErrorHandler error = assertThrows(ErrorHandler.class,
                () -> service.saveSessionAttendance(COURSE_ID, SESSION_ID,
                        attendanceRequest(record(999L, AttendanceStatus.PRESENT, null))));

        assertEquals(HttpStatus.BAD_REQUEST, error.getStatus());
        verify(attendanceRepository, never()).saveAll(ArgumentMatchers.<Iterable<AttendanceRecord>>any());
    }

    @Test
    void approvedLeaveBlocksAttendanceStatusChange() {
        AttendanceRecord existing = new AttendanceRecord();
        existing.setId(2L);
        existing.setEnrollmentId(ENROLLMENT_ID);
        existing.setSessionId(SESSION_ID);
        existing.setStatus(AttendanceStatus.EXCUSED);
        existing.setNote("Đã duyệt nghỉ phép");
        storedRecords.add(existing);

        Request leave = new Request();
        leave.setId(77L);
        leave.setPayload(Map.of("enrollmentId", ENROLLMENT_ID));
        when(requestRepository.findAllByRequestTypeAndTargetEntityTypeAndTargetEntityIdAndStatus(
                RequestType.LEAVE_FEEDBACK, "SESSION", SESSION_ID, RequestStatus.APPROVED))
                .thenReturn(List.of(leave));

        ErrorHandler error = assertThrows(ErrorHandler.class,
                () -> service.saveSessionAttendance(COURSE_ID, SESSION_ID,
                        attendanceRequest(record(ENROLLMENT_ID, AttendanceStatus.PRESENT, null))));

        assertEquals(HttpStatus.CONFLICT, error.getStatus());
        assertTrue(error.getMessage().contains("có đơn nghỉ phép đã duyệt"));
        verify(attendanceRepository, never()).saveAll(ArgumentMatchers.<Iterable<AttendanceRecord>>any());
    }

    @Test
    void approvedLeaveStillAllowsEditingOnlyTheNote() {
        AttendanceRecord existing = new AttendanceRecord();
        existing.setId(3L);
        existing.setEnrollmentId(ENROLLMENT_ID);
        existing.setSessionId(SESSION_ID);
        existing.setStatus(AttendanceStatus.EXCUSED);
        existing.setNote("Đã duyệt nghỉ phép");
        storedRecords.add(existing);

        Request leave = new Request();
        leave.setId(78L);
        leave.setPayload(Map.of("enrollmentId", ENROLLMENT_ID));
        when(requestRepository.findAllByRequestTypeAndTargetEntityTypeAndTargetEntityIdAndStatus(
                RequestType.LEAVE_FEEDBACK, "SESSION", SESSION_ID, RequestStatus.APPROVED))
                .thenReturn(List.of(leave));

        service.saveSessionAttendance(COURSE_ID, SESSION_ID,
                attendanceRequest(record(ENROLLMENT_ID, AttendanceStatus.EXCUSED, "Có phản hồi thêm")));

        assertEquals("Có phản hồi thêm", existing.getNote());
        verify(attendanceRepository).saveAll(ArgumentMatchers.<Iterable<AttendanceRecord>>any());
    }

    @Test
    void adminCannotSaveAttendance() {
        login("ADMIN", 1L);

        ErrorHandler error = assertThrows(ErrorHandler.class,
                () -> service.saveSessionAttendance(COURSE_ID, SESSION_ID,
                        attendanceRequest(record(ENROLLMENT_ID, AttendanceStatus.PRESENT, null))));

        assertEquals(HttpStatus.FORBIDDEN, error.getStatus());
        assertEquals("Quản trị viên chỉ được xem điểm danh", error.getMessage());
        verify(attendanceRepository, never()).saveAll(ArgumentMatchers.<Iterable<AttendanceRecord>>any());
    }

    @Test
    void sessionInFutureIsNotEditable() {
        session.setStartTime(LocalDateTime.now().plusHours(1));
        session.setEndTime(LocalDateTime.now().plusHours(3));

        ErrorHandler error = assertThrows(ErrorHandler.class,
                () -> service.saveSessionAttendance(COURSE_ID, SESSION_ID,
                        attendanceRequest(record(ENROLLMENT_ID, AttendanceStatus.PRESENT, null))));

        assertEquals(HttpStatus.FORBIDDEN, error.getStatus());
        assertEquals("Buổi học chưa diễn ra nên chưa thể điểm danh", error.getMessage());
        verify(attendanceRepository, never()).saveAll(ArgumentMatchers.<Iterable<AttendanceRecord>>any());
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

    private SaveSessionAttendanceRequest attendanceRequest(SaveSessionAttendanceRequest.Record... records) {
        SaveSessionAttendanceRequest request = new SaveSessionAttendanceRequest();
        request.setRecords(List.of(records));
        return request;
    }

    private SaveSessionAttendanceRequest.Record record(Long enrollmentId,
            AttendanceStatus status, String note) {
        SaveSessionAttendanceRequest.Record record = new SaveSessionAttendanceRequest.Record();
        record.setEnrollmentId(enrollmentId);
        record.setStatus(status);
        record.setNote(note);
        return record;
    }
}
