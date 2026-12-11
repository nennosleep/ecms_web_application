package com.ecms_web_application.OC01.service.impl.enrollment;

import com.ecms_web_application.OC01.config.SecurityUtils;
import com.ecms_web_application.OC01.dto.request.StudentConvertFromLeadRequest;
import com.ecms_web_application.OC01.dto.request.enrollment.CompleteEnrollmentRequest;
import com.ecms_web_application.OC01.dto.request.enrollment.ReopenCompletionRequest;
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
import com.ecms_web_application.OC01.entity.certificate.IssuedDocument;
import com.ecms_web_application.OC01.service.request.RequestService;
import com.ecms_web_application.OC01.dto.response.enrollment.SessionAttendanceResponse;
import com.ecms_web_application.OC01.entity.*;
import com.ecms_web_application.OC01.entity.enums.*;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import com.ecms_web_application.OC01.generic.CourseScoreScale;
import com.ecms_web_application.OC01.service.impl.certificate.CertificateScoreRuleHelper;
import com.ecms_web_application.OC01.repository.*;
import com.ecms_web_application.OC01.service.EnrollmentService;
import com.ecms_web_application.OC01.service.StudentService;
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
        if (!SecurityUtils.hasRole("ADMIN")) {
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
            long absences = countThresholdAbsences(e);
            CompletionEligibility eligibility = includeCompletionEligibility
                    ? evaluateCompletionEligibility(e, c)
                    : new CompletionEligibility(false, null);

            boolean hideScore = shouldHideScoreFromStudent(e);

            return EnrollmentResponse.from(e, enrollmentType(c), a != null ? a.getId() : null,
                    absences, studentName, studentCode, studentEmail, studentPhone,
                    courseTitle, courseCode, invoiceCode, eligibility.eligible(), eligibility.reason(),
                    hideScore, resolveCertificateScore(e.getId(), c));
        });
    }

    private EnrollmentType enrollmentType(Course course) {
        return course != null ? EnrollmentType.valueOf(course.getCourseType().name()) : null;
    }

    /** Điểm chứng chỉ chỉ được công bố cho học viên sau khi xét hoàn thành ghi danh. */
    private boolean shouldHideScoreFromStudent(Enrollment enrollment) {
        return SecurityUtils.hasRole("STUDENT")
                && enrollment.getStatus() != EnrollmentStatus.COMPLETED;
    }

    @Override
    @Transactional(readOnly = true)
    public EnrollmentSummaryResponse getSummary() {
        requireAdmin();
        Map<EnrollmentStatus, Long> counts = new EnumMap<>(EnrollmentStatus.class);
        for (EnrollmentStatus status : EnrollmentStatus.values())
            counts.put(status, 0L);
        enrollmentRepository.countGroupedByStatus()
                .forEach(row -> counts.put((EnrollmentStatus) row[0], ((Number) row[1]).longValue()));
        long awaitingEnrollment = invoiceRepository.findPaidEnrollmentCandidates(
                null, InvoiceType.TUITION_PAYMENT, InvoiceStatus.PAID, null, null,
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
        if (enrollment.getStatus() != EnrollmentStatus.ACTIVE
                && enrollment.getStatus() != EnrollmentStatus.RESERVED) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ có thể chuyển ghi danh đang học hoặc bảo lưu sang chấm dứt ghi danh");
        }
        String reason = request.getReason().trim();
        if ("Chuyển khóa".equals(reason)) {
            if (enrollment.getStatus() != EnrollmentStatus.RESERVED) {
                throw new ErrorHandler(HttpStatus.CONFLICT, "Chỉ học viên đang bảo lưu mới được chấm dứt ghi danh để chuyển khóa");
            }
            if (request.getTargetCourseId() == null) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Vui lòng chọn khóa học nhận chuyển");
            }
            return terminateAndTransfer(enrollment, request.getTargetCourseId());
        }
        if (request.getTargetCourseId() != null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Chỉ chọn khóa mới khi lý do chấm dứt ghi danh là Chuyển khóa");
        }
        enrollment.setTerminationReason(reason);
        enrollment.setTerminatedAt(LocalDateTime.now());
        enrollment.setTerminatedBy(SecurityUtils.requireCurrentAccountId());
        return changeStatus(enrollment, EnrollmentStatus.TERMINATED, reason);
    }

    private EnrollmentResponse terminateAndTransfer(Enrollment source, Long targetCourseId) {
        requireOffline(source);
        if (source.getStudentId() == null) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Ghi danh bảo lưu chưa liên kết với hồ sơ học viên");
        }
        if (targetCourseId.equals(source.getCourseId())) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Khóa nhận chuyển phải khác khóa đang bảo lưu");
        }
        Course target = lockAndGetCourse(targetCourseId);
        if (target.getCourseType() != CourseType.OFFLINE
                || (target.getStatus() != CourseStatus.PUBLISHED
                && target.getStatus() != CourseStatus.ONGOING)) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Chọn một khóa OFFLINE tương đương đang nhận học viên");
        }
        if (enrollmentRepository.existsByCourseIdAndStudentIdAndStatusNot(
                target.getId(), source.getStudentId(), EnrollmentStatus.TERMINATED)) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Học viên đã có ghi danh còn hiệu lực trong khóa nhận chuyển");
        }

        Long actorId = SecurityUtils.requireCurrentAccountId();
        LocalDateTime now = LocalDateTime.now();
        Invoice zeroInvoice = new Invoice();
        zeroInvoice.setInvoiceCode("INV-" + now.format(java.time.format.DateTimeFormatter.ofPattern("yyyyMMddHHmmss"))
                + "-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT));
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

        EnrollmentStatus targetStatus = target.getStatus() == CourseStatus.ONGOING
                ? EnrollmentStatus.ACTIVE : EnrollmentStatus.PENDING;
        createEnrollment(zeroInvoice, target, targetStatus, actorId, source.getStudentId());

        String terminationReason = "Chuyển khóa sang " + target.getCode()
                + " (hóa đơn 0đ " + zeroInvoice.getInvoiceCode() + ")";
        source.setTerminationReason(terminationReason);
        source.setTerminatedAt(now);
        source.setTerminatedBy(actorId);
        return changeStatus(source, EnrollmentStatus.TERMINATED, terminationReason);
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
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void completeOnlineFromProgress(Long enrollmentId, Long courseId) {
        Enrollment enrollment = getEnrollmentForUpdate(enrollmentId);
        if (!courseId.equals(enrollment.getCourseId()) || enrollment.getStatus() != EnrollmentStatus.ACTIVE) {
            return;
        }
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
        if (course.getCourseType() != CourseType.ONLINE) {
            return;
        }

        Progress progress = progressRepository
                .findByEnrollment_IdAndCourse_IdAndProgressTypeAndReferenceId(
                        enrollmentId, courseId, ProgressScope.COURSE, null)
                .orElse(null);
        if (progress == null || progress.getProgressPercentage() == null
                || progress.getProgressPercentage().compareTo(BigDecimal.valueOf(100)) < 0
                || Boolean.TRUE.equals(progress.getHasUncompletedNewContent())) {
            return;
        }
        LocalDateTime now = LocalDateTime.now();
        enrollment.setStatus(EnrollmentStatus.COMPLETED);
        enrollment.setCompletionResult(CompletionResult.PASSED);
        enrollment.setCompletedAt(now);
        enrollment.setCompletedBy(null); // System completed this enrollment.
        enrollment.setUpdatedAt(now);
        enrollment.setUpdatedBy(null);
        Enrollment saved = enrollmentRepository.save(enrollment);
        String reason = "Tự động hoàn thành ghi danh ONLINE khi tiến độ học tập đạt 100%";
        saveStatusLog(saved.getId(), EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED, reason, null);
        eventPublisher.publishEvent(new EnrollmentStatusChangedEvent(
                saved.getId(), EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED, reason, null));
        eventPublisher.publishEvent(new EnrollmentCompletedEvent(saved.getId(), CompletionResult.PASSED));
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

    private String nullToEmpty(String value) {
        return value == null ? "" : value;
    }

    private BigDecimal resolveCertificateScore(Long enrollmentId, Course course) {
        if (enrollmentId == null) return null;
        String documentKind = course != null && course.getCertificateTypeId() != null ? "CERTIFICATE" : "TRANSCRIPT";
        for (IssuedDocument doc : issuedDocumentRepository
                .findByEnrollmentIdAndDocumentKindOrderByCreatedAtDesc(enrollmentId, documentKind)) {
            if (doc == null || doc.getScores() == null || doc.getScores().isEmpty()) continue;
            Map<String, Object> scores = doc.getScores();
            for (String key : List.of("certificateScore", "TOTAL", "total", "overall", "OVERALL")) {
                Object val = scores.get(key);
                if (val instanceof Number num) return BigDecimal.valueOf(num.doubleValue());
                if (val instanceof String text && !text.isBlank()) {
                    try { return new BigDecimal(text.trim()); } catch (NumberFormatException ignored) { }
                }
            }
        }
        return null;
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
            if (!"APPROVED".equals(getGradeReviewStatus(course.getId()).status())) {
                throw new ErrorHandler(HttpStatus.CONFLICT, "Bảng điểm chứng chỉ chưa được duyệt, chưa thể xét hoàn thành");
            }
            BigDecimal certificateScore = resolveCertificateScore(enrollment.getId(), course);
            if (certificateScore == null) {
                throw new ErrorHandler(HttpStatus.CONFLICT, "Cần nhập điểm chứng chỉ trước khi xét hoàn thành");
            }
            AttendanceThreshold threshold = evaluateAttendanceThreshold(enrollment, course);
            if (threshold.notMarked() > 0) {
                throw new ErrorHandler(HttpStatus.CONFLICT,
                        "Còn " + threshold.notMarked() + " buổi chưa điểm danh; hãy hoàn tất điểm danh trước khi xét hoàn thành");
            }
            if (result == CompletionResult.PASSED) {
                if (!threshold.eligible()) {
                    throw new ErrorHandler(HttpStatus.CONFLICT, threshold.reason());
                }
                BigDecimal passScore = approvedPassScore(course);
                if (certificateScore.compareTo(passScore) < 0) {
                    throw new ErrorHandler(HttpStatus.CONFLICT,
                            "Điểm chứng chỉ " + certificateScore.stripTrailingZeros().toPlainString()
                                    + " thấp hơn điểm chuẩn đạt " + passScore.stripTrailingZeros().toPlainString()
                                    + "; học viên chỉ có thể được xét Không đạt");
                }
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
        requireCanManageSession(session);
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

        List<Enrollment> activeEnrollments = enrollmentRepository.findByCourseIdAndStatus(
                courseId, EnrollmentStatus.ACTIVE);
        Set<Long> allowedIds = activeEnrollments.stream()
                .filter(enrollment -> isEnrollmentApplicableForSession(enrollment, session))
                .map(Enrollment::getId)
                .collect(Collectors.toSet());
        List<AttendanceRecord> existingRecords = attendanceRepository.findBySessionIdOrderByEnrollmentIdAsc(sessionId);
        existingRecords.forEach(record -> allowedIds.add(record.getEnrollmentId()));

        // Đơn nghỉ đã duyệt giữ trạng thái điểm danh — muốn sửa phải thu hồi đơn trước.
        Set<Long> approvedLeaveEnrollmentIds = requestRepository
                .findAllByRequestTypeAndTargetEntityTypeAndTargetEntityIdAndStatus(
                        RequestType.LEAVE_FEEDBACK, "SESSION", sessionId, RequestStatus.APPROVED)
                .stream()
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
            boolean changed = !Objects.equals(oldStatus, status.name())
                    || !Objects.equals(oldNote, newNote);
            if (status == AttendanceStatus.ABSENT
                    && !AttendanceStatus.ABSENT.name().equals(oldStatus)
                    && pendingLeaveEnrollmentIds.contains(enrollmentId)) {
                throw new ErrorHandler(HttpStatus.CONFLICT,
                        "Đơn xin nghỉ đang chờ duyệt — hãy duyệt hoặc từ chối đơn để cập nhật trạng thái vắng.");
            }
            if (changed && !Objects.equals(oldStatus, status.name())
                    && approvedLeaveEnrollmentIds.contains(enrollmentId)) {
                throw new ErrorHandler(HttpStatus.CONFLICT,
                        "Ghi danh #" + enrollmentId + " có đơn nghỉ phép đã duyệt ở buổi này — "
                                + "hãy thu hồi đơn nghỉ trước khi sửa điểm danh.");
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

            if (changed) {
                auditAttendanceChange(sessionId, actorId, enrollmentId, oldStatus, oldNote,
                        status.name(), newNote);
            }
        }
        if (!toSave.isEmpty()) {
            attendanceRepository.saveAll(toSave);
            Map<Long, AttendanceStatus> notifiedStatuses = toSave.stream()
                    .filter(record -> record.getStatus() != AttendanceStatus.NOT_MARKED)
                    .collect(Collectors.toMap(AttendanceRecord::getEnrollmentId, AttendanceRecord::getStatus));
            if (!notifiedStatuses.isEmpty()) {
                eventPublisher.publishEvent(new SessionAttendanceSavedEvent(
                        session.getId(), courseId, notifiedStatuses));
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
        LocalDateTime now = LocalDateTime.now();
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
                .filter(enrollment -> enrollment.getStatus() != EnrollmentStatus.TERMINATED
                        || recordsByEnrollment.containsKey(enrollment.getId()))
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
                .filter(session -> session.getEndTime() != null && !session.getEndTime().isAfter(now))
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

                boolean conducted = session.getEndTime() != null && !session.getEndTime().isAfter(now);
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
                new AttendanceMatrixResponse.Rules(attendanceMaxAbsencePercent));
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
        requireCanManageSession(session);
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
        enrollmentRepository.findByCourseIdAndStatus(courseId, EnrollmentStatus.ACTIVE).stream()
                .filter(enrollment -> isEnrollmentApplicableForSession(enrollment, session))
                .sorted(Comparator.comparing(Enrollment::getId))
                .forEach(enrollment -> merged.put(enrollment.getId(),
                        existingByEnrollment.getOrDefault(enrollment.getId(),
                                virtualAttendanceRecord(enrollment.getId(), session.getId()))));
        // Giữ nguyên lịch sử của học viên không còn ACTIVE tại thời điểm hiện tại.
        existing.forEach(record -> merged.putIfAbsent(record.getEnrollmentId(), record));
        List<AttendanceRecord> records = merged.values().stream()
                .sorted(Comparator.comparing(AttendanceRecord::getEnrollmentId))
                .toList();
        AttendanceEditability editability = attendanceEditability(session);
        return new SessionAttendanceResponse(courseId, session.getId(),
                editability.editable(), editability.reason(), editability.deadline(),
                attendanceResponses(records));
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
        LocalDateTime now = LocalDateTime.now();
        if (SecurityUtils.hasRole("ADMIN")) {
            return new AttendanceEditability(false, "Quản trị viên chỉ được xem điểm danh", null);
        }
        Long accountId = SecurityUtils.requireCurrentAccountId();
        if (!isAssignedToSession(session, accountId)) {
            return new AttendanceEditability(false, "Bạn không được phân công buổi học này", null);
        }
        if (session.getStatus() == SessionStatus.CANCELLED) {
            return new AttendanceEditability(false, "Buổi học đã bị hủy nên không thể điểm danh", null);
        }
        if (session.getStartTime() != null && session.getStartTime().isAfter(now)) {
            return new AttendanceEditability(false, "Buổi học chưa diễn ra nên chưa thể điểm danh", null);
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
                    "Bảng điểm chứng chỉ đã được duyệt nên không thể chỉnh điểm danh", null);
        }
        return new AttendanceEditability(true, null, null);
    }

    private boolean isGradeSheetPublished(Course course) {
        if (course == null) return false;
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
        List<CourseResource> requiredQuizzes = courseResourceRepository.findByCourse_IdAndIsRequiredTrue(course.getId())
                .stream().filter(resource -> resource.getResourceType() == ResourceType.QUIZ).toList();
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
            if (!"APPROVED".equals(getGradeReviewStatus(course.getId()).status())) {
                return new CompletionEligibility(false, "Bảng điểm chứng chỉ chưa được duyệt");
            }
            if (resolveCertificateScore(enrollment.getId(), course) == null) {
                return new CompletionEligibility(false, "Cần nhập điểm chứng chỉ trước");
            }
            AttendanceThreshold threshold = evaluateAttendanceThreshold(enrollment, course);
            if (threshold.notMarked() > 0) {
                return new CompletionEligibility(false, "Còn " + threshold.notMarked() + " buổi chưa điểm danh");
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
                sessionRepository.findConductedSessions(course.getId(), LocalDateTime.now()));
    }

    private AttendanceThreshold evaluateAttendanceThreshold(Enrollment enrollment, List<Session> conducted) {
        if (conducted.isEmpty()) {
            return new AttendanceThreshold(true, null, 0, 0, 0, 0);
        }
        Set<Long> conductedIds = conducted.stream().map(Session::getId).collect(Collectors.toSet());
        Map<Long, AttendanceRecord> records = attendanceRepository
                .findByEnrollmentIdAndSessionIdIn(enrollment.getId(), conductedIds).stream()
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
        if (absencePercent > attendanceMaxAbsencePercent + 0.0001) {
            return new AttendanceThreshold(false, String.format(Locale.ROOT,
                    "Vượt ngưỡng vắng tối đa %.1f%% (hiện tại %.1f%%: %d buổi vắng trên %d buổi)",
                    attendanceMaxAbsencePercent, absencePercent, absent, applicable),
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
                enrollment.getId(), enrollment.getCourseId(), LocalDateTime.now());
    }

    private record AttendanceThreshold(boolean eligible, String reason,
            int absent, int excused, int notMarked, int applicable) {
    }

    private record CompletionEligibility(boolean eligible, String reason) {
    }

    private EnrollmentResponse changeStatus(Enrollment enrollment, EnrollmentStatus newStatus, String reason) {
        EnrollmentStatus oldStatus = enrollment.getStatus();
        if (oldStatus == EnrollmentStatus.RESERVED && newStatus != EnrollmentStatus.TERMINATED) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Ghi danh đã bảo lưu không thể thay đổi trạng thái");
        }
        if (oldStatus == newStatus) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Ghi danh đã ở trạng thái này");
        }
        enrollment.setStatus(newStatus);
        touch(enrollment);
        Enrollment saved = enrollmentRepository.save(enrollment);
        Long changedBy = SecurityUtils.requireCurrentAccountId();
        saveStatusLog(saved.getId(), oldStatus, newStatus, reason, changedBy);
        eventPublisher.publishEvent(new EnrollmentStatusChangedEvent(
                saved.getId(), oldStatus, newStatus, reason, changedBy));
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

        return EnrollmentResponse.from(e, enrollmentType(c), accountId, absences,
                studentName, studentCode, studentEmail, studentPhone, courseTitle, courseCode, invoiceCode,
                false, null, shouldHideScoreFromStudent(e), resolveCertificateScore(e.getId(), c));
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
        if (course.getStatus() != CourseStatus.PUBLISHED && course.getStatus() != CourseStatus.ONGOING) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ khóa PUBLISHED hoặc ONGOING mới được ghi danh (trạng thái hiện tại: "
                            + course.getStatus() + ")");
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
        if (SecurityUtils.hasRole("ADMIN"))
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
        if (SecurityUtils.hasRole("ADMIN")) {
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

    /**
     * Điểm chuẩn đạt đã chốt trong bảng điểm chứng chỉ được duyệt.
     * Snapshot cũ thiếu passScore thì dùng nửa thang điểm chứng chỉ tương ứng.
     */
    private BigDecimal approvedPassScore(Course course) {
        BigDecimal snapshot = requestRepository
                .findLatestByTargetAndType("COURSE", course.getId(), RequestType.COURSE_GRADE_APPROVAL)
                .filter(r -> r.getStatus() == RequestStatus.APPROVED)
                .map(this::passScoreOf)
                .orElse(null);
        return snapshot != null ? snapshot : BigDecimal.valueOf(maxCertificateScore(course) / 2.0);
    }

    private int maxCertificateScore(Course course) {
        if (course.getCertificateTypeId() != null) {
            var certificateType = certificateTypeRepository.findById(course.getCertificateTypeId()).orElse(null);
            var rule = CertificateScoreRuleHelper.getRule(certificateType != null ? certificateType.getCode() : null);
            if (rule != null) return (int) Math.round(rule.totalMax());
        }
        return CourseScoreScale.maxCertificateScore(course);
    }

    private BigDecimal passScoreOf(Request request) {
        BigDecimal fromSnapshot = readPassScore(request.getResponseData());
        return fromSnapshot != null ? fromSnapshot : readPassScore(request.getPayload());
    }

    private BigDecimal readPassScore(Map<String, Object> source) {
        if (source == null) return null;
        Object raw = source.get("passScore");
        if (raw instanceof Number number) return BigDecimal.valueOf(number.doubleValue());
        if (raw instanceof String text && !text.isBlank()) {
            try {
                return new BigDecimal(text.trim());
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    /** Bảng điểm chứng chỉ đã duyệt là bản chốt: chỉ ADMIN mở lại mới được sửa điểm. */
    private void requireGradeSheetEditable(Long courseId, String action) {
        boolean approved = requestRepository
                .findLatestByTargetAndType("COURSE", courseId, RequestType.COURSE_GRADE_APPROVAL)
                .map(r -> r.getStatus() == RequestStatus.APPROVED)
                .orElse(false);
        if (approved) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Bảng điểm chứng chỉ đã được Quản trị viên phê duyệt; không thể " + action + ".");
        }
    }

    @Override
    @Transactional(readOnly = true)
    public GradeReviewStatusResponse getGradeReviewStatus(Long courseId) {
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
        if (course.getCourseType() != CourseType.OFFLINE) {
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
                passScoreOf(req),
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
        if (course.getStatus() != CourseStatus.FINISHED) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Chỉ gửi duyệt bảng điểm chứng chỉ sau khi khóa học kết thúc");
        }
        List<Enrollment> enrollments = enrollmentRepository.findByCourseIdOrderByEnrolledAtAscIdAsc(courseId);
        List<Enrollment> activeEnrollments = enrollments.stream()
                .filter(e -> e.getStatus() == EnrollmentStatus.ACTIVE)
                .toList();
        if (activeEnrollments.isEmpty()) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Khóa học chưa có học viên đang học để duyệt bảng điểm chứng chỉ");
        }
        long unmarkedStudents = attendanceRepository
                .countActiveEnrollmentsWithUnmarkedSessions(courseId, EnrollmentStatus.ACTIVE, LocalDateTime.now());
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
        List<Session> conductedSessions = sessionRepository.findConductedSessions(courseId, LocalDateTime.now());
        Set<Long> studentIds = activeEnrollments.stream()
                .map(Enrollment::getStudentId).filter(Objects::nonNull).collect(Collectors.toSet());
        Map<Long, Student> students = studentRepository.findAllById(studentIds).stream()
                .collect(Collectors.toMap(Student::getId, s -> s));

        int maxCertificateScore = maxCertificateScore(course);
        // Điểm chuẩn mặc định = 50% thang điểm chứng chỉ; nếu bảng điểm đã duyệt thì đây là snapshot.
        BigDecimal passScore = BigDecimal.valueOf(maxCertificateScore / 2.0);

        Map<Long, BigDecimal> certificateScores = new HashMap<>();
        for (Enrollment e : activeEnrollments) {
            certificateScores.put(e.getId(), resolveCertificateScore(e.getId(), course));
        }
        long activeWithScore = certificateScores.values().stream().filter(Objects::nonNull).count();
        long missingScore = activeEnrollments.size() - activeWithScore;
        if (missingScore > 0) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Còn " + missingScore + " học viên chưa có điểm chứng chỉ; hãy nhập đủ điểm trước khi gửi duyệt");
        }

        List<Map<String, Object>> gradeRows = new ArrayList<>();
        int passedCount = 0;
        int noScoreCount = 0;
        for (Enrollment e : activeEnrollments) {
            Student s = students.get(e.getStudentId());
            AttendanceThreshold threshold = evaluateAttendanceThreshold(e, conductedSessions);
            BigDecimal score = certificateScores.get(e.getId());
            boolean passed = false;
            String note = null;
            if (score == null) {
                note = "Chưa có điểm chứng chỉ";
                noScoreCount++;
            } else if (threshold.notMarked() > 0) {
                note = threshold.reason();
            } else if (score.compareTo(passScore) < 0) {
                note = "Điểm " + score.stripTrailingZeros().toPlainString()
                        + " < " + passScore.stripTrailingZeros().toPlainString();
            } else if (!threshold.eligible()) {
                note = threshold.reason();
            } else {
                passed = true;
                passedCount++;
            }
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("enrollmentId", e.getId());
            row.put("studentCode", s != null ? s.getStudentCode() : null);
            row.put("studentName", s != null ? s.getFullName() : null);
            row.put("certificateScore", score);
            row.put("absenceCount", threshold.absent());
            row.put("totalSessions", threshold.applicable());
            row.put("maxAbsencePercent", attendanceMaxAbsencePercent);
            row.put("passed", passed);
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
        req.setTitle("Phê duyệt bảng điểm chứng chỉ: " + course.getTitle());
        req.setDescription(String.format("Giảng viên gửi duyệt bảng điểm chứng chỉ cho khóa %s (%d/%d học viên đã có điểm)",
                course.getCode(), activeWithScore, totalActive));
        req.setTargetEntityId(courseId);

        Map<String, Object> payload = new java.util.HashMap<>();
        payload.put("courseId", courseId);
        payload.put("courseCode", course.getCode());
        payload.put("courseTitle", course.getTitle());
        payload.put("submittedAt", LocalDateTime.now().toString());
        payload.put("submittedByName", submittedByName);
        payload.put("passScore", passScore);
        payload.put("maxCertificateScore", maxCertificateScore);
        payload.put("maxAbsencePercent", attendanceMaxAbsencePercent);
        payload.put("scoredStudents", activeWithScore);
        payload.put("totalActiveStudents", totalActive);
        payload.put("totalStudents", totalActive);
        payload.put("passedCount", passedCount);
        payload.put("failedCount", activeEnrollments.size() - passedCount - noScoreCount);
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
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Chỉ khóa học OFFLINE mới có bảng điểm chứng chỉ cần mở khóa");
        }
        Request approval = requestRepository
                .findLatestByTargetAndType("COURSE", courseId, RequestType.COURSE_GRADE_APPROVAL)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.CONFLICT, "Bảng điểm chứng chỉ chưa từng được gửi duyệt"));
        if (approval.getStatus() != RequestStatus.APPROVED) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ mở lại được bảng điểm chứng chỉ đã duyệt (hiện tại: " + approval.getStatus() + ")");
        }

        Long actorId = SecurityUtils.requireCurrentAccountId();
        String reason = request.reason().trim();
        Long requestId = approval.getId();
        String requestCode = approval.getRequestCode();

        // Chuyển đơn duyệt sang CANCELLED để bỏ hiệu lực khóa điểm chứng chỉ/điểm danh.
        // Snapshot điểm chứng chỉ đã duyệt vẫn giữ nguyên để đối chiếu lịch sử.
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

        return getGradeReviewStatus(courseId);
    }
}
