package com.ecms_web_application.OC01.service.impl.enrollment;

import com.ecms_web_application.OC01.config.SecurityUtils;
import com.ecms_web_application.OC01.dto.request.enrollment.TerminateEnrollmentRequest;
import com.ecms_web_application.OC01.dto.response.enrollment.EnrollmentResponse;
import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.entity.Enrollment;
import com.ecms_web_application.OC01.entity.EnrollmentStatusLog;
import com.ecms_web_application.OC01.entity.Invoice;
import com.ecms_web_application.OC01.entity.Role;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.enums.CourseStatus;
import com.ecms_web_application.OC01.entity.enums.CourseType;
import com.ecms_web_application.OC01.entity.enums.EnrollmentStatus;
import com.ecms_web_application.OC01.entity.enums.InvoiceStatus;
import com.ecms_web_application.OC01.entity.enums.InvoiceType;
import com.ecms_web_application.OC01.event.EnrollmentCreatedEvent;
import com.ecms_web_application.OC01.event.EnrollmentStatusChangedEvent;
import com.ecms_web_application.OC01.event.TransferInvoiceCreatedEvent;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import com.ecms_web_application.OC01.repository.AccountRepository;
import com.ecms_web_application.OC01.repository.AttendanceRecordRepository;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.CourseResourceRepository;
import com.ecms_web_application.OC01.repository.EnrollmentRepository;
import com.ecms_web_application.OC01.repository.EnrollmentStatusLogRepository;
import com.ecms_web_application.OC01.repository.InvoiceRepository;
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
import org.springframework.transaction.PlatformTransactionManager;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EnrollmentTransferTest {

    private static final long SOURCE_ID = 1L;
    private static final long SOURCE_COURSE_ID = 10L;
    private static final long TARGET_COURSE_ID = 20L;
    private static final long STUDENT_ID = 5L;
    private static final long ACTOR_ID = 99L;
    private static final long NEW_ENROLLMENT_ID = 2L;
    private static final long ZERO_INVOICE_ID = 77L;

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
    @InjectMocks EnrollmentServiceImpl service;

    private final AtomicReference<Invoice> savedZeroInvoice = new AtomicReference<>();

    @BeforeEach
    void loginAsAdmin() {
        Role role = new Role();
        role.setCode("ADMIN");
        Account account = new Account();
        account.setId(ACTOR_ID);
        account.setRole(role);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(account, null, List.of()));
    }

    @AfterEach
    void logout() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void reservedTransferTerminatesSourceCreatesPendingEnrollmentAndZeroPaidInvoice() {
        Enrollment source = enrollment(EnrollmentStatus.RESERVED);
        stubBase(source, course(SOURCE_COURSE_ID, "CRS-OLD", CourseType.OFFLINE, CourseStatus.ONGOING),
                course(TARGET_COURSE_ID, "CRS-NEW", CourseType.OFFLINE, CourseStatus.PUBLISHED));

        EnrollmentResponse result = service.terminate(SOURCE_ID, transferRequest(TARGET_COURSE_ID));

        assertEquals(EnrollmentStatus.TERMINATED, source.getStatus());
        assertNotNull(source.getTerminatedAt());
        assertEquals(ACTOR_ID, source.getTerminatedBy());
        assertTrue(source.getTerminationReason().contains("CRS-NEW"));
        assertEquals(EnrollmentStatus.TERMINATED, result.status());

        Invoice zero = savedZeroInvoice.get();
        assertNotNull(zero);
        assertEquals(InvoiceType.TUITION_PAYMENT, zero.getType());
        assertEquals(InvoiceStatus.PAID, zero.getStatus());
        assertEquals(0, BigDecimal.ZERO.compareTo(zero.getAmount()));
        assertEquals(STUDENT_ID, zero.getStudentId());
        assertEquals(TARGET_COURSE_ID, zero.getCourseId());
        assertNotNull(zero.getPaidAt());
        assertEquals(ACTOR_ID, zero.getConfirmedBy());
        assertEquals(ACTOR_ID, zero.getCreatedBy());
        assertTrue(zero.getReason().contains(String.valueOf(SOURCE_ID)));

        Enrollment created = capturedNewEnrollment();
        assertEquals(STUDENT_ID, created.getStudentId());
        assertEquals(TARGET_COURSE_ID, created.getCourseId());
        assertEquals(ZERO_INVOICE_ID, created.getInvoiceId());
        assertEquals(EnrollmentStatus.PENDING, created.getStatus());
        assertEquals(ACTOR_ID, created.getEnrolledBy());

        List<EnrollmentStatusLog> logs = capturedLogs();
        assertEquals(2, logs.size());
        assertTrue(logs.stream().anyMatch(log -> log.getEnrollmentId() == NEW_ENROLLMENT_ID
                && log.getOldStatus() == null && log.getNewStatus() == EnrollmentStatus.PENDING));
        assertTrue(logs.stream().anyMatch(log -> log.getEnrollmentId() == SOURCE_ID
                && log.getOldStatus() == EnrollmentStatus.RESERVED
                && log.getNewStatus() == EnrollmentStatus.TERMINATED
                && log.getReason().equals(source.getTerminationReason())));

        ArgumentCaptor<Object> events = ArgumentCaptor.forClass(Object.class);
        verify(eventPublisher, times(3)).publishEvent(events.capture());
        assertTrue(events.getAllValues().stream().anyMatch(event -> event instanceof EnrollmentCreatedEvent createdEvent
                && createdEvent.enrollmentId() == NEW_ENROLLMENT_ID));
        assertTrue(events.getAllValues().stream()
                .anyMatch(event -> event instanceof EnrollmentStatusChangedEvent changedEvent
                        && changedEvent.newStatus() == EnrollmentStatus.TERMINATED));
        assertTrue(events.getAllValues().stream().anyMatch(event -> event instanceof TransferInvoiceCreatedEvent transferEvent
                && transferEvent.invoiceId() == ZERO_INVOICE_ID));
    }

    @Test
    void transferToOngoingCourseCreatesActiveEnrollment() {
        Enrollment source = enrollment(EnrollmentStatus.RESERVED);
        stubBase(source, course(SOURCE_COURSE_ID, "CRS-OLD", CourseType.OFFLINE, CourseStatus.ONGOING),
                course(TARGET_COURSE_ID, "CRS-RUNNING", CourseType.OFFLINE, CourseStatus.ONGOING));

        service.terminate(SOURCE_ID, transferRequest(TARGET_COURSE_ID));

        assertEquals(EnrollmentStatus.ACTIVE, capturedNewEnrollment().getStatus());
        assertEquals(EnrollmentStatus.TERMINATED, source.getStatus());
    }

    @Test
    void transferToPublishedCourseCreatesPendingEnrollment() {
        Enrollment source = enrollment(EnrollmentStatus.RESERVED);
        stubBase(source, course(SOURCE_COURSE_ID, "CRS-OLD", CourseType.OFFLINE, CourseStatus.ONGOING),
                course(TARGET_COURSE_ID, "CRS-PUBLISHED", CourseType.OFFLINE, CourseStatus.PUBLISHED));

        service.terminate(SOURCE_ID, transferRequest(TARGET_COURSE_ID));

        assertEquals(EnrollmentStatus.PENDING, capturedNewEnrollment().getStatus());
        assertEquals(EnrollmentStatus.TERMINATED, source.getStatus());
    }

    @Test
    void transferRejectsOnlineSource() {
        Enrollment source = enrollment(EnrollmentStatus.RESERVED);
        stubBase(source, course(SOURCE_COURSE_ID, "CRS-OLD-ONLINE", CourseType.ONLINE, CourseStatus.ONGOING),
                course(TARGET_COURSE_ID, "CRS-NEW", CourseType.OFFLINE, CourseStatus.PUBLISHED));

        ErrorHandler error = assertThrows(ErrorHandler.class,
                () -> service.terminate(SOURCE_ID, transferRequest(TARGET_COURSE_ID)));

        assertEquals(HttpStatus.BAD_REQUEST, error.getStatus());
        assertEquals("Thao tác này chỉ áp dụng cho khóa OFFLINE", error.getMessage());
        assertEquals(EnrollmentStatus.RESERVED, source.getStatus());
        verify(invoiceRepository, never()).save(any());
    }

    @Test
    void transferRejectsActiveSource() {
        Enrollment source = enrollment(EnrollmentStatus.ACTIVE);
        stubBase(source, course(SOURCE_COURSE_ID, "CRS-OLD", CourseType.OFFLINE, CourseStatus.ONGOING),
                course(TARGET_COURSE_ID, "CRS-NEW", CourseType.OFFLINE, CourseStatus.PUBLISHED));

        ErrorHandler error = assertThrows(ErrorHandler.class,
                () -> service.terminate(SOURCE_ID, transferRequest(TARGET_COURSE_ID)));

        assertEquals(HttpStatus.CONFLICT, error.getStatus());
        assertTrue(error.getMessage().contains("đang bảo lưu"));
        assertEquals(EnrollmentStatus.ACTIVE, source.getStatus());
        verify(invoiceRepository, never()).save(any());
    }

    @Test
    void transferRequiresTargetCourse() {
        Enrollment source = enrollment(EnrollmentStatus.RESERVED);
        stubBase(source, course(SOURCE_COURSE_ID, "CRS-OLD", CourseType.OFFLINE, CourseStatus.ONGOING),
                course(TARGET_COURSE_ID, "CRS-NEW", CourseType.OFFLINE, CourseStatus.PUBLISHED));

        ErrorHandler error = assertThrows(ErrorHandler.class,
                () -> service.terminate(SOURCE_ID, transferRequest(null)));

        assertEquals(HttpStatus.BAD_REQUEST, error.getStatus());
        assertEquals("Vui lòng chọn khóa học nhận chuyển", error.getMessage());
        verify(invoiceRepository, never()).save(any());
    }

    @Test
    void transferRejectsSameCourse() {
        Enrollment source = enrollment(EnrollmentStatus.RESERVED);
        stubBase(source, course(SOURCE_COURSE_ID, "CRS-OLD", CourseType.OFFLINE, CourseStatus.ONGOING),
                course(TARGET_COURSE_ID, "CRS-NEW", CourseType.OFFLINE, CourseStatus.PUBLISHED));

        ErrorHandler error = assertThrows(ErrorHandler.class,
                () -> service.terminate(SOURCE_ID, transferRequest(SOURCE_COURSE_ID)));

        assertEquals(HttpStatus.BAD_REQUEST, error.getStatus());
        assertEquals("Khóa nhận chuyển phải khác khóa đang bảo lưu", error.getMessage());
        verify(invoiceRepository, never()).save(any());
    }

    @Test
    void transferRejectsOnlineTarget() {
        Enrollment source = enrollment(EnrollmentStatus.RESERVED);
        stubBase(source, course(SOURCE_COURSE_ID, "CRS-OLD", CourseType.OFFLINE, CourseStatus.ONGOING),
                course(TARGET_COURSE_ID, "CRS-ONLINE", CourseType.ONLINE, CourseStatus.PUBLISHED));

        ErrorHandler error = assertThrows(ErrorHandler.class,
                () -> service.terminate(SOURCE_ID, transferRequest(TARGET_COURSE_ID)));

        assertEquals(HttpStatus.CONFLICT, error.getStatus());
        assertEquals("Chọn một khóa OFFLINE tương đương đang nhận học viên", error.getMessage());
        verify(invoiceRepository, never()).save(any());
    }

    @Test
    void transferRejectsFinishedTarget() {
        Enrollment source = enrollment(EnrollmentStatus.RESERVED);
        stubBase(source, course(SOURCE_COURSE_ID, "CRS-OLD", CourseType.OFFLINE, CourseStatus.ONGOING),
                course(TARGET_COURSE_ID, "CRS-DONE", CourseType.OFFLINE, CourseStatus.FINISHED));

        ErrorHandler error = assertThrows(ErrorHandler.class,
                () -> service.terminate(SOURCE_ID, transferRequest(TARGET_COURSE_ID)));

        assertEquals(HttpStatus.CONFLICT, error.getStatus());
        assertEquals("Chọn một khóa OFFLINE tương đương đang nhận học viên", error.getMessage());
        verify(invoiceRepository, never()).save(any());
    }

    @Test
    void transferRejectsStudentAlreadyEnrolledInTarget() {
        Enrollment source = enrollment(EnrollmentStatus.RESERVED);
        stubBase(source, course(SOURCE_COURSE_ID, "CRS-OLD", CourseType.OFFLINE, CourseStatus.ONGOING),
                course(TARGET_COURSE_ID, "CRS-NEW", CourseType.OFFLINE, CourseStatus.PUBLISHED));
        when(enrollmentRepository.existsByCourseIdAndStudentIdAndStatusNot(
                TARGET_COURSE_ID, STUDENT_ID, EnrollmentStatus.TERMINATED)).thenReturn(true);

        ErrorHandler error = assertThrows(ErrorHandler.class,
                () -> service.terminate(SOURCE_ID, transferRequest(TARGET_COURSE_ID)));

        assertEquals(HttpStatus.CONFLICT, error.getStatus());
        assertEquals("Học viên đã có ghi danh còn hiệu lực trong khóa nhận chuyển", error.getMessage());
        assertEquals(EnrollmentStatus.RESERVED, source.getStatus());
        verify(invoiceRepository, never()).save(any());
    }

    @Test
    void targetCourseIdIsRejectedForNonTransferReason() {
        Enrollment source = enrollment(EnrollmentStatus.RESERVED);
        stubBase(source, course(SOURCE_COURSE_ID, "CRS-OLD", CourseType.OFFLINE, CourseStatus.ONGOING),
                course(TARGET_COURSE_ID, "CRS-NEW", CourseType.OFFLINE, CourseStatus.PUBLISHED));
        TerminateEnrollmentRequest request = new TerminateEnrollmentRequest();
        request.setReason("Học viên xin chấm dứt ghi danh sau bảo lưu");
        request.setTargetCourseId(TARGET_COURSE_ID);

        ErrorHandler error = assertThrows(ErrorHandler.class, () -> service.terminate(SOURCE_ID, request));

        assertEquals(HttpStatus.BAD_REQUEST, error.getStatus());
        assertEquals("Chỉ chọn khóa mới khi lý do chấm dứt ghi danh là Chuyển khóa", error.getMessage());
        verify(invoiceRepository, never()).save(any());
    }

    @Test
    void customReasonKeepsNormalTerminationWithoutInvoice() {
        Enrollment source = enrollment(EnrollmentStatus.RESERVED);
        stubBase(source, course(SOURCE_COURSE_ID, "CRS-OLD", CourseType.OFFLINE, CourseStatus.ONGOING),
                course(TARGET_COURSE_ID, "CRS-NEW", CourseType.OFFLINE, CourseStatus.PUBLISHED));
        TerminateEnrollmentRequest request = new TerminateEnrollmentRequest();
        request.setReason("Lý do khác: Chuyển khóa theo yêu cầu phụ huynh");

        service.terminate(SOURCE_ID, request);

        assertEquals(EnrollmentStatus.TERMINATED, source.getStatus());
        assertEquals("Lý do khác: Chuyển khóa theo yêu cầu phụ huynh", source.getTerminationReason());
        verify(invoiceRepository, never()).save(any());
        verify(enrollmentRepository, times(1)).save(source);
    }

    private TerminateEnrollmentRequest transferRequest(Long targetCourseId) {
        TerminateEnrollmentRequest request = new TerminateEnrollmentRequest();
        request.setReason("Chuyển khóa");
        request.setTargetCourseId(targetCourseId);
        return request;
    }

    private void stubBase(Enrollment source, Course sourceCourse, Course targetCourse) {
        lenient().when(enrollmentRepository.findByIdForUpdate(SOURCE_ID)).thenReturn(Optional.of(source));
        lenient().when(enrollmentRepository.save(any(Enrollment.class))).thenAnswer(invocation -> {
            Enrollment enrollment = invocation.getArgument(0);
            if (enrollment.getId() == null) enrollment.setId(NEW_ENROLLMENT_ID);
            return enrollment;
        });
        lenient().when(courseRepository.findById(SOURCE_COURSE_ID)).thenReturn(Optional.of(sourceCourse));
        lenient().when(courseRepository.findById(TARGET_COURSE_ID)).thenReturn(Optional.of(targetCourse));
        lenient().when(courseRepository.findByIdForUpdate(TARGET_COURSE_ID)).thenReturn(Optional.of(targetCourse));
        lenient().when(studentRepository.findById(anyLong())).thenReturn(Optional.empty());
        lenient().when(accountRepository.findById(anyLong())).thenReturn(Optional.empty());
        lenient().when(invoiceRepository.save(any(Invoice.class))).thenAnswer(invocation -> {
            Invoice invoice = invocation.getArgument(0);
            invoice.setId(ZERO_INVOICE_ID);
            savedZeroInvoice.set(invoice);
            return invoice;
        });
        lenient().when(invoiceRepository.findById(anyLong())).thenAnswer(invocation -> {
            Long id = invocation.getArgument(0);
            return Long.valueOf(ZERO_INVOICE_ID).equals(id)
                    ? Optional.ofNullable(savedZeroInvoice.get()) : Optional.empty();
        });
        lenient().when(attendanceRepository.countThresholdAbsences(anyLong(), anyLong(), any())).thenReturn(0L);
        lenient().when(entityManager.createNativeQuery(anyString())).thenReturn(nativeQuery);
        lenient().when(nativeQuery.setParameter(anyString(), any())).thenReturn(nativeQuery);
        lenient().when(nativeQuery.getSingleResult()).thenReturn(1L);
    }

    private Enrollment capturedNewEnrollment() {
        ArgumentCaptor<Enrollment> captor = ArgumentCaptor.forClass(Enrollment.class);
        verify(enrollmentRepository, times(2)).save(captor.capture());
        return captor.getAllValues().stream()
                .filter(e -> e.getId() == NEW_ENROLLMENT_ID).findFirst().orElseThrow();
    }

    private List<EnrollmentStatusLog> capturedLogs() {
        ArgumentCaptor<EnrollmentStatusLog> captor = ArgumentCaptor.forClass(EnrollmentStatusLog.class);
        verify(statusLogRepository, times(2)).save(captor.capture());
        return captor.getAllValues();
    }

    private Enrollment enrollment(EnrollmentStatus status) {
        Enrollment enrollment = new Enrollment();
        enrollment.setId(SOURCE_ID);
        enrollment.setStudentId(STUDENT_ID);
        enrollment.setCourseId(SOURCE_COURSE_ID);
        enrollment.setInvoiceId(7L);
        enrollment.setStatus(status);
        return enrollment;
    }

    private Course course(long id, String code, CourseType type, CourseStatus status) {
        Course course = new Course();
        course.setId(id);
        course.setCode(code);
        course.setTitle("Khóa " + code);
        course.setCourseType(type);
        course.setStatus(status);
        course.setCurrentStudents(0);
        return course;
    }
}
