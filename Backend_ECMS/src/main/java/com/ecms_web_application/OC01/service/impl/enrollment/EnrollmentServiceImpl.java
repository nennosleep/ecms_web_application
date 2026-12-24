package com.ecms_web_application.OC01.service.impl.enrollment;

import com.ecms_web_application.OC01.config.SecurityUtils;
import com.ecms_web_application.OC01.dto.request.NotificationRequest;
import com.ecms_web_application.OC01.dto.request.StudentConvertFromLeadRequest;
import com.ecms_web_application.OC01.dto.request.enrollment.CompleteEnrollmentRequest;
import com.ecms_web_application.OC01.dto.request.enrollment.ReopenCompletionRequest;
import com.ecms_web_application.OC01.dto.request.enrollment.RestoreEnrollmentRequest;
import com.ecms_web_application.OC01.dto.request.enrollment.ReopenGradeSheetRequest;
import com.ecms_web_application.OC01.dto.request.enrollment.SaveSessionAttendanceRequest;
import com.ecms_web_application.OC01.dto.request.enrollment.ReserveEnrollmentRequest;
import com.ecms_web_application.OC01.dto.request.enrollment.TerminateEnrollmentRequest;
import com.ecms_web_application.OC01.dto.response.StudentResponse;
import com.ecms_web_application.OC01.dto.response.enrollment.AttendanceAuditLogResponse;
import com.ecms_web_application.OC01.dto.response.enrollment.AttendanceMatrixResponse;
import com.ecms_web_application.OC01.dto.response.enrollment.AttendanceRecordResponse;
import com.ecms_web_application.OC01.dto.response.enrollment.EnrollmentResponse;
import com.ecms_web_application.OC01.dto.response.enrollment.EnrollmentStatusLogResponse;
import com.ecms_web_application.OC01.dto.response.enrollment.EnrollmentSummaryResponse;
import com.ecms_web_application.OC01.dto.request.request.RequestCreateRequest;
import com.ecms_web_application.OC01.dto.response.enrollment.GradeReviewStatusResponse;
import com.ecms_web_application.OC01.entity.request.Request;
import com.ecms_web_application.OC01.service.CourseService;
import com.ecms_web_application.OC01.service.request.RequestService;
import com.ecms_web_application.OC01.dto.response.enrollment.SessionAttendanceResponse;
import com.ecms_web_application.OC01.entity.*;
import com.ecms_web_application.OC01.entity.certificate.CertificateType;
import com.ecms_web_application.OC01.entity.certificate.IssuedDocument;
import com.ecms_web_application.OC01.entity.enums.*;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import com.ecms_web_application.OC01.generic.CourseScoreScale;
import com.ecms_web_application.OC01.repository.*;
import com.ecms_web_application.OC01.service.EnrollmentService;
import com.ecms_web_application.OC01.service.NotificationService;
import com.ecms_web_application.OC01.service.StudentService;
import com.ecms_web_application.OC01.service.impl.certificate.CertificateScoreRuleHelper;
import jakarta.persistence.EntityManager;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.context.ApplicationEventPublisher;
import com.ecms_web_application.OC01.event.InvoicePaidEvent;
import com.ecms_web_application.OC01.event.EnrollmentCompletedEvent;
import com.ecms_web_application.OC01.event.EnrollmentCreatedEvent;
import com.ecms_web_application.OC01.event.EnrollmentStatusChangedEvent;
import com.ecms_web_application.OC01.event.SessionAttendanceSavedEvent;
import com.ecms_web_application.OC01.event.TransferInvoiceCreatedEvent;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.Font;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.*;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.course.CourseResource;
import com.ecms_web_application.OC01.entity.course.Progress;
import com.ecms_web_application.OC01.entity.course.Session;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class EnrollmentServiceImpl implements EnrollmentService {
    private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final List<EnrollmentStatus> SEAT_HOLDING_STATUSES = List.of(EnrollmentStatus.PENDING,
            EnrollmentStatus.ACTIVE);
    private static final String ATTENDANCE_AUDIT_ENTITY = "SESSION_ATTENDANCE";
    private static final String GRADE_SHEET_AUDIT_ENTITY = "COURSE_GRADE_SHEET";

    /** Tỉ lệ vắng tối đa (%) để được xét hoàn thành khóa OFFLINE. */
    @Value("${app.attendance.max-absence-percent:20}")
    private double attendanceMaxAbsencePercent = 20;

    private final EnrollmentRepository enrollmentRepository;
    private final AuditLogRepository auditLogRepository;
    private final EnrollmentStatusLogRepository statusLogRepository;
    private final StudentService studentService;
    private final AttendanceRecordRepository attendanceRepository;
    private final InvoiceRepository invoiceRepository;
    private final LeadRepository leadRepository;
    private final CourseRepository courseRepository;
    private final StudentRepository studentRepository;
    private final AccountRepository accountRepository;
    private final SessionRepository sessionRepository;
    private final CourseResourceRepository courseResourceRepository;
    private final ProgressRepository progressRepository;
    private final com.ecms_web_application.OC01.service.ProgressCalculationService progressCalculationService;
    private final EntityManager entityManager;
    private final ApplicationEventPublisher eventPublisher;
    private final RequestRepository requestRepository;
    private final RequestService requestService;
    private final IssuedDocumentRepository issuedDocumentRepository;
    private final CertificateTypeRepository certificateTypeRepository;
    private final NotificationService notificationService;
    private final CourseService courseService;

    @Override
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public EnrollmentResponse createOfflineAfterPayment(Long invoiceId) {
        return createOfflineFromPaidInvoice(invoiceId);
    }

    private EnrollmentResponse createOfflineFromPaidInvoice(Long invoiceId) {
        Invoice invoice = getInvoice(invoiceId);
        validatePaidTuitionInvoice(invoice);
        Course course = lockAndGetCourse(invoice.getCourseId());
        if (course.getCourseType() != CourseType.OFFLINE) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Hóa đơn này không thuộc khóa OFFLINE");
        }
        Enrollment existing = enrollmentRepository.findByInvoiceId(invoiceId).orElse(null);
        if (existing != null) {
            // Enrollment cũ có thể được tạo trước khi tính năng cấp tài khoản ra đời:
            // vẫn đảm bảo học viên có tài khoản để email thanh toán gửi được thông tin đăng
            // nhập.
            ensureAccountForExistingEnrollment(existing, invoice);
            return response(existing);
        }
        Long studentId = ensureOfflineStudentProfile(invoice);
        if (invoice.getStudentId() == null) {
            invoice.setStudentId(studentId);
        }
        invoiceRepository.save(invoice);
        if (enrollmentRepository.existsByCourseIdAndStudentIdAndStatusNot(
                course.getId(), studentId, EnrollmentStatus.TERMINATED)) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Học viên đã có ghi danh trong khóa học này");
        }
        Long actorId = invoice.getConfirmedBy() != null ? invoice.getConfirmedBy() : invoice.getCreatedBy();
        return createEnrollment(invoice, course,
                course.getStatus() == CourseStatus.ONGOING
                        && course.getStartDate() != null && !course.getStartDate().isAfter(LocalDate.now(VIETNAM))
                        ? EnrollmentStatus.ACTIVE
                        : EnrollmentStatus.PENDING,
                actorId, studentId);
    }

    /**
     * Ghi danh OFFLINE bắt buộc phải có hồ sơ học viên.
     * Nếu hóa đơn đã thanh toán nhưng mới chỉ liên kết Lead, hệ thống tự chuyển
     * Lead sang
     * Student (idempotent) rồi gắn studentId vào hóa đơn để hoàn tất ghi danh.
     */
    private Long ensureOfflineStudentProfile(Invoice invoice) {
        if (invoice.getStudentId() != null) {
            StudentResponse student = studentService.ensureAccountForPayment(invoice.getStudentId());
            return student.getId();
        }
        if (invoice.getLeadId() == null) {
            Long leadId = ensureLeadForInvoice(invoice);
            if (leadId == null) {
                throw new ErrorHandler(HttpStatus.CONFLICT,
                        "Hóa đơn OFFLINE phải liên kết với hồ sơ học viên hoặc Lead mới");
            }
        }
        StudentConvertFromLeadRequest request = new StudentConvertFromLeadRequest();
        request.setLeadId(invoice.getLeadId());
        request.setCourseId(invoice.getCourseId());
        request.setNote("Tự động tạo hồ sơ học viên khi ghi danh từ hóa đơn " + invoice.getInvoiceCode());
        Long actorId = invoice.getConfirmedBy() != null ? invoice.getConfirmedBy() : invoice.getCreatedBy();
        StudentResponse student = studentService.convertFromLeadForPayment(request, actorId);
        return student.getId();
    }

    @Override
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public EnrollmentResponse createOnlineFromPaidInvoice(Long invoiceId) {
        Invoice invoice = getInvoice(invoiceId);
        validatePaidTuitionInvoice(invoice);
        Enrollment existing = enrollmentRepository.findByInvoiceId(invoiceId).orElse(null);
        if (existing != null) {
            // Enrollment cũ có thể được tạo trước khi tính năng cấp tài khoản ra đời:
            // vẫn đảm bảo học viên có tài khoản để email thanh toán gửi được thông tin đăng
            // nhập.
            ensureAccountForExistingEnrollment(existing, invoice);
            return response(existing);
        }
        Course course = lockAndGetCourse(invoice.getCourseId());
        if (course.getCourseType() != CourseType.ONLINE) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Hóa đơn này không thuộc khóa ONLINE");
        }
        // Re-check after taking the course lock so concurrent retries cannot create two enrollments.
        existing = enrollmentRepository.findByInvoiceId(invoiceId).orElse(null);
        if (existing != null) {
            ensureAccountForExistingEnrollment(existing, invoice);
            return response(existing);
        }
        Long actorId = invoice.getConfirmedBy() != null ? invoice.getConfirmedBy() : invoice.getCreatedBy();
        Long studentId = ensureOnlineStudentProfile(invoice, actorId);
        EnrollmentResponse enrollment = createEnrollment(
                invoice, course, EnrollmentStatus.ACTIVE, actorId, studentId);
        return enrollment;
    }

    /**
     * Ghi danh ONLINE bắt buộc phải có hồ sơ học viên và tài khoản người học.
     * Khách mua khóa học chưa có tài khoản: Lead được chuyển thành Student và cấp
     * tài khoản
     * ngay tại thời điểm thanh toán (idempotent). Mật khẩu tạm được gửi kèm email
     * hóa đơn.
     */
    private Long ensureOnlineStudentProfile(Invoice invoice, Long actorId) {
        if (invoice.getStudentId() != null) {
            Student student = studentRepository.findById(invoice.getStudentId()).orElse(null);
            if (student != null) {
                studentService.ensureAccountForPayment(student.getId());
                return student.getId();
            }
        }

        Long leadId = invoice.getLeadId();
        if (leadId == null) {
            leadId = ensureLeadForInvoice(invoice);
        }
        if (leadId == null) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Hóa đơn ONLINE phải liên kết với hồ sơ học viên hoặc khách hàng");
        }

        StudentConvertFromLeadRequest request = new StudentConvertFromLeadRequest();
        request.setLeadId(leadId);
        request.setCourseId(invoice.getCourseId());
        request.setNote("Tự động tạo hồ sơ học viên khi thanh toán hóa đơn " + invoice.getInvoiceCode());
        StudentResponse student = studentService.convertFromLeadForPayment(request, actorId);

        invoice.setStudentId(student.getId());
        invoiceRepository.save(invoice);
        return student.getId();
    }

    /**
     * Hóa đơn của tài khoản đã đăng nhập nhưng chưa có hồ sơ học viên: tạo lead
     * tương ứng.
     * Với hóa đơn đã gắn tài khoản, hồ sơ học viên phải đi theo tài khoản đăng
     * nhập; email/người mua
     * trên hóa đơn chỉ là thông tin liên hệ và có thể khác email đăng nhập.
     */
    private Long ensureLeadForInvoice(Invoice invoice) {
        String email = invoice.getPayerEmail();
        String name = invoice.getPayerName();
        String phone = invoice.getPayerPhone();
        if (email == null || email.isBlank()) {
            return null;
        }
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        Lead lead = leadRepository.findFirstByEmailOrderByCreatedAtDesc(normalizedEmail).orElse(null);
        if (lead == null) {
            lead = new Lead();
            lead.setFullName(name != null && !name.isBlank() ? name.trim() : normalizedEmail);
            lead.setEmail(normalizedEmail);
            lead.setPhone(phone != null && !phone.isBlank() ? phone.trim() : "0000000000");
            lead.setCourseId(invoice.getCourseId());
            lead.setStatus("CONSULTED");
            lead.setConsultedAt(LocalDateTime.now());
            lead.setSourceName("Website");
            lead.setChannelType("ONLINE");
            lead.setNote("Tự động tạo khi thanh toán hóa đơn " + invoice.getInvoiceCode());
            lead = leadRepository.save(lead);
        }
        invoice.setLeadId(lead.getId());
        invoiceRepository.save(invoice);
        return lead.getId();
    }

    private Long studentAccountId(Long studentId) {
        if (studentId == null)
            return null;
        return studentRepository.findById(studentId).map(Student::getUserId).orElse(null);
    }

    /**
     * Đảm bảo enrollment đã tồn tại cũng có tài khoản học viên.
     * Chỉ cấp tài khoản mới khi student chưa được liên kết; nếu đã có thì giữ
     * nguyên.
     */
    private void ensureAccountForExistingEnrollment(Enrollment enrollment, Invoice invoice) {
        if (enrollment.getStudentId() == null) {
            return;
        }
        StudentResponse provisioned = studentService.ensureAccountForPayment(enrollment.getStudentId());
        if (invoice.getStudentId() == null) {
            invoice.setStudentId(provisioned.getId());
            invoiceRepository.save(invoice);
        }
    }

    @Override
    @Transactional(readOnly = true)
    public Page<EnrollmentResponse> search(EnrollmentType type, EnrollmentStatus status, CompletionResult completionResult, Long courseId,
            Long studentId, Long accountId, String search, boolean includeCompletionEligibility, Pageable pageable) {
        Long ownerAccountId = null;
        Long ownerStudentId = null;
        Long ownerTeacherId = null;
        if (!SecurityUtils.hasRole("ADMIN") && !SecurityUtils.hasRole("ACADEMIC_ADMIN")) {
            Long currentAccountId = SecurityUtils.requireCurrentAccountId();
            if (SecurityUtils.hasRole("INSTRUCTOR")) {
                // Giảng viên chỉ được xem ghi danh thuộc các khóa mình phụ trách.
                ownerTeacherId = currentAccountId;
            } else if (SecurityUtils.hasRole("STUDENT")) {
                ownerAccountId = currentAccountId;
                ownerStudentId = studentRepository.findByUserId(currentAccountId)
                        .map(Student::getId).orElse(-1L);
            } else {
                throw new ErrorHandler(HttpStatus.FORBIDDEN, "Không có quyền tra cứu danh sách ghi danh");
            }
        }
        Page<Enrollment> page = enrollmentRepository.findAll(buildSearchSpecification(type, status, completionResult, courseId,
                studentId, accountId, ownerAccountId, ownerStudentId, ownerTeacherId, search), pageable);
        if (page.isEmpty()) {
            return page.map(e -> null);
        }

        Set<Long> studentIds = page.stream().map(Enrollment::getStudentId).filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Set<Long> courseIds = page.stream().map(Enrollment::getCourseId).filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Set<Long> invoiceIds = page.stream().map(Enrollment::getInvoiceId).filter(Objects::nonNull)
                .collect(Collectors.toSet());
        List<Long> enrollmentIds = page.stream().map(Enrollment::getId).filter(Objects::nonNull).toList();

        Map<Long, Student> studentMap = studentRepository.findAllById(studentIds).stream()
                .collect(Collectors.toMap(Student::getId, s -> s));
        Set<Long> accountIds = studentMap.values().stream().map(Student::getUserId)
                .filter(Objects::nonNull).collect(Collectors.toSet());
        Map<Long, Course> courseMap = courseRepository.findAllById(courseIds).stream()
                .collect(Collectors.toMap(Course::getId, c -> c));
        Map<Long, Invoice> invoiceMap = invoiceRepository.findAllById(invoiceIds).stream()
                .collect(Collectors.toMap(Invoice::getId, i -> i));
        Map<Long, Account> accountMap = accountRepository.findAllById(accountIds).stream()
                .collect(Collectors.toMap(Account::getId, a -> a));

        Map<Long, List<IssuedDocument>> docsByEnrollmentId = issuedDocumentRepository
                .findByEnrollmentIdInOrderByCreatedAtDesc(enrollmentIds).stream()
                .collect(Collectors.groupingBy(IssuedDocument::getEnrollmentId));

        Map<Long, Map<Long, Long>> absenceCountByCourseAndEnrollment = new HashMap<>();
        for (Long cid : courseIds) {
            Map<Long, Long> byEnrollment = new HashMap<>();
            if (!enrollmentIds.isEmpty()) {
                for (Object[] row : attendanceRepository.countThresholdAbsencesByEnrollmentIds(enrollmentIds, cid)) {
                    if (row != null && row.length >= 2 && row[0] instanceof Number idNum && row[1] instanceof Number cnt) {
                        byEnrollment.put(idNum.longValue(), cnt.longValue());
                    }
                }
            }
            absenceCountByCourseAndEnrollment.put(cid, byEnrollment);
        }

        Map<Long, String> gradeReviewStatusByCourseId = new HashMap<>();
        for (Course c : courseMap.values()) {
            if (c == null) continue;
            boolean needsStatus = includeCompletionEligibility
                    && c.getCourseType() == CourseType.OFFLINE
                    && c.getStatus() == CourseStatus.FINISHED
                    && c.getCertificateTypeId() != null;
            if (needsStatus) {
                gradeReviewStatusByCourseId.put(c.getId(), getGradeReviewStatus(c.getId()).status());
            }
        }

        Map<Long, List<Session>> conductedSessionsByCourseId = new HashMap<>();
        Map<Long, List<AttendanceRecord>> attendanceByEnrollmentId = new HashMap<>();
        if (includeCompletionEligibility) {
            Set<Long> offlineFinishedCourseIds = courseMap.values().stream()
                    .filter(c -> c != null && c.getCourseType() == CourseType.OFFLINE && c.getStatus() == CourseStatus.FINISHED)
                    .map(Course::getId).collect(Collectors.toSet());
            for (Long cid : offlineFinishedCourseIds) {
                conductedSessionsByCourseId.put(cid, sessionRepository.findConductedSessions(cid));
            }
            Set<Long> conductedSessionIds = conductedSessionsByCourseId.values().stream()
                    .flatMap(List::stream).map(Session::getId).filter(Objects::nonNull).collect(Collectors.toSet());
            if (!conductedSessionIds.isEmpty() && !enrollmentIds.isEmpty()) {
                attendanceByEnrollmentId = attendanceRepository
                        .findBySessionIdInOrderByEnrollmentIdAsc(conductedSessionIds).stream()
                        .filter(r -> enrollmentIds.contains(r.getEnrollmentId()))
                        .collect(Collectors.groupingBy(AttendanceRecord::getEnrollmentId));
            }
        }

        final Map<Long, List<AttendanceRecord>> attendanceByEnrollmentIdFinal = attendanceByEnrollmentId;

        return page.map(e -> {
            Student s = e.getStudentId() != null ? studentMap.get(e.getStudentId()) : null;
            Account a = s != null && s.getUserId() != null ? accountMap.get(s.getUserId()) : null;
            Course c = e.getCourseId() != null ? courseMap.get(e.getCourseId()) : null;
            Invoice inv = e.getInvoiceId() != null ? invoiceMap.get(e.getInvoiceId()) : null;

            UserProfile profile = a != null ? a.getUserProfile() : null;
            String studentName = s != null ? s.getFullName()
                    : (profile != null ? profile.getFullName() : (a != null ? a.getEmail() : null));
            String studentCode = s != null ? s.getStudentCode() : null;
            String studentEmail = s != null ? s.getEmail() : (a != null ? a.getEmail() : null);
            String studentPhone = s != null ? s.getPhone() : (profile != null ? profile.getPhone() : null);
            String courseTitle = c != null ? c.getTitle() : null;
            String courseCode = c != null ? c.getCode() : null;
            String invoiceCode = inv != null ? inv.getInvoiceCode() : null;
            long absences = absenceCountByCourseAndEnrollment
                    .getOrDefault(e.getCourseId(), Collections.emptyMap())
                    .getOrDefault(e.getId(), 0L);

            List<IssuedDocument> docs = docsByEnrollmentId.getOrDefault(e.getId(), Collections.emptyList());
            BigDecimal certScore = resolveCertificateScoreFromDocs(docs, c);
            CompletionEligibility eligibility = includeCompletionEligibility
                    ? evaluateCompletionEligibility(e, c, certScore,
                        gradeReviewStatusByCourseId.get(e.getCourseId()),
                        conductedSessionsByCourseId.getOrDefault(e.getCourseId(), Collections.emptyList()),
                        attendanceByEnrollmentIdFinal.getOrDefault(e.getId(), Collections.emptyList()))
                    : new CompletionEligibility(false, null);

            boolean hideScore = shouldHideScoreFromStudent(e, c, docs);
            BigDecimal visibleScore = hideScore ? null : certScore;
            Map<String, Object> visibleScores = hideScore ? Map.of()
                    : resolveCertificateScoresFromDocs(docs, c);

            return EnrollmentResponse.from(e, enrollmentType(c), a != null ? a.getId() : null,
                    absences, studentName, studentCode, studentEmail, studentPhone,
                    courseTitle, courseCode, invoiceCode, eligibility.eligible(), eligibility.reason(),
                    hideScore, visibleScore, visibleScores);
        });
    }

    private EnrollmentType enrollmentType(Course course) {
        return course != null ? EnrollmentType.valueOf(course.getCourseType().name()) : null;
    }

    /** Học viên thấy điểm ngay khi hoàn thành; trước đó chỉ thấy điểm nếu văn bằng đã phát hành. */
    private boolean shouldHideScoreFromStudent(Enrollment enrollment, Course course, List<IssuedDocument> docs) {
        if (!SecurityUtils.hasRole("STUDENT") || course == null) return false;
        if (enrollment.getStatus() == EnrollmentStatus.COMPLETED) return false;
        String expectedKind = course.getCertificateTypeId() != null ? "CERTIFICATE" : "TRANSCRIPT";
        return docs == null || docs.stream().noneMatch(doc -> expectedKind.equalsIgnoreCase(doc.getDocumentKind())
                && "ISSUED".equalsIgnoreCase(doc.getStatus()));
    }

    @Override
    @Transactional(readOnly = true)
    public EnrollmentSummaryResponse getSummary() {
        if (!SecurityUtils.hasRole("ACADEMIC_ADMIN")) requireAdmin();
        Map<EnrollmentStatus, Long> counts = new EnumMap<>(EnrollmentStatus.class);
        for (EnrollmentStatus status : EnrollmentStatus.values())
            counts.put(status, 0L);
        enrollmentRepository.countGroupedByStatus()
                .forEach(row -> counts.put((EnrollmentStatus) row[0], ((Number) row[1]).longValue()));
        long awaitingEnrollment = invoiceRepository.findPaidEnrollmentCandidates(
                null, InvoiceType.TUITION_PAYMENT, InvoiceStatus.PAID,
                InvoiceType.REFUND, InvoiceStatus.PAID, "", null,
                PageRequest.of(0, 1)).getTotalElements();
        return new EnrollmentSummaryResponse(
                counts.get(EnrollmentStatus.PENDING), counts.get(EnrollmentStatus.ACTIVE),
                counts.get(EnrollmentStatus.RESERVED), counts.get(EnrollmentStatus.TERMINATED),
                counts.get(EnrollmentStatus.COMPLETED), awaitingEnrollment);
    }

    @Override
    @Transactional(readOnly = true)
    public EnrollmentResponse getById(Long enrollmentId) {
        Enrollment enrollment = getEnrollment(enrollmentId);
        requireCanView(enrollment);
        return enrich(enrollment);
    }

    @Override
    @Transactional
    public EnrollmentResponse reserve(Long enrollmentId, ReserveEnrollmentRequest request) {
        requireEnrollmentStateManager();
        Enrollment enrollment = getEnrollmentForUpdate(enrollmentId);
        requireOffline(enrollment);
        if (enrollment.getStatus() != EnrollmentStatus.ACTIVE
                && enrollment.getStatus() != EnrollmentStatus.PENDING) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ bảo lưu ghi danh đang PENDING hoặc ACTIVE");
        }
        Course course = lockAndGetCourse(enrollment.getCourseId());
        if (enrollment.getStatus() == EnrollmentStatus.ACTIVE) {
            ensureCourseOngoingForHoldAction(course, "bảo lưu học viên");
        }
        boolean alreadyReserved = statusLogRepository.findByEnrollmentIdOrderByChangedAtDesc(enrollmentId)
                .stream().anyMatch(log -> log.getNewStatus() == EnrollmentStatus.RESERVED);
        if (alreadyReserved) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Mỗi học viên chỉ được bảo lưu một lần cho mỗi khóa");
        }
        LocalDate today = LocalDate.now();
        if (request.getStartDate().isBefore(today)
                || request.getEndDate().isBefore(request.getStartDate())
                || request.getEndDate().isAfter(request.getStartDate().plusMonths(3))) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "Thời gian bảo lưu phải hợp lệ và không vượt quá 03 tháng");
        }
        enrollment.setHoldReason(request.getReason().trim());
        enrollment.setHoldStartDate(request.getStartDate());
        enrollment.setHoldEndDate(request.getEndDate());
        enrollment.setHoldProcessedBy(SecurityUtils.requireCurrentAccountId());
        return changeStatus(enrollment, EnrollmentStatus.RESERVED, request.getReason());
    }

    private void ensureCourseOngoingForHoldAction(Course course, String actionLabel) {
        if (course.getStatus() != CourseStatus.ONGOING) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ " + actionLabel + " khi khóa học đang diễn ra");
        }
    }

    @Override
    @Transactional
    public EnrollmentResponse terminate(Long enrollmentId, TerminateEnrollmentRequest request) {
        requireEnrollmentStateManager();
        Enrollment enrollment = getEnrollmentForUpdate(enrollmentId);
        if (enrollment.getStatus() == EnrollmentStatus.TERMINATED
                || enrollment.getStatus() == EnrollmentStatus.COMPLETED) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Ghi danh đã kết thúc vòng đời");
        }
        String reason = request.getReason().trim();
        boolean transfer = "Chuyển khóa".equals(reason);
        if (enrollment.getStatus() != EnrollmentStatus.PENDING
                && enrollment.getStatus() != EnrollmentStatus.ACTIVE
                && enrollment.getStatus() != EnrollmentStatus.RESERVED) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ có thể chấm dứt ghi danh đang chờ khai giảng, đang học hoặc bảo lưu");
        }
        Course course = lockAndGetCourse(enrollment.getCourseId());
        if (enrollment.getStatus() == EnrollmentStatus.PENDING) {
            if (!transfer) {
                throw new ErrorHandler(HttpStatus.CONFLICT,
                        "Ghi danh PENDING chỉ được chấm dứt khi chuyển sang khóa học khác");
            }
            if (course.getStatus() != CourseStatus.PUBLISHED) {
                throw new ErrorHandler(HttpStatus.CONFLICT,
                        "Chỉ được chuyển khóa từ ghi danh PENDING khi khóa hiện tại còn ở trạng thái Đã xuất bản");
            }
        } else if (enrollment.getStatus() == EnrollmentStatus.ACTIVE) {
            ensureCourseOngoingForHoldAction(course, "chấm dứt ghi danh đang học");
        } else if (course.getStatus() != CourseStatus.ONGOING && course.getStatus() != CourseStatus.FINISHED) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ chấm dứt ghi danh bảo lưu khi khóa học đang diễn ra hoặc đã kết thúc");
        }
        if (transfer) {
            if (enrollment.getStatus() != EnrollmentStatus.RESERVED
                    && enrollment.getStatus() != EnrollmentStatus.PENDING) {
                throw new ErrorHandler(HttpStatus.CONFLICT,
                        "Chỉ học viên PENDING trước khai giảng hoặc RESERVED mới được chuyển khóa");
            }
            if (request.getTargetCourseId() == null) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Vui lòng chọn khóa học nhận chuyển");
            }
            return terminateAndTransfer(enrollment, course, request.getTargetCourseId());
        }
        if (request.getTargetCourseId() != null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Chỉ chọn khóa mới khi lý do chấm dứt ghi danh là Chuyển khóa");
        }
        enrollment.setTerminationReason(reason);
        enrollment.setTerminatedAt(LocalDateTime.now());
        enrollment.setTerminatedBy(SecurityUtils.requireCurrentAccountId());
        return changeStatus(enrollment, EnrollmentStatus.TERMINATED, reason);
    }

    @Override
    @Transactional
    public EnrollmentResponse restoreStatus(Long enrollmentId, RestoreEnrollmentRequest request) {
        requireEnrollmentStateManager();
        Enrollment enrollment = getEnrollmentForUpdate(enrollmentId);
        requireOffline(enrollment);
        Course course = lockAndGetCourse(enrollment.getCourseId());
        ensureCourseOngoingForHoldAction(course, "khôi phục trạng thái ghi danh");

        EnrollmentStatus currentStatus = enrollment.getStatus();
        EnrollmentStatus targetStatus = request.targetStatus();
        if (targetStatus != EnrollmentStatus.ACTIVE && targetStatus != EnrollmentStatus.RESERVED) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Chỉ có thể khôi phục về Đang học hoặc Bảo lưu");
        }
        if (currentStatus == EnrollmentStatus.RESERVED && targetStatus == EnrollmentStatus.ACTIVE) {
            // Bỏ trạng thái bảo lưu do thao tác nhầm; giữ nguyên thông tin thời gian bảo lưu trong lịch sử.
        } else if (currentStatus == EnrollmentStatus.TERMINATED) {
            List<EnrollmentStatusLog> history = statusLogRepository.findByEnrollmentIdOrderByChangedAtDesc(enrollmentId);
            EnrollmentStatusLog lastChange = history.isEmpty() ? null : history.get(0);
            if (lastChange == null || (lastChange.getOldStatus() != EnrollmentStatus.ACTIVE
                    && lastChange.getOldStatus() != EnrollmentStatus.RESERVED)) {
                throw new ErrorHandler(HttpStatus.CONFLICT,
                        "Chỉ khôi phục được ghi danh vừa chuyển từ Đang học hoặc Bảo lưu");
            }
            if (targetStatus == EnrollmentStatus.RESERVED && lastChange.getOldStatus() == EnrollmentStatus.RESERVED) {
                // Bảo toàn kỳ bảo lưu trước khi ghi danh bị chấm dứt.
            } else if (targetStatus == EnrollmentStatus.RESERVED) {
                validateRestoredHold(request);
                enrollment.setHoldReason(request.reason().trim());
                enrollment.setHoldStartDate(request.startDate());
                enrollment.setHoldEndDate(request.endDate());
                enrollment.setHoldProcessedBy(SecurityUtils.requireCurrentAccountId());
            }
        } else {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ khôi phục ghi danh đang Bảo lưu hoặc đã Chấm dứt");
        }

        String reason = request.reason().trim();
        if (currentStatus == EnrollmentStatus.TERMINATED) {
            enrollment.setTerminationReason(null);
            enrollment.setTerminatedAt(null);
            enrollment.setTerminatedBy(null);
        }
        if (targetStatus == EnrollmentStatus.ACTIVE) {
            enrollment.setHoldReason(null);
            enrollment.setHoldStartDate(null);
            enrollment.setHoldEndDate(null);
            enrollment.setHoldProcessedBy(null);
        }
        return changeStatus(enrollment, targetStatus, "Khôi phục nhầm trạng thái: " + reason, false);
    }

    private void validateRestoredHold(RestoreEnrollmentRequest request) {
        LocalDate today = LocalDate.now();
        if (request.startDate() == null || request.endDate() == null
                || request.startDate().isBefore(today)
                || request.endDate().isBefore(request.startDate())
                || request.endDate().isAfter(request.startDate().plusMonths(3))) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "Thời gian bảo lưu phải hợp lệ và không vượt quá 03 tháng");
        }
    }

    private EnrollmentResponse terminateAndTransfer(Enrollment source, Course sourceCourse, Long targetCourseId) {
        requireOffline(source);
        if (source.getStudentId() == null) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Ghi danh chưa liên kết với hồ sơ học viên");
        }
        if (source.getStatus() == EnrollmentStatus.PENDING
                && sourceCourse.getStatus() != CourseStatus.PUBLISHED) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ được chuyển ghi danh PENDING khi khóa hiện tại chưa khai giảng");
        }
        if (source.getStatus() == EnrollmentStatus.RESERVED
                && sourceCourse.getStatus() != CourseStatus.ONGOING
                && sourceCourse.getStatus() != CourseStatus.FINISHED) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ được chuyển ghi danh bảo lưu khi khóa đang diễn ra hoặc đã kết thúc");
        }
        if (source.getStatus() != EnrollmentStatus.PENDING
                && source.getStatus() != EnrollmentStatus.RESERVED) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ ghi danh PENDING hoặc RESERVED mới được chuyển khóa");
        }
        if (targetCourseId.equals(source.getCourseId())) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Khóa nhận chuyển phải khác khóa đang bảo lưu");
        }
        Course target = lockAndGetCourse(targetCourseId);
        if (target.getCourseType() != CourseType.OFFLINE
                || target.getStatus() != CourseStatus.PUBLISHED) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Khóa nhận chuyển phải là khóa OFFLINE ở trạng thái Đã xuất bản");
        }
        if (enrollmentRepository.existsByCourseIdAndStudentIdAndStatusNot(
                target.getId(), source.getStudentId(), EnrollmentStatus.TERMINATED)) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Học viên đã có ghi danh còn hiệu lực trong khóa nhận chuyển");
        }

        Long actorId = SecurityUtils.requireCurrentAccountId();
        LocalDateTime now = LocalDateTime.now();
        Invoice zeroInvoice = new Invoice();
        zeroInvoice.setInvoiceCode(generateTransferInvoiceCode(now));
        zeroInvoice.setType(InvoiceType.TUITION_PAYMENT);
        zeroInvoice.setStudentId(source.getStudentId());
        zeroInvoice.setCourseId(target.getId());
        zeroInvoice.setAmount(BigDecimal.ZERO);
        zeroInvoice.setStatus(InvoiceStatus.PAID);
        zeroInvoice.setPaidAt(now);
        zeroInvoice.setConfirmedBy(actorId);
        zeroInvoice.setCreatedBy(actorId);
        zeroInvoice.setReason("Hóa đơn 0đ do chuyển từ ghi danh #" + source.getId()
                + " sang khóa " + target.getCode() + "; không thu thêm phí");
        zeroInvoice = invoiceRepository.save(zeroInvoice);
        eventPublisher.publishEvent(new TransferInvoiceCreatedEvent(zeroInvoice.getId()));

        createEnrollment(zeroInvoice, target, EnrollmentStatus.PENDING, actorId, source.getStudentId());
        // Gửi email xác nhận thanh toán 0đ + ghi danh sau chuyển khóa qua listener hóa đơn đã thanh toán.
        // Tắt notification mặc định để tránh chuông "đơn mua khóa học" trùng với luồng chuyển khóa.
        eventPublisher.publishEvent(new InvoicePaidEvent(zeroInvoice.getId(), false));

        String terminationReason = "Chuyển khóa sang " + target.getCode()
                + " (hóa đơn 0đ " + zeroInvoice.getInvoiceCode() + ")";
        source.setTerminationReason(terminationReason);
        source.setTerminatedAt(now);
        source.setTerminatedBy(actorId);
        return changeStatus(source, EnrollmentStatus.TERMINATED, terminationReason);
    }

    private String generateTransferInvoiceCode(LocalDateTime now) {
        String timestamp = now.format(java.time.format.DateTimeFormatter.ofPattern("yyyyMMddHHmmss"));
        String code;
        do {
            String suffix = UUID.randomUUID().toString().replace("-", "")
                    .substring(0, 16).toUpperCase(Locale.ROOT);
            code = "INV-" + timestamp + "-" + suffix;
        } while (invoiceRepository.findByInvoiceCode(code).isPresent());
        return code;
    }

    @Override
    @Transactional
    public void terminateForRefund(Long invoiceId, Long actorId, String reason) {
        Enrollment enrollment = enrollmentRepository.findByInvoiceId(invoiceId).orElse(null);
        if (enrollment == null) {
            return;
        }
        // Hoàn tiền toàn phần hoặc một phần đều kết thúc các ghi danh PENDING/ACTIVE/RESERVED.
        // TERMINATED và COMPLETED là trạng thái cuối, giữ nguyên lịch sử.
        if (enrollment.getStatus() != EnrollmentStatus.PENDING
                && enrollment.getStatus() != EnrollmentStatus.ACTIVE
                && enrollment.getStatus() != EnrollmentStatus.RESERVED) {
            return;
        }
        EnrollmentStatus oldStatus = enrollment.getStatus();
        enrollment.setStatus(EnrollmentStatus.TERMINATED);
        enrollment.setTerminationReason(reason);
        enrollment.setTerminatedAt(LocalDateTime.now());
        enrollment.setTerminatedBy(actorId);
        enrollment.setUpdatedAt(LocalDateTime.now());
        enrollment.setUpdatedBy(actorId);
        Enrollment saved = enrollmentRepository.save(enrollment);
        saveStatusLog(saved.getId(), oldStatus, EnrollmentStatus.TERMINATED, reason, actorId);
        eventPublisher.publishEvent(new EnrollmentStatusChangedEvent(
                saved.getId(), oldStatus, EnrollmentStatus.TERMINATED, reason, actorId));
    }

    @Override
    @Transactional
    public EnrollmentResponse complete(Long enrollmentId, CompleteEnrollmentRequest request) {
        return completeEnrollment(enrollmentId, null, request.result());
    }

    @Override
    @Transactional
    public EnrollmentResponse reopenCompletion(Long enrollmentId, ReopenCompletionRequest request) {
        Enrollment enrollment = getEnrollmentForUpdate(enrollmentId);
        requireInstructorCourseManager(enrollment.getCourseId(),
                "Chỉ giảng viên phụ trách mới được hoàn tác xét hoàn thành khóa học này");
        if (enrollment.getStatus() != EnrollmentStatus.COMPLETED) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Chỉ hoàn tác được ghi danh đã hoàn thành");
        }
        enrollment.setCompletedAt(null);
        enrollment.setCompletedBy(null);
        enrollment.setCompletionResult(null);
        return changeStatus(enrollment, EnrollmentStatus.ACTIVE,
                "Hoàn tác xét hoàn thành: " + request.reason().trim());
    }

    @Override
    @Transactional(readOnly = true)
    public byte[] exportCourseRoster(Long courseId) {
        Course course = SecurityUtils.hasRole("ACADEMIC_ADMIN")
                ? courseRepository.findById(courseId).orElseThrow(() ->
                        new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"))
                : requireCourseManager(courseId, "Bạn không có quyền xuất danh sách học viên của khóa này");
        if (course.getCourseType() != CourseType.OFFLINE) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Bảng điểm chỉ áp dụng cho khóa OFFLINE");
        }

        CertificateType certType = null;
        if (course.getCertificateTypeId() != null) {
            certType = certificateTypeRepository.findById(course.getCertificateTypeId())
                    .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND,
                            "Loại chứng chỉ gắn với khóa học không tồn tại"));
        }
        CertificateScoreRuleHelper.ScoreRule rule =
                CertificateScoreRuleHelper.getRule(certType != null ? certType.getCode() : null);

        List<Enrollment> enrollments = enrollmentRepository.findByCourseIdOrderByEnrolledAtAscIdAsc(courseId);
        Set<Long> studentIds = enrollments.stream().map(Enrollment::getStudentId).filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<Long, Student> students = studentRepository.findAllById(studentIds).stream()
                .collect(Collectors.toMap(Student::getId, student -> student));
        Map<Long, List<IssuedDocument>> docsByEnrollment = new HashMap<>();
        for (IssuedDocument doc : issuedDocumentRepository.findByCourseIdOrderByCreatedAtDesc(courseId)) {
            docsByEnrollment.computeIfAbsent(doc.getEnrollmentId(), key -> new ArrayList<>()).add(doc);
        }

        // Cột cần nhập: theo rule nếu có, ngược lại dùng certificateScore.
        // Header dùng camelCase để khớp import-scores.
        Set<String> inputKeys = new LinkedHashSet<>();
        if (rule != null) {
            rule.columns().forEach(col -> inputKeys.add(col.key()));
        } else {
            inputKeys.add("certificateScore");
        }
        String totalKey = rule != null ? rule.totalKey() : "overall";

        Map<Long, IssuedDocument> scoreDocByEnrollment = new HashMap<>();
        Map<Long, Map<String, Object>> scoresByEnrollment = new HashMap<>();
        for (Enrollment enrollment : enrollments) {
            List<IssuedDocument> docs = docsByEnrollment.getOrDefault(enrollment.getId(), Collections.emptyList());
            scoreDocByEnrollment.put(enrollment.getId(), findScoreDocumentFromDocs(docs, course));
            scoresByEnrollment.put(enrollment.getId(), resolveCertificateScoresFromDocs(docs, course));
        }

        // Chỉ sinh thêm cột kết quả/tổng khi đã có dữ liệu (đã nhập điểm hoặc đã xét hoàn thành).
        boolean hasTotal = false;
        boolean hasCefr = false;
        boolean hasResult = false;
        Set<String> extraScoreKeys = new TreeSet<>();
        for (Enrollment enrollment : enrollments) {
            Map<String, Object> scores = scoresByEnrollment.get(enrollment.getId());
            IssuedDocument doc = scoreDocByEnrollment.get(enrollment.getId());

            Object totalValue = rule != null ? scores.get(totalKey) : scores.get("certificateScore");
            if (hasValue(totalValue)
                    || (rule != null && CertificateScoreRuleHelper.calculateTotal(rule, scores) != null)) {
                hasTotal = true;
            }
            if (doc != null && hasValue(doc.getCefrLevel())) hasCefr = true;
            if ((doc != null && hasValue(doc.getOverallResult())) || enrollment.getCompletionResult() != null) {
                hasResult = true;
            }
            for (Map.Entry<String, Object> entry : scores.entrySet()) {
                String key = entry.getKey();
                Object value = entry.getValue();
                if (inputKeys.contains(key) || key.equals(totalKey)
                        || "cefrLevel".equals(key) || "overallResult".equals(key)) continue;
                if (hasValue(value)) extraScoreKeys.add(key);
            }
        }

        List<String> headers = new ArrayList<>(List.of("enrollmentId", "studentCode", "studentName"));
        headers.addAll(inputKeys);
        if (hasTotal) headers.add(totalKey);
        headers.addAll(extraScoreKeys);
        if (hasCefr) headers.add("cefrLevel");
        if (hasResult) headers.add("overallResult");

        try (Workbook workbook = new XSSFWorkbook(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet("BangDiem");
            CellStyle headerStyle = workbook.createCellStyle();
            Font headerFont = workbook.createFont();
            headerFont.setBold(true);
            headerStyle.setFont(headerFont);

            Row header = sheet.createRow(0);
            for (int col = 0; col < headers.size(); col++) {
                Cell cell = header.createCell(col);
                cell.setCellValue(headers.get(col));
                cell.setCellStyle(headerStyle);
            }

            int rowIndex = 1;
            for (Enrollment enrollment : enrollments) {
                Student student = students.get(enrollment.getStudentId());
                IssuedDocument doc = scoreDocByEnrollment.get(enrollment.getId());
                Map<String, Object> savedScores = scoresByEnrollment.get(enrollment.getId());
                Map<String, Object> values = new HashMap<>();

                values.put("enrollmentId", enrollment.getId());
                values.put("studentCode", student != null && student.getStudentCode() != null ? student.getStudentCode() : "");
                values.put("studentName", student != null && student.getFullName() != null ? student.getFullName() : "");
                for (String key : inputKeys) values.put(key, savedScores.get(key));

                if (hasTotal) {
                    Object totalValue;
                    if (rule != null) {
                        Double computed = CertificateScoreRuleHelper.calculateTotal(rule, savedScores);
                        totalValue = computed != null ? computed : savedScores.get(totalKey);
                    } else {
                        totalValue = savedScores.get("certificateScore");
                    }
                    values.put(totalKey, totalValue);
                }
                for (String key : extraScoreKeys) values.put(key, savedScores.get(key));
                if (hasCefr) {
                    values.put("cefrLevel", doc != null && doc.getCefrLevel() != null ? doc.getCefrLevel() : "");
                }
                if (hasResult) {
                    String result = doc != null && doc.getOverallResult() != null
                            ? doc.getOverallResult()
                            : (enrollment.getCompletionResult() != null ? enrollment.getCompletionResult().name() : "");
                    values.put("overallResult", result);
                }

                Row row = sheet.createRow(rowIndex++);
                for (int col = 0; col < headers.size(); col++) {
                    Object value = values.get(headers.get(col));
                    Cell cell = row.createCell(col);
                    if (value instanceof Number number) {
                        cell.setCellValue(number.doubleValue());
                    } else if (value != null) {
                        cell.setCellValue(String.valueOf(value));
                    }
                }
            }

            sheet.createFreezePane(1, 0);
            sheet.setAutoFilter(new org.apache.poi.ss.util.CellRangeAddress(
                    0, Math.max(0, rowIndex - 1), 0, headers.size() - 1));
            for (int col = 0; col < headers.size(); col++) {
                sheet.setColumnWidth(col, (col == 2 ? 32 : 18) * 256);
            }

            Sheet guide = workbook.createSheet("HuongDanNhap");
            Row guideHead = guide.createRow(0);
            guideHead.createCell(0).setCellValue("Cột dữ liệu");
            guideHead.createCell(1).setCellValue("Quy tắc & Thang điểm áp dụng");
            guideHead.getCell(0).setCellStyle(headerStyle);
            guideHead.getCell(1).setCellStyle(headerStyle);

            int guideRow = 1;
            Row rType = guide.createRow(guideRow++);
            rType.createCell(0).setCellValue("Loại chứng chỉ");
            rType.createCell(1).setCellValue(rule != null
                    ? rule.name() + " (" + rule.code() + ")"
                    : "Chứng nhận tự do (Chưa gắn loại chứng chỉ chuẩn)");
            if (rule != null) {
                for (CertificateScoreRuleHelper.ColumnRule colRule : rule.columns()) {
                    Row r = guide.createRow(guideRow++);
                    r.createCell(0).setCellValue(colRule.key());
                    r.createCell(1).setCellValue(String.format(Locale.ROOT,
                            "%s: Từ %.1f đến %.1f (bước %.1f%s)",
                            colRule.label(), colRule.min(), colRule.max(), colRule.step(),
                            colRule.optional() ? ", tùy chọn" : ", bắt buộc"));
                }
                Row rTotal = guide.createRow(guideRow++);
                rTotal.createCell(0).setCellValue(rule.totalKey());
                rTotal.createCell(1).setCellValue(rule.totalLabel() + " sẽ được hệ thống tự động tính khi import.");
            } else {
                Row rDefault = guide.createRow(guideRow++);
                rDefault.createCell(0).setCellValue("certificateScore");
                rDefault.createCell(1).setCellValue("Điểm tổng kết khóa học (số >= 0).");
            }
            Row rCefr = guide.createRow(guideRow++);
            rCefr.createCell(0).setCellValue("cefrLevel");
            rCefr.createCell(1).setCellValue("Tùy chọn: A1, A2, B1, B2, C1, C2.");
            Row rResult = guide.createRow(guideRow);
            rResult.createCell(0).setCellValue("overallResult");
            rResult.createCell(1).setCellValue("Tùy chọn: PASSED, FAILED, DISTINCTION, MERIT.");
            guide.autoSizeColumn(0);
            guide.autoSizeColumn(1);

            workbook.write(output);
            return output.toByteArray();
        } catch (IOException ex) {
            throw new ErrorHandler(HttpStatus.INTERNAL_SERVER_ERROR, "Không thể tạo file Excel danh sách học viên");
        }
    }

    private String nullToEmpty(String value) {
        return value == null ? "" : value;
    }

    private static boolean hasValue(Object value) {
        return value instanceof Number || (value instanceof String s && !s.isBlank());
    }

    private EnrollmentResponse completeEnrollment(Long enrollmentId, Long expectedCourseId, CompletionResult result) {
        Enrollment enrollment = getEnrollmentForUpdate(enrollmentId);
        requireInstructorCourseManager(enrollment.getCourseId(), "Chỉ giảng viên phụ trách mới được xét hoàn thành khóa học này");
        if (expectedCourseId != null && !expectedCourseId.equals(enrollment.getCourseId())) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Ghi danh không thuộc khóa học đã chọn");
        }
        if (enrollment.getStatus() != EnrollmentStatus.ACTIVE) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Chỉ ghi danh ACTIVE mới được xét hoàn thành");
        }
        Course course = courseRepository.findById(enrollment.getCourseId())
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
        if (course.getStatus() != CourseStatus.FINISHED) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Chỉ xét hoàn thành sau khi khóa học kết thúc");
        }
        if (course.getCourseType() == CourseType.OFFLINE) {
            if (course.getCertificateTypeId() != null
                    && !"APPROVED".equals(getGradeReviewStatus(course.getId()).status())) {
                throw new ErrorHandler(HttpStatus.CONFLICT, "Bảng điểm chứng chỉ chưa được duyệt, chưa thể xét hoàn thành");
            }
            if (resolveCertificateScore(enrollment.getId(), course) == null) {
                throw new ErrorHandler(HttpStatus.CONFLICT, "Cần nhập điểm chứng chỉ trước khi xét hoàn thành");
            }
            AttendanceThreshold threshold = evaluateAttendanceThreshold(enrollment, course);
            if (threshold.notMarked() > 0) {
                throw new ErrorHandler(HttpStatus.CONFLICT,
                        "Còn " + threshold.notMarked() + " buổi chưa điểm danh; hãy hoàn tất điểm danh trước khi xét hoàn thành");
            }
            if (result == CompletionResult.PASSED && !threshold.eligible()) {
                throw new ErrorHandler(HttpStatus.CONFLICT, threshold.reason());
            }
        } else {
            validateOnlineCompletion(enrollment, course);
        }
        enrollment.setCompletedAt(LocalDateTime.now());
        enrollment.setCompletedBy(SecurityUtils.requireCurrentAccountId());
        enrollment.setCompletionResult(result);
        EnrollmentResponse completed = changeStatus(enrollment, EnrollmentStatus.COMPLETED,
                result == CompletionResult.PASSED ? "Hoàn thành khóa học (Đạt)" : "Hoàn thành khóa học (Không đạt)");
        eventPublisher.publishEvent(new EnrollmentCompletedEvent(enrollment.getId(), result));
        return completed;
    }

    /**
     * Chỉ đọc: trả danh sách học viên của buổi, ghép bản ghi đã lưu với bản ghi "ảo"
     * cho người chưa điểm danh. Không tạo/sửa bất kỳ bản ghi nào.
     */
    @Override
    @Transactional(readOnly = true)
    public SessionAttendanceResponse getSessionAttendance(Long courseId, Long sessionId) {
        Session session = getSession(courseId, sessionId);
        if (!SecurityUtils.hasRole("ACADEMIC_ADMIN")) requireCanManageSession(session);
        requireOfflineCourse(session);
        return buildSessionAttendance(session);
    }

    @Override
    @Transactional
    public SessionAttendanceResponse saveSessionAttendance(
            Long courseId, Long sessionId, SaveSessionAttendanceRequest request) {
        Session session = getSessionForUpdate(courseId, sessionId);
        requireCanManageSession(session);
        requireOfflineCourse(session);
        AttendanceEditability editability = attendanceEditability(session);
        if (!editability.editable()) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, editability.reason());
        }
        if (request.getRecords() == null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "Danh sách điểm danh không được để trống");
        }

        Set<Long> allowedIds = findAttendanceEnrollmentCandidates(courseId).stream()
                .filter(enrollment -> isEnrollmentApplicableForSession(enrollment, session))
                .map(Enrollment::getId)
                .collect(Collectors.toSet());
        List<AttendanceRecord> existingRecords = attendanceRepository.findBySessionIdOrderByEnrollmentIdAsc(sessionId);

        // Đơn nghỉ đã duyệt được tự thu hồi khi giảng viên đổi điểm danh khỏi EXCUSED.
        List<Request> approvedLeaveRequests = requestRepository
                .findAllByRequestTypeAndTargetEntityTypeAndTargetEntityIdAndStatus(
                        RequestType.LEAVE_FEEDBACK, "SESSION", sessionId, RequestStatus.APPROVED);
        Set<Long> approvedLeaveEnrollmentIds = approvedLeaveRequests.stream()
                .map(leave -> extractPayloadEnrollmentId(leave.getPayload()))
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Set<Long> pendingLeaveEnrollmentIds = requestRepository
                .findAllByRequestTypeAndTargetEntityTypeAndTargetEntityIdAndStatus(
                        RequestType.LEAVE_FEEDBACK, "SESSION", sessionId, RequestStatus.PENDING)
                .stream()
                .map(leave -> extractPayloadEnrollmentId(leave.getPayload()))
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Long actorId = SecurityUtils.requireCurrentAccountId();
        Map<Long, AttendanceRecord> recordsByEnrollment = existingRecords.stream()
                .collect(Collectors.toMap(AttendanceRecord::getEnrollmentId, record -> record));
        LocalDateTime now = LocalDateTime.now();
        Set<Long> submittedIds = new HashSet<>();
        List<AttendanceRecord> toSave = new ArrayList<>();

        for (SaveSessionAttendanceRequest.Record submitted : request.getRecords()) {
            Long enrollmentId = submitted.getEnrollmentId();
            if (enrollmentId == null || !allowedIds.contains(enrollmentId)
                    || !submittedIds.add(enrollmentId) || submitted.getStatus() == null) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                        "Mỗi học viên phải có một trạng thái điểm danh hợp lệ trong khóa này");
            }

            AttendanceStatus status = submitted.getStatus();
            if (status == AttendanceStatus.EXCUSED && !approvedLeaveEnrollmentIds.contains(enrollmentId)) {
                throw new ErrorHandler(HttpStatus.CONFLICT,
                        "Chỉ có thể điểm danh vắng có phép khi đơn xin nghỉ của học viên đã được duyệt.");
            }
            String newNote = submitted.getNote() == null || submitted.getNote().isBlank()
                    ? null
                    : submitted.getNote().trim();

            AttendanceRecord record = recordsByEnrollment.get(enrollmentId);
            boolean isNew = record == null;
            if (isNew) {
                record = newAttendanceRecord(enrollmentId, sessionId, actorId);
            }
            String oldStatus = isNew ? AttendanceStatus.NOT_MARKED.name()
                    : record.getStatus() == null ? null : record.getStatus().name();
            String oldNote = isNew ? null : record.getNote();
            if (AttendanceStatus.EXCUSED.name().equals(oldStatus)
                    && status != AttendanceStatus.EXCUSED) {
                newNote = null;
            }
            boolean changed = !Objects.equals(oldStatus, status.name())
                    || !Objects.equals(oldNote, newNote);
            if (status == AttendanceStatus.ABSENT
                    && !AttendanceStatus.ABSENT.name().equals(oldStatus)
                    && pendingLeaveEnrollmentIds.contains(enrollmentId)) {
                throw new ErrorHandler(HttpStatus.CONFLICT,
                        "Đơn xin nghỉ đang chờ duyệt — hãy duyệt hoặc từ chối đơn để cập nhật trạng thái vắng.");
            }
            boolean shouldPersist = !isNew || status != AttendanceStatus.NOT_MARKED
                    || newNote != null;
            if (!shouldPersist || (!isNew && !changed)) {
                continue;
            }

            record.setStatus(status);
            record.setNote(newNote);
            record.setUpdatedAt(now);
            record.setUpdatedBy(actorId);
            if (status == AttendanceStatus.NOT_MARKED) {
                record.setMarkedAt(null);
                record.setMarkedBy(null);
            } else {
                record.setMarkedAt(now);
                record.setMarkedBy(actorId);
            }
            toSave.add(record);

            if (AttendanceStatus.EXCUSED.name().equals(oldStatus)
                    && status != AttendanceStatus.EXCUSED
                    && approvedLeaveEnrollmentIds.contains(enrollmentId)) {
                approvedLeaveRequests.stream()
                        .filter(leave -> enrollmentId.equals(extractPayloadEnrollmentId(leave.getPayload())))
                        .forEach(leave -> {
                            leave.setStatus(RequestStatus.CANCELLED);
                            leave.setResolvedAt(now);
                            leave.setResolvedBy(actorId);
                            Map<String, Object> responseData = leave.getResponseData() == null
                                    ? new HashMap<>() : new HashMap<>(leave.getResponseData());
                            responseData.put("revokedAt", now.toString());
                            responseData.put("revokedBy", actorId);
                            responseData.put("revokedReason", "Điểm danh được cập nhật thủ công");
                            leave.setResponseData(responseData);
                        });
            }

            if (changed) {
                auditAttendanceChange(sessionId, actorId, enrollmentId, oldStatus, oldNote,
                        status.name(), newNote);
            }
        }
        if (!toSave.isEmpty()) {
            attendanceRepository.saveAll(toSave);
            requestRepository.saveAll(approvedLeaveRequests.stream()
                    .filter(leave -> leave.getStatus() == RequestStatus.CANCELLED)
                    .toList());
            Map<Long, AttendanceStatus> notifiedStatuses = toSave.stream()
                    .filter(record -> record.getStatus() != AttendanceStatus.NOT_MARKED)
                    .collect(Collectors.toMap(AttendanceRecord::getEnrollmentId, AttendanceRecord::getStatus));
            if (!notifiedStatuses.isEmpty()) {
                eventPublisher.publishEvent(new SessionAttendanceSavedEvent(
                        session.getId(), courseId, notifiedStatuses));
            }

            // Demo: điểm danh xong = buổi học kết thúc -> tự chuyển COMPLETED để "Theo học viên"/tiến độ đồng bộ với ma trận.
            // Chỉ cập nhật trạng thái buổi (nhẹ) để không làm chậm commit -> tránh delay thông báo realtime điểm danh.
            boolean hasMarkedAttendance = toSave.stream()
                    .anyMatch(record -> record.getStatus() != null
                            && record.getStatus() != AttendanceStatus.NOT_MARKED);
            if (hasMarkedAttendance
                    && (session.getStatus() == SessionStatus.SCHEDULED
                    || session.getStatus() == SessionStatus.ONGOING)) {
                session.setStatus(SessionStatus.COMPLETED);
                session.setUpdatedAt(LocalDateTime.now());
                sessionRepository.save(session);
            }
        }
        return buildSessionAttendance(session);
    }

    @Override
    @Transactional(readOnly = true)
    public List<AttendanceRecordResponse> getAttendanceHistory(Long enrollmentId) {
        Enrollment enrollment = getEnrollment(enrollmentId);
        requireCanView(enrollment);
        Course course = courseRepository.findById(enrollment.getCourseId()).orElse(null);
        if (course == null || course.getCourseType() != CourseType.OFFLINE) {
            return List.of();
        }
        List<Session> sessions = sessionRepository.findAttendanceSessionsByCourse(course.getId()).stream()
                .filter(session -> session.getEndTime() != null)
                .filter(session -> isEnrollmentApplicableForSession(enrollment, session))
                .toList();
        if (sessions.isEmpty()) {
            return List.of();
        }
        Set<Long> sessionIds = sessions.stream().map(Session::getId).collect(Collectors.toSet());
        Map<Long, AttendanceRecord> bySession = attendanceRepository
                .findByEnrollmentIdAndSessionIdIn(enrollmentId, sessionIds).stream()
                .collect(Collectors.toMap(AttendanceRecord::getSessionId, record -> record));
        List<AttendanceRecord> records = sessions.stream()
                .map(session -> bySession.getOrDefault(session.getId(),
                        virtualAttendanceRecord(enrollmentId, session.getId())))
                .toList();
        return attendanceResponses(records);
    }

    @Override
    @Transactional(readOnly = true)
    public List<EnrollmentStatusLogResponse> getStatusHistory(Long enrollmentId) {
        Enrollment enrollment = getEnrollment(enrollmentId);
        requireCanView(enrollment);
        return statusLogRepository.findByEnrollmentIdOrderByChangedAtDesc(enrollmentId).stream()
                .map(EnrollmentStatusLogResponse::from).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public AttendanceMatrixResponse getCourseAttendanceMatrix(Long courseId) {
        Course course = requireAttendanceCourseAccess(courseId);
        if (course.getCourseType() != CourseType.OFFLINE) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Ma trận điểm danh chỉ áp dụng cho khóa OFFLINE");
        }
        List<Session> sessions = sessionRepository.findAttendanceSessionsByCourse(courseId);
        Set<Long> sessionIds = sessions.stream().map(Session::getId).collect(Collectors.toSet());
        Map<Long, Map<Long, com.ecms_web_application.OC01.entity.request.Request>> leaveByEnrollment =
                findLatestLeaveRequests(sessionIds);
        List<AttendanceRecord> records = sessionIds.isEmpty() ? List.of()
                : attendanceRepository.findBySessionIdInOrderByEnrollmentIdAsc(sessionIds);
        Map<Long, Map<Long, AttendanceRecord>> recordsByEnrollment = new HashMap<>();
        for (AttendanceRecord record : records) {
            recordsByEnrollment.computeIfAbsent(record.getEnrollmentId(), key -> new HashMap<>())
                    .put(record.getSessionId(), record);
        }

        List<Enrollment> enrollments = enrollmentRepository.findByCourseIdOrderByEnrolledAtAscIdAsc(courseId)
                .stream()
                .filter(enrollment -> enrollment.getStatus() == EnrollmentStatus.ACTIVE
                        || enrollment.getStatus() == EnrollmentStatus.COMPLETED)
                .toList();
        Set<Long> studentIds = enrollments.stream().map(Enrollment::getStudentId)
                .filter(Objects::nonNull).collect(Collectors.toSet());
        Map<Long, Student> students = studentRepository.findAllById(studentIds).stream()
                .collect(Collectors.toMap(Student::getId, student -> student));

        boolean gradeSheetPublished = isGradeSheetPublished(course);
        List<AttendanceMatrixResponse.SessionColumn> sessionColumns = sessions.stream()
                .map(session -> {
                    AttendanceEditability editability = attendanceEditability(session, gradeSheetPublished);
                    return new AttendanceMatrixResponse.SessionColumn(
                            session.getId(), session.getSessionNumber(), session.getTitle(),
                            session.getSessionDate(), session.getStartTime(), session.getEndTime(),
                            session.getStatus() != null ? session.getStatus().name() : null,
                            editability.editable(), editability.reason(), editability.deadline());
                }).toList();

        int conductedSessions = (int) sessions.stream()
                .filter(session -> session.getStatus() == SessionStatus.COMPLETED)
                .count();

        List<AttendanceMatrixResponse.StudentRow> studentsRows = new ArrayList<>();
        for (Enrollment enrollment : enrollments) {
            Student student = students.get(enrollment.getStudentId());
            Map<Long, AttendanceMatrixResponse.Cell> cells = new LinkedHashMap<>();
            int present = 0, absent = 0, excused = 0, notMarked = 0, applicable = 0;

            for (Session session : sessions) {
                AttendanceRecord record = recordsByEnrollment
                        .getOrDefault(enrollment.getId(), Map.of())
                        .get(session.getId());
                boolean applicableForSession = isEnrollmentApplicableForSession(enrollment, session);
                com.ecms_web_application.OC01.entity.request.Request leave = leaveByEnrollment
                        .getOrDefault(enrollment.getId(), Map.of())
                        .get(session.getId());
                Long leaveRequestId = leave == null ? null : leave.getId();
                String leaveRequestStatus = leave == null || leave.getStatus() == null
                        ? null : leave.getStatus().name();
                String leaveReason = leave == null ? null : leaveReason(leave);
                if (record != null) {
                    cells.put(session.getId(), new AttendanceMatrixResponse.Cell(
                            record.getId(),
                            record.getStatus() != null ? record.getStatus().name() : AttendanceStatus.NOT_MARKED.name(),
                            record.getNote(), leaveRequestId, leaveRequestStatus, leaveReason));
                } else if (applicableForSession) {
                    cells.put(session.getId(), new AttendanceMatrixResponse.Cell(
                            null, AttendanceStatus.NOT_MARKED.name(), null,
                            leaveRequestId, leaveRequestStatus, leaveReason));
                }

                boolean conducted = session.getStatus() == SessionStatus.COMPLETED;
                if (!conducted || !applicableForSession) {
                    continue;
                }
                applicable++;
                AttendanceStatus status = record == null || record.getStatus() == null
                        ? AttendanceStatus.NOT_MARKED : record.getStatus();
                switch (status) {
                    case PRESENT -> present++;
                    case ABSENT -> absent++;
                    case EXCUSED -> excused++;
                    default -> notMarked++;
                }
            }

            double absencePoints = absent;
            double absencePercent = applicable == 0 ? 0 : absencePoints * 100.0 / applicable;
            studentsRows.add(new AttendanceMatrixResponse.StudentRow(
                    enrollment.getId(), enrollment.getStudentId(),
                    student != null ? student.getStudentCode() : null,
                    student != null ? student.getFullName() : null,
                    student != null ? student.getEmail() : null,
                    enrollment.getStatus(), cells,
                    new AttendanceMatrixResponse.Summary(present, absent, excused, notMarked,
                            round1(absencePoints), round1(absencePercent))));
        }

        return new AttendanceMatrixResponse(course.getId(), course.getCode(), course.getTitle(),
                conductedSessions, sessionColumns, studentsRows,
                new AttendanceMatrixResponse.Rules(resolveMaxAbsencePercent(course)));
    }

    @Override
    @Transactional(readOnly = true)
    public byte[] exportCourseAttendance(Long courseId) {
        AttendanceMatrixResponse matrix = getCourseAttendanceMatrix(courseId);
        try (Workbook workbook = new XSSFWorkbook(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet("Diem danh");
            Row title = sheet.createRow(0);
            title.createCell(0).setCellValue("MA TRẬN ĐIỂM DANH KHÓA HỌC");
            Row courseMeta = sheet.createRow(1);
            courseMeta.createCell(0).setCellValue("Mã khóa:");
            courseMeta.createCell(1).setCellValue(nullToEmpty(matrix.courseCode()));
            courseMeta.createCell(2).setCellValue("Tên khóa:");
            courseMeta.createCell(3).setCellValue(nullToEmpty(matrix.courseTitle()));

            Row rulesRow = sheet.createRow(2);
            rulesRow.createCell(0).setCellValue(String.format(Locale.ROOT,
                    "Vắng tối đa %.1f%% để được xét hoàn thành khóa OFFLINE.",
                    matrix.rules().maxAbsencePercent()));

            CellStyle headerStyle = workbook.createCellStyle();
            Font headerFont = workbook.createFont();
            headerFont.setBold(true);
            headerStyle.setFont(headerFont);
            Row header = sheet.createRow(4);
            String[] fixedHeaders = {"STT", "Mã học viên", "Họ tên", "Email", "Trạng thái"};
            for (int col = 0; col < fixedHeaders.length; col++) {
                Cell cell = header.createCell(col);
                cell.setCellValue(fixedHeaders[col]);
                cell.setCellStyle(headerStyle);
            }
            int columnIndex = fixedHeaders.length;
            for (AttendanceMatrixResponse.SessionColumn session : matrix.sessions()) {
                Cell cell = header.createCell(columnIndex++);
                cell.setCellValue(String.format("Buổi %s (%s)", session.sessionNumber(),
                        session.sessionDate() != null ? session.sessionDate() : ""));
                cell.setCellStyle(headerStyle);
            }
            String[] summaryHeaders = {"Có mặt", "Vắng", "Có phép", "Chưa ĐD", "Tỉ lệ vắng (%)"};
            for (String summaryHeader : summaryHeaders) {
                Cell cell = header.createCell(columnIndex++);
                cell.setCellValue(summaryHeader);
                cell.setCellStyle(headerStyle);
            }

            int rowIndex = 5;
            int studentIndex = 1;
            for (AttendanceMatrixResponse.StudentRow student : matrix.students()) {
                Row row = sheet.createRow(rowIndex++);
                int col = 0;
                row.createCell(col++).setCellValue(studentIndex++);
                row.createCell(col++).setCellValue(nullToEmpty(student.studentCode()));
                row.createCell(col++).setCellValue(nullToEmpty(student.studentName()));
                row.createCell(col++).setCellValue(nullToEmpty(student.email()));
                row.createCell(col++).setCellValue(student.enrollmentStatus() == null
                        ? "" : student.enrollmentStatus().name());
                for (AttendanceMatrixResponse.SessionColumn session : matrix.sessions()) {
                    AttendanceMatrixResponse.Cell cell = student.cells().get(session.sessionId());
                    row.createCell(col++).setCellValue(cell == null ? "" : attendanceShortLabel(cell.status()));
                }
                AttendanceMatrixResponse.Summary summary = student.summary();
                row.createCell(col++).setCellValue(summary.present());
                row.createCell(col++).setCellValue(summary.absent());
                row.createCell(col++).setCellValue(summary.excused());
                row.createCell(col++).setCellValue(summary.notMarked());
                row.createCell(col++).setCellValue(summary.absencePercent());
            }

            sheet.createFreezePane(fixedHeaders.length, 5);
            for (int col = 0; col < fixedHeaders.length; col++) {
                sheet.setColumnWidth(col, (col == 2 ? 32 : 18) * 256);
            }
            for (int i = 0; i < matrix.sessions().size(); i++) {
                sheet.setColumnWidth(fixedHeaders.length + i, 16 * 256);
            }
            for (int i = 0; i < summaryHeaders.length; i++) {
                sheet.setColumnWidth(fixedHeaders.length + matrix.sessions().size() + i, 14 * 256);
            }
            workbook.write(output);
            return output.toByteArray();
        } catch (IOException ex) {
            throw new ErrorHandler(HttpStatus.INTERNAL_SERVER_ERROR, "Không thể tạo file Excel điểm danh");
        }
    }

    @Override
    @Transactional(readOnly = true)
    public List<AttendanceAuditLogResponse> getSessionAttendanceHistory(Long courseId, Long sessionId) {
        Session session = getSession(courseId, sessionId);
        if (!SecurityUtils.hasRole("ACADEMIC_ADMIN")) requireCanManageSession(session);
        requireOfflineCourse(session);
        List<AuditLog> logs = auditLogRepository
                .findByEntityTypeAndEntityIdOrderByCreatedAtDesc(ATTENDANCE_AUDIT_ENTITY, sessionId);
        Set<Long> actorIds = logs.stream().map(AuditLog::getActorId)
                .filter(Objects::nonNull).collect(Collectors.toSet());
        Map<Long, Account> actors = accountRepository.findAllById(actorIds).stream()
                .collect(Collectors.toMap(Account::getId, account -> account));
        return logs.stream()
                .map(log -> AttendanceAuditLogResponse.from(log,
                        fullNameOrEmail(actors.get(log.getActorId()))))
                .toList();
    }

    private AttendanceRecord newAttendanceRecord(Long enrollmentId, Long sessionId, Long createdBy) {
        AttendanceRecord record = new AttendanceRecord();
        record.setEnrollmentId(enrollmentId);
        record.setSessionId(sessionId);
        record.setStatus(AttendanceStatus.NOT_MARKED);
        record.setCreatedBy(createdBy);
        return record;
    }

    private boolean isEnrollmentOnHoldForSession(Enrollment enrollment, Session session) {
        LocalDate sessionDate = session.getSessionDate();
        return sessionDate != null && enrollment.getHoldStartDate() != null
                && enrollment.getHoldEndDate() != null
                && !sessionDate.isBefore(enrollment.getHoldStartDate())
                && !sessionDate.isAfter(enrollment.getHoldEndDate());
    }

    private SessionAttendanceResponse buildSessionAttendance(Session session) {
        Long courseId = session.getCourse().getId();
        List<AttendanceRecord> existing = attendanceRepository
                .findBySessionIdOrderByEnrollmentIdAsc(session.getId());
        Map<Long, AttendanceRecord> existingByEnrollment = existing.stream()
                .collect(Collectors.toMap(AttendanceRecord::getEnrollmentId, record -> record));
        Map<Long, AttendanceRecord> merged = new LinkedHashMap<>();
        findAttendanceEnrollmentCandidates(courseId).stream()
                .filter(enrollment -> isEnrollmentApplicableForSession(enrollment, session))
                .sorted(Comparator.comparing(Enrollment::getId))
                .forEach(enrollment -> merged.put(enrollment.getId(),
                        existingByEnrollment.getOrDefault(enrollment.getId(),
                                virtualAttendanceRecord(enrollment.getId(), session.getId()))));
        List<AttendanceRecord> records = merged.values().stream()
                .sorted(Comparator.comparing(AttendanceRecord::getEnrollmentId))
                .toList();
        AttendanceEditability editability = attendanceEditability(session);
        return new SessionAttendanceResponse(courseId, session.getId(),
                editability.editable(), editability.reason(), editability.deadline(),
                attendanceResponses(records));
    }

    private List<Enrollment> findAttendanceEnrollmentCandidates(Long courseId) {
        return enrollmentRepository.findByCourseIdOrderByEnrolledAtAscIdAsc(courseId).stream()
                .filter(enrollment -> enrollment.getStatus() == EnrollmentStatus.ACTIVE
                        || enrollment.getStatus() == EnrollmentStatus.COMPLETED)
                .toList();
    }

    private AttendanceRecord virtualAttendanceRecord(Long enrollmentId, Long sessionId) {
        AttendanceRecord record = new AttendanceRecord();
        record.setEnrollmentId(enrollmentId);
        record.setSessionId(sessionId);
        record.setStatus(AttendanceStatus.NOT_MARKED);
        return record;
    }

    private void auditAttendanceChange(Long sessionId, Long actorId, Long enrollmentId,
            String oldStatus, String oldNote, String newStatus, String newNote) {
        AuditLog log = new AuditLog();
        log.setActorId(actorId);
        log.setAction("NOT_MARKED".equals(oldStatus) ? "CREATE" : "UPDATE");
        log.setEntityType(ATTENDANCE_AUDIT_ENTITY);
        log.setEntityId(sessionId);
        log.setOldValue(attendanceSnapshot(enrollmentId, oldStatus, oldNote));
        log.setNewValue(attendanceSnapshot(enrollmentId, newStatus, newNote));
        auditLogRepository.save(log);
    }

    private Map<String, Object> attendanceSnapshot(Long enrollmentId, String status, String note) {
        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("enrollmentId", enrollmentId);
        snapshot.put("status", status);
        snapshot.put("note", note);
        return snapshot;
    }

    private AttendanceEditability attendanceEditability(Session session) {
        return attendanceEditability(session, isGradeSheetPublished(session.getCourse()));
    }

    private AttendanceEditability attendanceEditability(Session session, boolean gradeSheetPublished) {
        if (SecurityUtils.hasRole("ADMIN")) {
            return new AttendanceEditability(false, "Quản trị viên chỉ được xem điểm danh", null);
        }
        Long accountId = SecurityUtils.requireCurrentAccountId();
        if (!isAssignedToSession(session, accountId)) {
            return new AttendanceEditability(false, "Bạn không được phân công buổi học này", null);
        }
        if (session.getStatus() != SessionStatus.SCHEDULED
                && session.getStatus() != SessionStatus.ONGOING
                && session.getStatus() != SessionStatus.COMPLETED) {
            return new AttendanceEditability(false,
                    "Chỉ có thể điểm danh session SCHEDULED, ONGOING hoặc COMPLETED", null);
        }
        if (session.getCourse() != null) {
            CourseStatus courseStatus = session.getCourse().getStatus();
            if (courseStatus == CourseStatus.DRAFT
                    || courseStatus == CourseStatus.PENDING_REVIEW
                    || courseStatus == CourseStatus.PLANNED) {
                return new AttendanceEditability(false,
                        "Khóa học chưa được công bố lịch nên chưa thể điểm danh", null);
            }
            if (courseStatus == CourseStatus.CANCELLED) {
                return new AttendanceEditability(false,
                        "Khóa học đã bị hủy nên không thể điểm danh", null);
            }
            if (courseStatus == CourseStatus.ARCHIVED) {
                return new AttendanceEditability(false,
                        "Khóa học đã được lưu trữ nên không thể điểm danh", null);
            }
        }
        if (gradeSheetPublished) {
            return new AttendanceEditability(false,
                    "Bảng điểm đã được duyệt và công bố nên không thể chỉnh điểm danh", null);
        }
        return new AttendanceEditability(true, null, null);
    }

    private boolean isGradeSheetPublished(Course course) {
        // Bảng điểm được duyệt giữa khóa sẽ khóa sửa điểm, nhưng các buổi học
        // vẫn cần cho phép điểm danh cho tới khi khóa kết thúc.
        if (course == null || course.getStatus() != CourseStatus.FINISHED) return false;
        return requestRepository
                .findLatestByTargetAndType("COURSE", course.getId(), RequestType.COURSE_GRADE_APPROVAL)
                .map(r -> r.getStatus() == RequestStatus.APPROVED)
                .orElse(false);
    }

    private boolean isAssignedToSession(Session session, Long accountId) {
        return session.getCourse() != null
                && session.getCourse().getTeacher() != null
                && accountId.equals(session.getCourse().getTeacher().getId())
                || session.getTeacher() != null && accountId.equals(session.getTeacher().getId())
                || session.getSubstituteTeacher() != null && accountId.equals(session.getSubstituteTeacher().getId())
                || session.getAssistant() != null && accountId.equals(session.getAssistant().getId());
    }

    private boolean isEnrollmentApplicableForSession(Enrollment enrollment, Session session) {
        boolean joinedBeforeEnd = enrollment.getEnrolledAt() == null
                || !enrollment.getEnrolledAt().isAfter(session.getEndTime());
        boolean beforeTermination = enrollment.getStatus() != EnrollmentStatus.TERMINATED
                || enrollment.getTerminatedAt() == null
                || session.getStartTime() == null
                || !session.getStartTime().isAfter(enrollment.getTerminatedAt());
        return joinedBeforeEnd && beforeTermination && !isEnrollmentOnHoldForSession(enrollment, session);
    }

    private void requireOfflineCourse(Session session) {
        if (session.getCourse().getCourseType() != CourseType.OFFLINE) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Điểm danh chỉ áp dụng cho khóa OFFLINE");
        }
    }

    private String fullNameOrEmail(Account account) {
        if (account == null) return null;
        return account.getUserProfile() != null && account.getUserProfile().getFullName() != null
                ? account.getUserProfile().getFullName()
                : account.getEmail();
    }

    private static String attendanceShortLabel(String status) {
        if (status == null) return "";
        return switch (status) {
            case "PRESENT" -> "Có";
            case "ABSENT" -> "Vắng";
            case "EXCUSED" -> "Phép";
            default -> "—";
        };
    }

    private static double round1(double value) {
        return Math.round(value * 10.0) / 10.0;
    }

    private record AttendanceEditability(boolean editable, String reason, LocalDateTime deadline) {
    }

    private List<AttendanceRecordResponse> attendanceResponses(List<AttendanceRecord> records) {
        if (records.isEmpty())
            return List.of();
        Set<Long> enrollmentIds = records.stream().map(AttendanceRecord::getEnrollmentId)
                .collect(Collectors.toSet());
        Map<Long, Enrollment> enrollmentMap = enrollmentRepository.findAllById(enrollmentIds).stream()
                .collect(Collectors.toMap(Enrollment::getId, enrollment -> enrollment));
        Set<Long> studentIds = enrollmentMap.values().stream().map(Enrollment::getStudentId)
                .filter(Objects::nonNull).collect(Collectors.toSet());
        Map<Long, Student> studentMap = studentRepository.findAllById(studentIds).stream()
                .collect(Collectors.toMap(Student::getId, student -> student));
        Set<Long> sessionIds = records.stream().map(AttendanceRecord::getSessionId)
                .collect(Collectors.toSet());
        Map<Long, Session> sessionMap = sessionRepository.findAllById(sessionIds).stream()
                .collect(Collectors.toMap(Session::getId, session -> session));
        // Lấy tất cả đơn xin nghỉ phép cho các session liên quan
        // key: (enrollmentId, sessionId) → Request mới nhất
        Map<Long, Map<Long, com.ecms_web_application.OC01.entity.request.Request>> leaveByEnrollment =
                findLatestLeaveRequests(sessionIds);
        return records.stream().map(record -> {
            Enrollment enrollment = enrollmentMap.get(record.getEnrollmentId());
            Student student = enrollment == null ? null : studentMap.get(enrollment.getStudentId());
            com.ecms_web_application.OC01.entity.request.Request leave = leaveByEnrollment
                    .getOrDefault(record.getEnrollmentId(), Map.of())
                    .get(record.getSessionId());
            if (leave == null) {
                return AttendanceRecordResponse.from(record, sessionMap.get(record.getSessionId()), student);
            }
            String leaveReason = leaveReason(leave);
            return AttendanceRecordResponse.from(record, sessionMap.get(record.getSessionId()), student,
                    leave.getId(), leave.getStatus().name(), leaveReason);
        }).toList();
    }

    private String leaveReason(com.ecms_web_application.OC01.entity.request.Request leave) {
        if (leave.getDescription() != null && !leave.getDescription().isBlank()) {
            return leave.getDescription();
        }
        if (leave.getPayload() != null) {
            Object reason = leave.getPayload().get("reason");
            if (reason != null) return reason.toString();
        }
        return null;
    }

    /**
     * Map (enrollmentId → sessionId → đơn nghỉ mới nhất) dùng cho cả ma trận điểm danh
     * lẫn chi tiết buổi học, để người dùng thấy đơn ngay tại ô điểm danh của từng học viên.
     */
    private Map<Long, Map<Long, com.ecms_web_application.OC01.entity.request.Request>>
            findLatestLeaveRequests(Set<Long> sessionIds) {
        Map<Long, Map<Long, com.ecms_web_application.OC01.entity.request.Request>> result = new HashMap<>();
        if (sessionIds == null || sessionIds.isEmpty()) return result;
        List<com.ecms_web_application.OC01.entity.request.Request> leaveRequests =
                requestRepository.findAllByTargetsAndType(
                        "SESSION", sessionIds,
                        com.ecms_web_application.OC01.entity.enums.RequestType.LEAVE_FEEDBACK);
        for (com.ecms_web_application.OC01.entity.request.Request req : leaveRequests) {
            Object enrollmentIdObj = req.getPayload() == null ? null : req.getPayload().get("enrollmentId");
            if (enrollmentIdObj == null || req.getTargetEntityId() == null) continue;
            Long enrollmentId;
            if (enrollmentIdObj instanceof Number num) {
                enrollmentId = num.longValue();
            } else {
                try { enrollmentId = Long.parseLong(enrollmentIdObj.toString()); }
                catch (NumberFormatException ignored) { continue; }
            }
            // Kết quả đã sắp xếp mới nhất trước, putIfAbsent giữ đơn gần nhất.
            result.computeIfAbsent(enrollmentId, key -> new HashMap<>())
                    .putIfAbsent(req.getTargetEntityId(), req);
        }
        result.values().forEach(bySession ->
                bySession.entrySet().removeIf(entry -> entry.getValue().getStatus() == RequestStatus.CANCELLED));
        return result;
    }

    private EnrollmentResponse createEnrollment(Invoice invoice, Course course,
            EnrollmentStatus status, Long actorId, Long studentId) {
        if (enrollmentRepository.existsByInvoiceId(invoice.getId())) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Hóa đơn này đã được ghi danh");
        }
        if (studentId == null) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Ghi danh phải liên kết với hồ sơ học viên");
        }
        ensureCourseCanEnroll(course);
        ensureSeatAvailable(course);
        Enrollment enrollment = new Enrollment();
        enrollment.setStudentId(studentId);
        enrollment.setCourseId(course.getId());
        enrollment.setInvoiceId(invoice.getId());
        // Guest checkouts have no staff actor; fall back to the provisioned student
        // account
        // because enrolled_by is a required FK.
        if (actorId == null) {
            actorId = studentAccountId(studentId);
        }
        if (actorId == null) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Không xác định được người thực hiện ghi danh cho hóa đơn " + invoice.getInvoiceCode());
        }
        enrollment.setEnrolledBy(actorId);
        enrollment.setStatus(status);
        Enrollment saved = enrollmentRepository.save(enrollment);
        courseService.incrementCurrentStudents(course.getId());
        saveStatusLog(saved.getId(), null, status, "Tạo ghi danh từ hóa đơn đã thanh toán", actorId);
        eventPublisher.publishEvent(new EnrollmentCreatedEvent(saved.getId()));
        return response(saved);
    }

    private void validateOnlineCompletion(Enrollment enrollment, Course course) {
        Progress progress = progressRepository.findByEnrollment_IdAndCourse_IdAndProgressTypeAndReferenceId(
                enrollment.getId(), course.getId(), ProgressScope.COURSE, null)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.CONFLICT, "Chưa có tiến độ khóa học"));
        if (progress.getProgressPercentage() == null
                || progress.getProgressPercentage().compareTo(BigDecimal.valueOf(100)) < 0
                || Boolean.TRUE.equals(progress.getHasUncompletedNewContent())) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Cần hoàn thành 100% nội dung khóa học trước");
        }
        List<CourseResource> requiredQuizzes = courseResourceRepository.findByCourse_IdOrderByOrderIndexAsc(course.getId())
                .stream()
                .filter(resource -> resource.getResourceType() == ResourceType.QUIZ)
                .filter(resource -> Boolean.TRUE.equals(resource.getIsRequired())
                        || resource.getQuizCategory() == QuizCategory.MANDATORY)
                .toList();
        for (CourseResource quiz : requiredQuizzes) {
            Number passed = (Number) entityManager.createNativeQuery("""
                    SELECT COUNT(*) FROM quiz_attempt
                    WHERE course_id = :courseId AND resource_id = :resourceId
                      AND enrollment_id = :enrollmentId AND is_passed = TRUE
                    """)
                    .setParameter("courseId", course.getId())
                    .setParameter("resourceId", quiz.getId())
                    .setParameter("enrollmentId", enrollment.getId())
                    .getSingleResult();
            if (passed.longValue() == 0) {
                throw new ErrorHandler(HttpStatus.CONFLICT,
                        "Học viên chưa vượt qua bài kiểm tra bắt buộc: " + quiz.getTitle());
            }
        }
    }

    private CompletionEligibility evaluateCompletionEligibility(Enrollment enrollment, Course course) {
        if (enrollment.getStatus() != EnrollmentStatus.ACTIVE) {
            return new CompletionEligibility(false, "Chỉ ghi danh ACTIVE mới được xét hoàn thành");
        }
        if (course == null) {
            return new CompletionEligibility(false, "Không tìm thấy khóa học");
        }
        if (course.getStatus() != CourseStatus.FINISHED) {
            return new CompletionEligibility(false, "Chỉ xét hoàn thành sau khi khóa học kết thúc");
        }
        if (course.getCourseType() == CourseType.OFFLINE) {
            String gradeReviewStatus = course.getCertificateTypeId() == null
                    ? "APPROVED" : getGradeReviewStatus(course.getId()).status();
            BigDecimal certScore = resolveCertificateScore(enrollment.getId(), course);
            List<Session> conducted = sessionRepository.findConductedSessions(course.getId());
            List<AttendanceRecord> records = conducted.isEmpty() ? Collections.emptyList()
                    : attendanceRepository.findByEnrollmentIdAndSessionIdIn(
                    enrollment.getId(),
                    conducted.stream().map(Session::getId).filter(Objects::nonNull).collect(Collectors.toSet()));
            return evaluateCompletionEligibility(enrollment, course, certScore, gradeReviewStatus, conducted, records);
        }
        if (course.getCourseType() == CourseType.ONLINE) {
            try {
                validateOnlineCompletion(enrollment, course);
            } catch (ErrorHandler ex) {
                return new CompletionEligibility(false, ex.getMessage());
            }
        }
        return new CompletionEligibility(true, null);
    }

    private CompletionEligibility evaluateCompletionEligibility(Enrollment enrollment, Course course,
                                                                BigDecimal certificateScore,
                                                                String gradeReviewStatus,
                                                                List<Session> conductedSessions,
                                                                List<AttendanceRecord> attendanceRecords) {
        if (enrollment.getStatus() != EnrollmentStatus.ACTIVE) {
            return new CompletionEligibility(false, "Chỉ ghi danh ACTIVE mới được xét hoàn thành");
        }
        if (course == null) {
            return new CompletionEligibility(false, "Không tìm thấy khóa học");
        }
        if (course.getStatus() != CourseStatus.FINISHED) {
            return new CompletionEligibility(false, "Chỉ xét hoàn thành sau khi khóa học kết thúc");
        }
        if (course.getCourseType() == CourseType.OFFLINE) {
            if (course.getCertificateTypeId() != null && !"APPROVED".equals(gradeReviewStatus)) {
                return new CompletionEligibility(false, "Bảng điểm chứng chỉ chưa được duyệt");
            }
            if (certificateScore == null) {
                return new CompletionEligibility(false, "Cần nhập điểm chứng chỉ trước");
            }
            AttendanceThreshold threshold = evaluateAttendanceThreshold(enrollment, conductedSessions,
                    resolveMaxAbsencePercent(course), attendanceRecords);
            if (threshold.notMarked() > 0) {
                return new CompletionEligibility(false, "Còn " + threshold.notMarked() + " buổi chưa điểm danh");
            }
            if (!threshold.eligible()) {
                return new CompletionEligibility(false, threshold.reason());
            }
        }
        if (course.getCourseType() == CourseType.ONLINE) {
            try {
                validateOnlineCompletion(enrollment, course);
            } catch (ErrorHandler ex) {
                return new CompletionEligibility(false, ex.getMessage());
            }
        }
        return new CompletionEligibility(true, null);
    }

    /**
     * Quy tắc ngưỡng vắng cho khóa OFFLINE:
     * <ul>
     *   <li>Chỉ tính các buổi đã kết thúc và không bị hủy.</li>
     *   <li>Chỉ tính các buổi học viên thực sự thuộc diện (đã ghi danh trước khi buổi
     *       kết thúc và không bảo lưu tại buổi đó).</li>
     *   <li>ABSENT = 1 buổi vắng, EXCUSED = 0 (vẫn ghi nhận nhưng không tính vào ngưỡng).</li>
     *   <li>Không xét hoàn thành khi còn buổi chưa điểm danh.</li>
     * </ul>
     */
    private AttendanceThreshold evaluateAttendanceThreshold(Enrollment enrollment, Course course) {
        return evaluateAttendanceThreshold(enrollment,
                sessionRepository.findConductedSessions(course.getId()),
                resolveMaxAbsencePercent(course));
    }

    private AttendanceThreshold evaluateAttendanceThreshold(Enrollment enrollment, List<Session> conducted,
                                                            double maxAbsencePercent) {
        if (conducted.isEmpty()) {
            return new AttendanceThreshold(true, null, 0, 0, 0, 0);
        }
        Set<Long> conductedIds = conducted.stream().map(Session::getId).collect(Collectors.toSet());
        List<AttendanceRecord> records = attendanceRepository
                .findByEnrollmentIdAndSessionIdIn(enrollment.getId(), conductedIds);
        return evaluateAttendanceThreshold(enrollment, conducted, maxAbsencePercent, records);
    }

    private AttendanceThreshold evaluateAttendanceThreshold(Enrollment enrollment, List<Session> conducted,
                                                            double maxAbsencePercent,
                                                            List<AttendanceRecord> attendanceRecords) {
        if (conducted == null || conducted.isEmpty()) {
            return new AttendanceThreshold(true, null, 0, 0, 0, 0);
        }
        Map<Long, AttendanceRecord> records = attendanceRecords == null ? Collections.emptyMap()
                : attendanceRecords.stream()
                .collect(Collectors.toMap(AttendanceRecord::getSessionId, record -> record, (first, ignored) -> first));

        int applicable = 0, absent = 0, excused = 0, notMarked = 0;
        for (Session session : conducted) {
            if (!isEnrollmentApplicableForSession(enrollment, session)) {
                continue;
            }
            applicable++;
            AttendanceRecord record = records.get(session.getId());
            AttendanceStatus status = record == null || record.getStatus() == null
                    ? AttendanceStatus.NOT_MARKED : record.getStatus();
            switch (status) {
                case PRESENT -> { }
                case ABSENT -> absent++;
                case EXCUSED -> excused++;
                default -> notMarked++;
            }
        }
        if (notMarked > 0) {
            return new AttendanceThreshold(false,
                    "Còn " + notMarked + " buổi chưa điểm danh; hãy hoàn tất điểm danh trước khi xét hoàn thành",
                    absent, excused, notMarked, applicable);
        }
        double absencePoints = absent;
        double absencePercent = applicable == 0 ? 0 : absencePoints * 100.0 / applicable;
        if (absencePercent > maxAbsencePercent + 0.0001) {
            return new AttendanceThreshold(false, String.format(Locale.ROOT,
                    "Vượt ngưỡng vắng tối đa %.1f%% (hiện tại %.1f%%: %d buổi vắng trên %d buổi)",
                    maxAbsencePercent, absencePercent, absent, applicable),
                    absent, excused, notMarked, applicable);
        }
        return new AttendanceThreshold(true, null, absent, excused, notMarked, applicable);
    }

    /** Số buổi vắng cùng phạm vi với {@link #evaluateAttendanceThreshold}: khớp cột "Vắng" FE hiển thị. */
    private long countThresholdAbsences(Enrollment enrollment) {
        if (enrollment.getCourseId() == null) {
            return 0;
        }
        return attendanceRepository.countThresholdAbsences(
                enrollment.getId(), enrollment.getCourseId());
    }

    private record AttendanceThreshold(boolean eligible, String reason,
            int absent, int excused, int notMarked, int applicable) {
    }

    private record CompletionEligibility(boolean eligible, String reason) {
    }

    private EnrollmentResponse changeStatus(Enrollment enrollment, EnrollmentStatus newStatus, String reason) {
        return changeStatus(enrollment, newStatus, reason, true);
    }

    private EnrollmentResponse changeStatus(Enrollment enrollment, EnrollmentStatus newStatus, String reason,
            boolean publishNotification) {
        EnrollmentStatus oldStatus = enrollment.getStatus();
        if (oldStatus == newStatus) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Ghi danh đã ở trạng thái này");
        }
        enrollment.setStatus(newStatus);
        touch(enrollment);
        Enrollment saved = enrollmentRepository.save(enrollment);
        Long changedBy = SecurityUtils.requireCurrentAccountId();
        saveStatusLog(saved.getId(), oldStatus, newStatus, reason, changedBy);
        if (publishNotification) {
            eventPublisher.publishEvent(new EnrollmentStatusChangedEvent(
                    saved.getId(), oldStatus, newStatus, reason, changedBy));
        }
        return response(saved);
    }

    private void saveStatusLog(Long enrollmentId, EnrollmentStatus oldStatus, EnrollmentStatus newStatus,
            String reason, Long changedBy) {
        EnrollmentStatusLog log = new EnrollmentStatusLog();
        log.setEnrollmentId(enrollmentId);
        log.setOldStatus(oldStatus);
        log.setNewStatus(newStatus);
        log.setReason(reason);
        log.setChangedBy(changedBy);
        statusLogRepository.save(log);
    }

    private Specification<Enrollment> buildSearchSpecification(EnrollmentType type, EnrollmentStatus status, CompletionResult completionResult,
            Long courseId, Long studentId, Long accountId, Long ownerAccountId, Long ownerStudentId,
            Long ownerTeacherId, String search) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (type != null) {
                Subquery<Long> courseTypeMatch = query.subquery(Long.class);
                Root<Course> course = courseTypeMatch.from(Course.class);
                courseTypeMatch.select(course.get("id"))
                        .where(cb.equal(course.get("courseType"), CourseType.valueOf(type.name())));
                predicates.add(root.get("courseId").in(courseTypeMatch));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (completionResult != null) {
                predicates.add(cb.equal(root.get("status"), EnrollmentStatus.COMPLETED));
                predicates.add(cb.equal(root.get("completionResult"), completionResult));
            }
            if (courseId != null) {
                predicates.add(cb.equal(root.get("courseId"), courseId));
            }
            if (studentId != null) {
                predicates.add(cb.equal(root.get("studentId"), studentId));
            }
            if (accountId != null) {
                Subquery<Long> accountStudentMatch = query.subquery(Long.class);
                Root<Student> accountStudent = accountStudentMatch.from(Student.class);
                accountStudentMatch.select(accountStudent.get("id"))
                        .where(cb.equal(accountStudent.get("userId"), accountId));
                predicates.add(root.get("studentId").in(accountStudentMatch));
            }
            if (ownerAccountId != null) {
                predicates.add(cb.equal(root.get("studentId"), ownerStudentId));
            }
            if (ownerTeacherId != null) {
                Subquery<Long> teacherCourseMatch = query.subquery(Long.class);
                Root<Course> teacherCourse = teacherCourseMatch.from(Course.class);
                teacherCourseMatch.select(teacherCourse.get("id"))
                        .where(cb.equal(teacherCourse.get("teacher").get("id"), ownerTeacherId));
                predicates.add(root.get("courseId").in(teacherCourseMatch));
            }
            if (search != null && !search.isBlank()) {
                String pattern = "%" + search.trim().toLowerCase(Locale.ROOT) + "%";
                Subquery<Long> studentMatch = query.subquery(Long.class);
                Root<Student> student = studentMatch.from(Student.class);
                studentMatch.select(student.get("id")).where(cb.and(
                        cb.equal(student.get("id"), root.get("studentId")),
                        cb.or(cb.like(cb.lower(student.get("fullName")), pattern),
                                cb.like(cb.lower(student.get("studentCode")), pattern),
                                cb.like(cb.lower(student.get("email")), pattern),
                                cb.like(cb.lower(student.get("phone")), pattern))));

                Subquery<Long> courseMatch = query.subquery(Long.class);
                Root<Course> course = courseMatch.from(Course.class);
                courseMatch.select(course.get("id")).where(cb.and(
                        cb.equal(course.get("id"), root.get("courseId")),
                        cb.or(cb.like(cb.lower(course.get("title")), pattern),
                                cb.like(cb.lower(course.get("code")), pattern),
                                cb.like(cb.lower(course.get("displayCode")), pattern))));

                Subquery<Long> invoiceMatch = query.subquery(Long.class);
                Root<Invoice> invoice = invoiceMatch.from(Invoice.class);
                invoiceMatch.select(invoice.get("id")).where(cb.and(
                        cb.equal(invoice.get("id"), root.get("invoiceId")),
                        cb.like(cb.lower(invoice.get("invoiceCode")), pattern)));

                predicates.add(cb.or(cb.exists(studentMatch),
                        cb.exists(courseMatch), cb.exists(invoiceMatch)));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }

    private void touch(Enrollment enrollment) {
        enrollment.setUpdatedAt(LocalDateTime.now());
        enrollment.setUpdatedBy(SecurityUtils.requireCurrentAccountId());
    }

    private EnrollmentResponse saveResponse(Enrollment enrollment) {
        return response(enrollmentRepository.save(enrollment));
    }

    private EnrollmentResponse response(Enrollment enrollment) {
        return enrich(enrollment);
    }

    private EnrollmentResponse enrich(Enrollment e) {
        Student s = e.getStudentId() != null ? studentRepository.findById(e.getStudentId()).orElse(null) : null;
        Long accountId = s != null ? s.getUserId() : null;
        Account a = accountId != null ? accountRepository.findById(accountId).orElse(null) : null;
        Course c = e.getCourseId() != null ? courseRepository.findById(e.getCourseId()).orElse(null) : null;
        Invoice inv = e.getInvoiceId() != null ? invoiceRepository.findById(e.getInvoiceId()).orElse(null) : null;

        UserProfile profile = a != null ? a.getUserProfile() : null;
        String studentName = s != null ? s.getFullName()
                : (profile != null ? profile.getFullName() : (a != null ? a.getEmail() : null));
        String studentCode = s != null ? s.getStudentCode() : null;
        String studentEmail = s != null ? s.getEmail() : (a != null ? a.getEmail() : null);
        String studentPhone = s != null ? s.getPhone() : (profile != null ? profile.getPhone() : null);
        String courseTitle = c != null ? c.getTitle() : null;
        String courseCode = c != null ? c.getCode() : null;
        String invoiceCode = inv != null ? inv.getInvoiceCode() : null;
        long absences = countThresholdAbsences(e);

        List<IssuedDocument> docs = issuedDocumentRepository.findByEnrollmentIdOrderByCreatedAtDesc(e.getId());
        boolean hideScore = shouldHideScoreFromStudent(e, c, docs);
        BigDecimal certScore = hideScore ? null : resolveCertificateScore(e.getId(), c);
        Map<String, Object> certScores = hideScore ? Map.of()
                : resolveCertificateScoresFromDocs(docs, c);

        return EnrollmentResponse.from(e, enrollmentType(c), accountId, absences,
                studentName, studentCode, studentEmail, studentPhone, courseTitle, courseCode, invoiceCode,
                false, null, hideScore, certScore, certScores);
    }

    private Invoice getInvoice(Long invoiceId) {
        return invoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Hóa đơn không tồn tại"));
    }

    private Course lockAndGetCourse(Long courseId) {
        entityManager.createNativeQuery("SELECT id FROM course WHERE id = :courseId FOR UPDATE")
                .setParameter("courseId", courseId).getSingleResult();
        return courseRepository.findById(courseId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
    }

    private Course getCourse(Long courseId) {
        return courseRepository.findById(courseId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
    }

    private void ensureSeatAvailable(Course course) {
        // Khóa ONLINE không giới hạn sĩ số; maxStudents chỉ áp dụng cho lớp OFFLINE.
        if (course.getCourseType() == CourseType.ONLINE) {
            return;
        }
        Integer maximum = course.getMaxStudents();
        if (maximum == null || maximum <= 0)
            return;
        long enrolled = enrollmentRepository.countByCourseIdAndStatusIn(course.getId(), SEAT_HOLDING_STATUSES);
        long current = course.getCurrentStudents() == null ? 0 : course.getCurrentStudents();
        if (Math.max(enrolled, current) >= maximum) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Khóa học đã đủ sĩ số");
        }
    }

    private void ensureCourseCanEnroll(Course course) {
        if (course.getStatus() == CourseStatus.CANCELLED || course.getStatus() == CourseStatus.ARCHIVED
                || course.getStatus() == CourseStatus.FINISHED) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Khóa học không còn nhận ghi danh");
        }
    }

    private void validatePaidTuitionInvoice(Invoice invoice) {
        if (invoice.getType() != InvoiceType.TUITION_PAYMENT || invoice.getStatus() != InvoiceStatus.PAID) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Chỉ ghi danh từ hóa đơn học phí đã thanh toán");
        }
    }

    private Enrollment getEnrollment(Long id) {
        return enrollmentRepository.findById(id)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Ghi danh không tồn tại"));
    }

    private Enrollment getEnrollmentForUpdate(Long id) {
        return enrollmentRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Ghi danh không tồn tại"));
    }

    private Session getSession(Long courseId, Long sessionId) {
        Session session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Buổi học không tồn tại"));
        if (!session.getCourse().getId().equals(courseId)) {
            throw new ErrorHandler(HttpStatus.NOT_FOUND, "Buổi học không thuộc khóa học này");
        }
        return session;
    }

    /** Khóa dòng buổi học trước khi đọc/ghi điểm danh để GV + trợ giảng không ghi đè lẫn nhau. */
    private Session getSessionForUpdate(Long courseId, Long sessionId) {
        Session session = sessionRepository.findByIdForUpdate(sessionId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Buổi học không tồn tại"));
        if (!session.getCourse().getId().equals(courseId)) {
            throw new ErrorHandler(HttpStatus.NOT_FOUND, "Buổi học không thuộc khóa học này");
        }
        return session;
    }

    private Long extractPayloadEnrollmentId(Map<String, Object> payload) {
        if (payload == null) return null;
        Object value = payload.get("enrollmentId");
        if (value == null) return null;
        if (value instanceof Number number) return number.longValue();
        try {
            return Long.parseLong(value.toString().trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private void requireOffline(Enrollment enrollment) {
        Course course = enrollment.getCourseId() != null
                ? courseRepository.findById(enrollment.getCourseId()).orElse(null)
                : null;
        if (course == null || course.getCourseType() != CourseType.OFFLINE) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Thao tác này chỉ áp dụng cho khóa OFFLINE");
        }
    }

    private void requireAdmin() {
        if (!SecurityUtils.hasRole("ADMIN")) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, "Thao tác này chỉ dành cho nhân viên học vụ");
        }
    }

    private void requireEnrollmentStateManager() {
        if (!SecurityUtils.hasRole("ADMIN") && !SecurityUtils.hasRole("ACADEMIC_ADMIN")) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN,
                    "Chỉ ADMIN hoặc ACADEMIC_ADMIN được chỉnh sửa trạng thái ghi danh");
        }
    }

    private void requireCanView(Enrollment enrollment) {
        if (SecurityUtils.hasRole("ADMIN") || SecurityUtils.hasRole("ACADEMIC_ADMIN"))
            return;
        Long accountId = SecurityUtils.requireCurrentAccountId();
        boolean ownsAsStudent = enrollment.getStudentId() != null
                && studentRepository.findByUserId(accountId)
                        .map(student -> student.getId().equals(enrollment.getStudentId())).orElse(false);
        if (ownsAsStudent) {
            return;
        }
        if (SecurityUtils.hasRole("INSTRUCTOR") && teacherOwnsCourse(accountId, enrollment.getCourseId())) {
            return;
        }
        throw new ErrorHandler(HttpStatus.FORBIDDEN, "Bạn không có quyền xem ghi danh này");
    }

    private boolean teacherOwnsCourse(Long accountId, Long courseId) {
        if (accountId == null || courseId == null) {
            return false;
        }
        return courseRepository.findById(courseId)
                .map(course -> course.getTeacher() != null
                        && accountId.equals(course.getTeacher().getId()))
                .orElse(false);
    }

    /**
     * ADMIN được thao tác mọi khóa; INSTRUCTOR chỉ được thao tác trên khóa OFFLINE
     * mình phụ trách. Dùng cho các thao tác danh sách học viên/điểm/hoàn thành.
     */
    private Course requireCourseManager(Long courseId, String forbiddenMessage) {
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
        if (SecurityUtils.hasRole("ADMIN")) {
            return course;
        }
        Long accountId = SecurityUtils.requireCurrentAccountId();
        boolean isOwner = course.getTeacher() != null
                && accountId.equals(course.getTeacher().getId());
        if (!SecurityUtils.hasRole("INSTRUCTOR") || !isOwner) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, forbiddenMessage);
        }
        if (course.getCourseType() != CourseType.OFFLINE) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN,
                    "Giảng viên chỉ thao tác danh sách học viên trên khóa OFFLINE");
        }
        return course;
    }

    private Course requireInstructorCourseManager(Long courseId, String forbiddenMessage) {
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
        Long accountId = SecurityUtils.requireCurrentAccountId();
        boolean isOwner = course.getTeacher() != null && accountId.equals(course.getTeacher().getId());
        if (!SecurityUtils.hasRole("INSTRUCTOR") || !isOwner || course.getCourseType() != CourseType.OFFLINE) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, forbiddenMessage);
        }
        return course;
    }

    private Course requireAttendanceCourseAccess(Long courseId) {
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
        if (course.getCourseType() != CourseType.OFFLINE) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Ma trận điểm danh chỉ áp dụng cho khóa OFFLINE");
        }
        if (course.getStatus() == CourseStatus.DRAFT
                || course.getStatus() == CourseStatus.PENDING_REVIEW
                || course.getStatus() == CourseStatus.PLANNED) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Khóa học chưa được công bố lịch nên chưa có dữ liệu điểm danh");
        }
        if (SecurityUtils.hasRole("ADMIN") || SecurityUtils.hasRole("ACADEMIC_ADMIN")) {
            return course;
        }
        Long accountId = SecurityUtils.requireCurrentAccountId();
        if (!SecurityUtils.hasRole("INSTRUCTOR")
                || !sessionRepository.existsAttendanceAssignment(courseId, accountId)) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, "Bạn không được phân công điểm danh khóa học này");
        }
        return course;
    }

    private void requireCanManageSession(Session session) {
        if (SecurityUtils.hasRole("ADMIN"))
            return;
        Long accountId = SecurityUtils.requireCurrentAccountId();
        if (!isAssignedToSession(session, accountId)) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, "Bạn không được phân công buổi học này");
        }
    }

    private double resolveMaxAbsencePercent(Course course) {
        return course != null && course.getMaxAbsencePercent() != null
                ? course.getMaxAbsencePercent()
                : attendanceMaxAbsencePercent;
    }

    private int maxCertificateScore(Course course) {
        if (course != null && course.getCertificateTypeId() != null) {
            CertificateType certType = certificateTypeRepository.findById(course.getCertificateTypeId()).orElse(null);
            if (certType != null) {
                CertificateScoreRuleHelper.ScoreRule rule = CertificateScoreRuleHelper.getRule(certType.getCode());
                if (rule != null) {
                    return (int) Math.round(rule.totalMax());
                }
            }
        }
        return CourseScoreScale.maxCertificateScore(course);
    }

    private BigDecimal resolveCertificateScore(Long enrollmentId, Course course) {
        if (enrollmentId == null) return null;
        List<IssuedDocument> docs = issuedDocumentRepository.findByEnrollmentIdOrderByCreatedAtDesc(enrollmentId);
        return resolveCertificateScoreFromDocs(docs, course);
    }

    private BigDecimal resolveCertificateScoreFromDocs(List<IssuedDocument> docs, Course course) {
        IssuedDocument chosen = findScoreDocumentFromDocs(docs, course);
        if (chosen == null || chosen.getScores() == null) return null;
        Map<String, Object> scores = chosen.getScores();
        for (String key : List.of("certificateScore", "TOTAL", "total", "overall", "OVERALL")) {
            Object raw = scores.get(key);
            if (raw instanceof Number n) return BigDecimal.valueOf(n.doubleValue());
            if (raw instanceof String s && !s.isBlank()) {
                try {
                    return new BigDecimal(s.trim());
                } catch (NumberFormatException ignored) {
                }
            }
        }
        return null;
    }

    private Map<String, Object> resolveCertificateScoresFromDocs(List<IssuedDocument> docs, Course course) {
        IssuedDocument chosen = findScoreDocumentFromDocs(docs, course);
        return chosen == null || chosen.getScores() == null
                ? Map.of() : new LinkedHashMap<>(chosen.getScores());
    }

    private IssuedDocument findScoreDocumentFromDocs(List<IssuedDocument> docs, Course course) {
        if (docs == null || docs.isEmpty()) return null;
        String preferredKind = (course != null && course.getCertificateTypeId() != null) ? "CERTIFICATE" : "TRANSCRIPT";
        return docs.stream()
                .filter(d -> !"REVOKED".equalsIgnoreCase(d.getStatus()) && preferredKind.equalsIgnoreCase(d.getDocumentKind()))
                .findFirst()
                .orElseGet(() -> docs.stream()
                        .filter(d -> !"REVOKED".equalsIgnoreCase(d.getStatus()))
                        .findFirst()
                        .orElse(null));
    }

    /** Bảng điểm chứng chỉ đã duyệt là bản chốt: không cho sửa điểm/nhập lại cho tới khi có yêu cầu mở lại. */
    private void requireGradeSheetEditable(Long courseId, String action) {
        boolean approved = requestRepository
                .findLatestByTargetAndType("COURSE", courseId, RequestType.COURSE_GRADE_APPROVAL)
                .map(r -> r.getStatus() == RequestStatus.APPROVED)
                .orElse(false);
        if (approved) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Bảng điểm chứng chỉ đã được phê duyệt; không thể " + action + ".");
        }
    }

    @Override
    @Transactional(readOnly = true)
    public GradeReviewStatusResponse getGradeReviewStatus(Long courseId) {
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
        if (course.getCourseType() != CourseType.OFFLINE || course.getCertificateTypeId() == null) {
            return GradeReviewStatusResponse.draft();
        }
        Optional<Request> latestOpt = requestRepository.findLatestByTargetAndType(
                "COURSE", courseId, RequestType.COURSE_GRADE_APPROVAL);
        if (latestOpt.isEmpty()) {
            return GradeReviewStatusResponse.draft();
        }
        Request req = latestOpt.get();
        String statusStr;
        switch (req.getStatus()) {
            case PENDING -> statusStr = "PENDING_APPROVAL";
            case APPROVED -> statusStr = "APPROVED";
            case REJECTED -> statusStr = "REJECTED";
            default -> statusStr = "DRAFT";
        }
        return new GradeReviewStatusResponse(
                statusStr,
                req.getId(),
                req.getRequestCode(),
                req.getCreatedAt(),
                req.getRejectReason(),
                req.getResolvedAt(),
                null,
                req.getStatus() == RequestStatus.PENDING
                        && SecurityUtils.requireCurrentAccountId().equals(req.getRequesterId())
        );
    }

    @Override
    @Transactional
    public GradeReviewStatusResponse submitGradeReview(Long courseId) {
        Course course = requireCourseManager(courseId, "Bạn không có quyền gửi duyệt bảng điểm chứng chỉ cho khóa này");
        if (course.getCourseType() != CourseType.OFFLINE) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Chỉ khóa học OFFLINE mới cần gửi duyệt bảng điểm chứng chỉ");
        }
        if (course.getCertificateTypeId() == null) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Khóa học chỉ cấp bảng điểm; điểm sẽ được công bố sau khi xét hoàn thành");
        }
        if (course.getStatus() != CourseStatus.ONGOING && course.getStatus() != CourseStatus.FINISHED) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ gửi duyệt bảng điểm khi khóa học đang diễn ra hoặc đã kết thúc");
        }
        List<Enrollment> enrollments = enrollmentRepository.findByCourseIdOrderByEnrolledAtAscIdAsc(courseId);
        List<Enrollment> activeEnrollments = enrollments.stream()
                .filter(e -> e.getStatus() == EnrollmentStatus.ACTIVE)
                .toList();
        if (activeEnrollments.isEmpty()) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Khóa học chưa có học viên đang học để duyệt bảng điểm chứng chỉ");
        }
        Set<Long> activeEnrollmentIds = activeEnrollments.stream()
                .map(Enrollment::getId).collect(Collectors.toSet());
        Map<Long, List<IssuedDocument>> documentsByEnrollment = issuedDocumentRepository
                .findByEnrollmentIdInOrderByCreatedAtDesc(activeEnrollmentIds).stream()
                .collect(Collectors.groupingBy(IssuedDocument::getEnrollmentId));
        Map<Long, BigDecimal> scoreByEnrollmentId = new HashMap<>();
        Map<Long, Map<String, Object>> scoresByEnrollmentId = new HashMap<>();
        for (Enrollment e : activeEnrollments) {
            List<IssuedDocument> docs = documentsByEnrollment.getOrDefault(e.getId(), List.of());
            BigDecimal score = resolveCertificateScoreFromDocs(docs, course);
            if (score != null) {
                scoreByEnrollmentId.put(e.getId(), score);
                scoresByEnrollmentId.put(e.getId(), resolveCertificateScoresFromDocs(docs, course));
            }
        }
        long activeWithScore = scoreByEnrollmentId.size();
        long missingScore = activeEnrollments.size() - activeWithScore;
        if (missingScore > 0) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Còn " + missingScore + " học viên chưa có điểm chứng chỉ; hãy nhập đủ điểm trước khi gửi duyệt");
        }
        long unmarkedStudents = attendanceRepository
                .countActiveEnrollmentsWithUnmarkedSessions(courseId, EnrollmentStatus.ACTIVE);
        if (unmarkedStudents > 0) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Còn " + unmarkedStudents + " học viên chưa điểm danh đủ buổi; hãy hoàn tất điểm danh trước khi gửi duyệt");
        }

        if (requestRepository.existsByRequestTypeAndTargetEntityTypeAndTargetEntityIdAndStatus(
                RequestType.COURSE_GRADE_APPROVAL, "COURSE", courseId, RequestStatus.PENDING)) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Bảng điểm chứng chỉ đang chờ duyệt, vui lòng không gửi lại");
        }
        requireGradeSheetEditable(courseId, "gửi duyệt lại bảng điểm chứng chỉ");

        long totalActive = activeEnrollments.size();
        List<Session> conductedSessions = sessionRepository.findConductedSessions(courseId);
        Set<Long> studentIds = activeEnrollments.stream()
                .map(Enrollment::getStudentId).filter(Objects::nonNull).collect(Collectors.toSet());
        Map<Long, Student> students = studentRepository.findAllById(studentIds).stream()
                .collect(Collectors.toMap(Student::getId, s -> s));

        int maxCertScore = maxCertificateScore(course);
        double maxAbsence = resolveMaxAbsencePercent(course);

        List<Map<String, Object>> gradeRows = new ArrayList<>();
        int noScoreCount = 0;
        for (Enrollment e : activeEnrollments) {
            Student s = students.get(e.getStudentId());
            AttendanceThreshold threshold = evaluateAttendanceThreshold(e, conductedSessions, maxAbsence);
            BigDecimal score = scoreByEnrollmentId.get(e.getId());
            String note = null;
            if (score == null) {
                note = "Chưa có điểm chứng chỉ";
                noScoreCount++;
            } else if (threshold.notMarked() > 0 || !threshold.eligible()) {
                note = threshold.reason();
            }
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("enrollmentId", e.getId());
            row.put("studentCode", s != null ? s.getStudentCode() : null);
            row.put("studentName", s != null ? s.getFullName() : null);
            row.put("certificateScore", score);
            row.put("scores", scoresByEnrollmentId.getOrDefault(e.getId(), Map.of()));
            row.put("absenceCount", threshold.absent());
            row.put("totalSessions", threshold.applicable());
            row.put("maxAbsencePercent", maxAbsence);
            row.put("attendanceEligible", threshold.eligible());
            row.put("note", note);
            gradeRows.add(row);
        }

        String submittedByName = null;
        if (course.getTeacher() != null) {
            submittedByName = course.getTeacher().getUserProfile() != null
                    ? course.getTeacher().getUserProfile().getFullName()
                    : course.getTeacher().getEmail();
        }

        RequestCreateRequest req = new RequestCreateRequest();
        req.setRequestType(RequestType.COURSE_GRADE_APPROVAL.name());
        req.setTitle("Phê duyệt bảng điểm: " + course.getTitle());
        req.setDescription(String.format("Giảng viên gửi duyệt bảng điểm cho khóa %s (%d/%d học viên đã có điểm)",
                course.getCode(), activeWithScore, totalActive));
        req.setTargetEntityId(courseId);

        Map<String, Object> payload = new java.util.HashMap<>();
        payload.put("courseId", courseId);
        payload.put("courseCode", course.getCode());
        payload.put("courseTitle", course.getTitle());
        payload.put("submittedAt", LocalDateTime.now().toString());
        payload.put("submittedByName", submittedByName);
        payload.put("maxCertificateScore", maxCertScore);
        payload.put("maxAbsencePercent", maxAbsence);
        payload.put("scoredStudents", activeWithScore);
        payload.put("totalActiveStudents", totalActive);
        payload.put("totalStudents", totalActive);
        payload.put("noScoreCount", noScoreCount);
        payload.put("grades", gradeRows);
        req.setPayload(payload);

        requestService.create(req);
        return getGradeReviewStatus(courseId);
    }

    @Override
    @Transactional
    public GradeReviewStatusResponse reopenGradeSheet(Long courseId, ReopenGradeSheetRequest request) {
        requireAdmin();
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
        if (course.getCourseType() != CourseType.OFFLINE) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Chỉ khóa học OFFLINE mới có bảng điểm cần mở khóa");
        }
        Request approval = requestRepository
                .findLatestByTargetAndType("COURSE", courseId, RequestType.COURSE_GRADE_APPROVAL)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.CONFLICT, "Bảng điểm chưa từng được gửi duyệt"));
        if (approval.getStatus() != RequestStatus.APPROVED) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ mở lại được bảng điểm đã duyệt (hiện tại: " + approval.getStatus() + ")");
        }

        Long actorId = SecurityUtils.requireCurrentAccountId();
        String reason = request.reason().trim();
        Long requestId = approval.getId();
        String requestCode = approval.getRequestCode();

        // Chuyển đơn duyệt sang CANCELLED để bỏ hiệu lực khóa bảng điểm/điểm danh.
        // Snapshot bảng điểm đã duyệt vẫn giữ nguyên trong responseData để đối chiếu lịch sử.
        Map<String, Object> data = approval.getResponseData() != null
                ? new HashMap<>(approval.getResponseData())
                : new HashMap<>();
        data.put("reopenedAt", LocalDateTime.now().toString());
        data.put("reopenedBy", actorId);
        data.put("reopenReason", reason);
        approval.setResponseData(data);
        approval.setStatus(RequestStatus.CANCELLED);
        requestRepository.save(approval);

        AuditLog log = new AuditLog();
        log.setActorId(actorId);
        log.setAction("REOPEN_GRADE_SHEET");
        log.setEntityType(GRADE_SHEET_AUDIT_ENTITY);
        log.setEntityId(courseId);
        Map<String, Object> oldValue = new LinkedHashMap<>();
        oldValue.put("gradeSheetStatus", "APPROVED");
        oldValue.put("requestId", requestId);
        oldValue.put("requestCode", requestCode);
        log.setOldValue(oldValue);
        Map<String, Object> newValue = new LinkedHashMap<>();
        newValue.put("gradeSheetStatus", "DRAFT");
        newValue.put("requestId", requestId);
        newValue.put("reason", reason);
        log.setNewValue(newValue);
        auditLogRepository.save(log);

        Long instructorId = course.getTeacher() == null ? null : course.getTeacher().getId();
        if (instructorId != null) {
            notificationService.sendNotification(NotificationRequest.builder()
                    .senderAccountId(actorId)
                    .notificationType("GRADE_SHEET")
                    .title("Bảng điểm đã được mở lại để chỉnh sửa")
                    .content("Bảng điểm khóa học '" + course.getTitle() + "' đã được quản lý học vụ mở lại. "
                            + "Lý do: " + reason + ". Vui lòng kiểm tra, chỉnh sửa và gửi duyệt lại.")
                    .referenceType("COURSE")
                    .referenceId(courseId)
                    .receiverAccountIds(java.util.List.of(instructorId))
                    .priority("HIGH")
                    .extraData(Map.of("url", "/admin/courses/" + courseId, "reason", reason))
                    .build());
        }

        return getGradeReviewStatus(courseId);
    }
}
