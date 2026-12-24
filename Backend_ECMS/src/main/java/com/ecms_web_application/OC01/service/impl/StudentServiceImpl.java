package com.ecms_web_application.OC01.service.impl;

import com.ecms_web_application.OC01.config.SecurityUtils;
import com.ecms_web_application.OC01.dto.request.GuardianRequest;
import com.ecms_web_application.OC01.dto.request.StudentAccountLockRequest;
import com.ecms_web_application.OC01.dto.request.StudentConvertFromLeadRequest;
import com.ecms_web_application.OC01.dto.request.StudentCreateRequest;
import com.ecms_web_application.OC01.dto.request.StudentStatusChangeRequest;
import com.ecms_web_application.OC01.dto.request.StudentUpdateRequest;
import com.ecms_web_application.OC01.dto.response.AcademicHistoryResponse;
import com.ecms_web_application.OC01.dto.response.GuardianResponse;
import com.ecms_web_application.OC01.dto.response.StudentDetailResponse;
import com.ecms_web_application.OC01.dto.response.StudentResponse;
import com.ecms_web_application.OC01.entity.AcademicHistory;
import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.entity.Guardian;
import com.ecms_web_application.OC01.entity.Lead;
import com.ecms_web_application.OC01.entity.Student;
import com.ecms_web_application.OC01.entity.StudentStatusLog;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import com.ecms_web_application.OC01.repository.AcademicHistoryRepository;
import com.ecms_web_application.OC01.repository.AccountRepository;
import com.ecms_web_application.OC01.repository.AttendanceRecordRepository;
import com.ecms_web_application.OC01.repository.AuthSessionRepository;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.EnrollmentRepository;
import com.ecms_web_application.OC01.repository.GuardianRepository;
import com.ecms_web_application.OC01.repository.InvoiceRepository;
import com.ecms_web_application.OC01.repository.IssuedDocumentRepository;
import com.ecms_web_application.OC01.repository.LeadRepository;
import com.ecms_web_application.OC01.repository.QuizAttemptRepository;
import com.ecms_web_application.OC01.repository.SessionRepository;
import com.ecms_web_application.OC01.repository.StudentRepository;
import com.ecms_web_application.OC01.repository.StudentStatusLogRepository;
import com.ecms_web_application.OC01.dto.request.NotificationRequest;
import com.ecms_web_application.OC01.entity.AttendanceRecord;
import com.ecms_web_application.OC01.entity.Enrollment;
import com.ecms_web_application.OC01.entity.Invoice;
import com.ecms_web_application.OC01.entity.certificate.IssuedDocument;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.course.QuizAttempt;
import com.ecms_web_application.OC01.entity.course.Session;
import com.ecms_web_application.OC01.entity.enums.AttendanceStatus;
import com.ecms_web_application.OC01.entity.enums.EnrollmentStatus;
import com.ecms_web_application.OC01.entity.enums.InvoiceStatus;
import com.ecms_web_application.OC01.service.EmailService;
import com.ecms_web_application.OC01.service.NotificationService;
import com.ecms_web_application.OC01.service.StudentService;
import com.ecms_web_application.OC01.repository.RoleRepository;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.password.PasswordEncoder;
import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.entity.UserProfile;
import com.ecms_web_application.OC01.entity.Role;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ThreadLocalRandom;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class StudentServiceImpl implements StudentService {

    private final StudentRepository studentRepository;
    private final LeadRepository leadRepository;
    private final GuardianRepository guardianRepository;
    private final AcademicHistoryRepository academicHistoryRepository;
    private final StudentStatusLogRepository statusLogRepository;
    private final AccountRepository accountRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthSessionRepository authSessionRepository;
    private final TemporaryCredentialStore temporaryCredentialStore;
    private final EnrollmentRepository enrollmentRepository;
    private final AttendanceRecordRepository attendanceRecordRepository;
    private final SessionRepository sessionRepository;
    private final CourseRepository courseRepository;
    private final InvoiceRepository invoiceRepository;
    private final IssuedDocumentRepository issuedDocumentRepository;
    private final QuizAttemptRepository quizAttemptRepository;
    private final NotificationService notificationService;
    private final EmailService emailService;

    private final Map<Long, LocalDate> alertedRiskToday = new ConcurrentHashMap<>();

    @Override
    @Transactional(readOnly = true)
    public Page<StudentResponse> search(String search, String status, Long courseId, Pageable pageable) {
        return studentRepository
                .searchStudents(emptyToNull(status), courseId, emptyToNull(search), pageable)
                .map(this::toResponse);
    }

    @Override
    @Transactional(readOnly = true)
    public StudentResponse getById(Long id) {
        Student student = findStudentById(id);
        return toResponse(student);
    }

    @Override
    @Transactional(readOnly = true)
    public StudentDetailResponse getDetailById(Long id) {
        Student student = findStudentById(id);
        StudentDetailResponse detail = new StudentDetailResponse();
        copyPropertiesToResponse(student, detail);

        List<GuardianResponse> guardians = guardianRepository.findByStudentId(id)
                .stream().map(this::toGuardianResponse).toList();
        List<AcademicHistoryResponse> academicHistories = academicHistoryRepository.findByStudentIdOrderByCreatedAtDesc(id)
                .stream().map(this::toAcademicHistoryResponse).toList();
        List<StudentStatusLog> statusLogs = statusLogRepository.findByStudentIdOrderByUpdatedAtDesc(id);

        detail.setGuardians(guardians);
        detail.setAcademicHistories(academicHistories);
        detail.setStatusLogs(statusLogs);

        // 1. Lớp đang học & Chuyên cần
        List<StudentDetailResponse.EnrollmentSummary> enrollmentSummaries = buildEnrollmentSummaries(id);
        detail.setEnrollments(enrollmentSummaries);

        // 2. Đánh giá đầu vào (từ Lead)
        if (student.getLeadId() != null) {
            leadRepository.findById(student.getLeadId()).ifPresent(lead -> {
                if (lead.getPlacementTestStatus() != null) {
                    detail.setPlacementTest(StudentDetailResponse.PlacementTestInfo.builder()
                            .testStatus(lead.getPlacementTestStatus())
                            .testScore(lead.getPlacementTestScore())
                            .recommendedLevel(lead.getPlacementRecommendedLevel())
                            .evaluatedAt(lead.getPlacementEvaluatedAt())
                            .notes(lead.getPlacementTestNotes())
                            .build());
                }
            });
        }

        // 3. Kết quả Quiz
        List<Long> enrollmentIds = enrollmentSummaries.stream()
                .map(StudentDetailResponse.EnrollmentSummary::getEnrollmentId)
                .toList();
        if (!enrollmentIds.isEmpty()) {
            List<QuizAttempt> attempts = quizAttemptRepository.findByEnrollment_IdInOrderBySubmittedAtDesc(enrollmentIds);
            detail.setQuizResults(attempts.stream()
                    .filter(a -> a.getSubmittedAt() != null)
                    .map(a -> StudentDetailResponse.QuizResultInfo.builder()
                            .attemptId(a.getId())
                            .courseTitle(a.getCourse() != null ? a.getCourse().getTitle() : "")
                            .quizTitle(a.getResource() != null ? a.getResource().getTitle() : ("Quiz #" + a.getId()))
                            .score(a.getScore())
                            .maxScore(a.getMaxScore())
                            .isPassed(a.getIsPassed())
                            .submittedAt(a.getSubmittedAt())
                            .build())
                    .toList());
        }

        // 4. Chứng chỉ đã cấp
        List<IssuedDocument> docs = issuedDocumentRepository.findByStudentId(id);
        Map<Long, String> courseTitleCache = new LinkedHashMap<>();
        detail.setCertificates(docs.stream().map(d -> {
            String cTitle = courseTitleCache.computeIfAbsent(d.getCourseId(), cid ->
                    courseRepository.findById(cid).map(Course::getTitle).orElse("Khóa #" + cid));
            return StudentDetailResponse.CertificateInfo.builder()
                    .id(d.getId())
                    .documentKind(d.getDocumentKind())
                    .documentNo(d.getDocumentNo())
                    .courseTitle(cTitle)
                    .cefrLevel(d.getCefrLevel())
                    .overallResult(d.getOverallResult())
                    .issuedAt(d.getIssuedAt())
                    .status(d.getStatus())
                    .pdfUrl(d.getPdfUrl())
                    .build();
        }).toList());

        // 5. Tài chính / Công nợ
        List<Invoice> invoices = invoiceRepository.findByStudentIdOrderByCreatedAtDesc(id);
        BigDecimal totalPaid = BigDecimal.ZERO;
        BigDecimal totalPending = BigDecimal.ZERO;
        List<StudentDetailResponse.InvoiceSummary> invoiceSummaries = new ArrayList<>();
        for (Invoice inv : invoices) {
            if (inv.getStatus() == InvoiceStatus.PAID) {
                if (inv.getAmount() != null) totalPaid = totalPaid.add(inv.getAmount());
            } else if (inv.getStatus() == InvoiceStatus.PENDING || inv.getStatus() == InvoiceStatus.OVERDUE) {
                if (inv.getAmount() != null) totalPending = totalPending.add(inv.getAmount());
            }
            String cTitle = courseTitleCache.computeIfAbsent(inv.getCourseId(), cid ->
                    courseRepository.findById(cid).map(Course::getTitle).orElse("Khóa #" + cid));
            invoiceSummaries.add(StudentDetailResponse.InvoiceSummary.builder()
                    .id(inv.getId())
                    .invoiceCode(inv.getInvoiceCode())
                    .courseTitle(cTitle)
                    .amount(inv.getAmount())
                    .status(inv.getStatus() != null ? inv.getStatus().name() : null)
                    .type(inv.getType() != null ? inv.getType().name() : null)
                    .paymentMethod(inv.getPaymentMethod() != null ? inv.getPaymentMethod().name() : null)
                    .dueAt(inv.getDueAt())
                    .paidAt(inv.getPaidAt())
                    .createdAt(inv.getCreatedAt())
                    .build());
        }
        detail.setInvoices(invoiceSummaries);
        detail.setTotalPaidAmount(totalPaid);
        detail.setTotalPendingAmount(totalPending);

        return detail;
    }

    @Override
    @Transactional(readOnly = true)
    public StudentResponse getByStudentCode(String studentCode) {
        Student student = studentRepository.findByStudentCode(studentCode)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Không tìm thấy học viên với mã: " + studentCode));
        return toResponse(student);
    }

    @Override
    @Transactional
    public StudentResponse create(StudentCreateRequest request) {
        // 1. Mã học viên: nếu để trống thì sinh mã tự động STD + yyyyMM + 2 chữ số ngẫu nhiên
        String code = emptyToNull(request.getStudentCode());
        if (code == null) {
            code = generateUniqueStudentCode();
        } else {
            code = code.trim().toUpperCase();
            if (studentRepository.existsByStudentCode(code)) {
                throw new ErrorHandler(HttpStatus.CONFLICT, "Mã học viên đã tồn tại: " + code);
            }
        }

        // 2. Kiểm tra hoặc tự động sinh leadId (bắt buộc NOT NULL và duy nhất theo uk_students_lead)
        Long leadId = request.getLeadId();
        if (leadId != null) {
            if (studentRepository.existsByLeadId(leadId)) {
                throw new ErrorHandler(HttpStatus.CONFLICT, "Lead này đã được liên kết với một học viên khác");
            }
        } else {
            // Tự động tạo bản ghi Lead tương ứng nếu tạo học viên trực tiếp
            Lead autoLead = new Lead();
            autoLead.setFullName(request.getFullName().trim());
            String autoEmail = request.getEmail() != null ? request.getEmail().trim().toLowerCase() : ("std_" + code.toLowerCase() + "@ecms.local");
            autoLead.setEmail(autoEmail);
            autoLead.setPhone(request.getPhone() != null && !request.getPhone().isBlank() ? request.getPhone().trim() : "0000000000");
            autoLead.setCourseId(1L);
            autoLead.setStatus("CONSULTED");
            autoLead.setConsultedAt(LocalDateTime.now());
            autoLead.setConvertedAt(LocalDateTime.now());
            autoLead.setSourceName("Trực tiếp");
            autoLead.setChannelType("OFFLINE");
            autoLead.setNote("Tự động tạo từ thêm mới học viên trực tiếp");
            Lead savedLead = leadRepository.save(autoLead);
            leadId = savedLead.getId();
        }

        Student student = new Student();
        student.setStudentCode(code);
        student.setFullName(request.getFullName().trim());
        String studentEmail = request.getEmail() != null ? request.getEmail().trim().toLowerCase() : ("std_" + code.toLowerCase() + "@ecms.local");
        student.setEmail(studentEmail);
        student.setPhone(request.getPhone() != null && !request.getPhone().isBlank() ? request.getPhone().trim() : "0000000000");
        student.setDob(request.getDateOfBirth());
        student.setAddress(emptyToNull(request.getAddress()));
        student.setLeadId(leadId);

        // Dùng chung logic cấp tài khoản: tái sử dụng account theo email hoặc sinh mật khẩu tạm.
        student.setUserId(request.getUserId());
        ensureStudentAccount(student);

        String status = (request.getStatus() != null && !request.getStatus().isBlank())
                ? request.getStatus().trim().toUpperCase()
                : "ACTIVE";
        student.setStatus(status);

        Student saved = studentRepository.save(student);
        Long currentUserId = SecurityUtils.getCurrentAccountId();

        // Ghi nhật ký trạng thái
        recordStatusLog(saved.getId(), null, saved.getStatus(), "Khởi tạo học viên mới", currentUserId);

        log.info("Tạo mới học viên id={}, code={}, fullName={}", saved.getId(), saved.getStudentCode(), saved.getFullName());
        return toResponse(saved);
    }

    /**
     * Chuyển đổi Lead thành Student sau khi thanh toán học phí thành công (Hỗ trợ Idempotent)
     */
    @Override
    @Transactional
    public StudentResponse convertFromLead(StudentConvertFromLeadRequest request) {
        return convertFromLead(request, SecurityUtils.getCurrentAccountId(), false);
    }

    @Override
    @Transactional
    public StudentResponse convertFromLeadForPayment(StudentConvertFromLeadRequest request, Long actorId) {
        return convertFromLead(request, actorId, true);
    }

    @Override
    @Transactional
    public StudentResponse ensureAccountForPayment(Long studentId) {
        Student student = findStudentById(studentId);
        ensureStudentAccount(student);
        return toResponse(studentRepository.save(student));
    }

    private StudentResponse convertFromLead(StudentConvertFromLeadRequest request, Long actorId,
                                            boolean ensureAccountForExistingStudent) {
        Long leadId = request.getLeadId();

        // 1. Kiểm tra tính Idempotent: Nếu leadId đã được chuyển đổi sang Student thì trả về Student hiện tại
        Optional<Student> existingByLead = studentRepository.findByLeadId(leadId);
        if (existingByLead.isPresent()) {
            log.info("Idempotent check: Lead id={} đã được chuyển đổi thành Student id={}", leadId, existingByLead.get().getId());
            if (ensureAccountForExistingStudent) {
                ensureStudentAccount(existingByLead.get());
                studentRepository.save(existingByLead.get());
            }
            return toResponse(existingByLead.get());
        }

        // 2. Tìm Lead
        Lead lead = leadRepository.findById(leadId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Không tìm thấy Lead với ID: " + leadId));

        if (lead.getStudentId() != null) {
            Optional<Student> existingStudent = studentRepository.findById(lead.getStudentId());
            if (existingStudent.isPresent()) {
                log.info("Idempotent check: Lead id={} đã gắn với studentId={}", leadId, lead.getStudentId());
                if (ensureAccountForExistingStudent) {
                    ensureStudentAccount(existingStudent.get());
                    studentRepository.save(existingStudent.get());
                }
                return toResponse(existingStudent.get());
            }
        }

        LocalDateTime now = LocalDateTime.now();
        Long effectiveCourseId = request.getCourseId() != null ? request.getCourseId() : lead.getCourseId();

        // 2.1 Kiểm tra học viên cũ theo Email hoặc User ID hoặc Số điện thoại
        Student existingStudent = null;
        String normalizedEmail = lead.getEmail() != null ? lead.getEmail().trim().toLowerCase() : "";
        if (!normalizedEmail.isBlank()) {
            existingStudent = studentRepository.findByEmailIgnoreCase(normalizedEmail).orElse(null);
            if (existingStudent == null) {
                Account acc = accountRepository.findByEmail(normalizedEmail).orElse(null);
                if (acc != null) {
                    existingStudent = studentRepository.findByUserId(acc.getId()).orElse(null);
                }
            }
        }
        if (existingStudent == null && lead.getPhone() != null && !lead.getPhone().isBlank()) {
            existingStudent = studentRepository.findByPhone(lead.getPhone().trim()).orElse(null);
        }

        // Nếu là học viên cũ: liên kết Lead với hồ sơ học viên đã có, thêm lịch sử học tập
        if (existingStudent != null) {
            if ("INACTIVE".equalsIgnoreCase(existingStudent.getStatus())) {
                throw new ErrorHandler(HttpStatus.CONFLICT,
                        "Học viên đã ngừng hoạt động; không thể ghi danh từ Lead này");
            }
            if (ensureAccountForExistingStudent) {
                ensureStudentAccount(existingStudent);
                studentRepository.save(existingStudent);
            }

            log.info("Nhận diện học viên cũ: leadId={}, studentId={}, studentCode={}", leadId, existingStudent.getId(), existingStudent.getStudentCode());
            lead.setStudentId(existingStudent.getId());
            lead.setConvertedAt(now);
            if (!"CONSULTED".equalsIgnoreCase(lead.getStatus())) {
                lead.setStatus("CONSULTED");
                lead.setConsultedAt(now);
            }
            leadRepository.save(lead);

            if (effectiveCourseId != null) {
                AcademicHistory history = new AcademicHistory();
                history.setStudentId(existingStudent.getId());
                history.setLeadId(lead.getId());
                history.setCourseId(effectiveCourseId);
                history.setClassId(request.getClassId());
                academicHistoryRepository.save(history);
            }

            recordStatusLog(existingStudent.getId(), null, "ACTIVE", "Học viên cũ đăng ký thêm khóa học từ Lead #" + lead.getId(), actorId);
            return toResponse(existingStudent);
        }

        // 3. Tạo mới Student (học viên mới)
        String studentCode = generateUniqueStudentCode();
        Student student = new Student();
        student.setStudentCode(studentCode);
        student.setLeadId(lead.getId());
        student.setFullName(lead.getFullName());
        student.setEmail(lead.getEmail());
        student.setPhone(lead.getPhone());
        student.setStatus("ACTIVE");

        // Tự động cấp tài khoản cho Học viên theo chuẩn AUTH_MODULE (BR-ST-02)
        ensureStudentAccount(student);

        Student savedStudent = studentRepository.save(student);

        // 4. Cập nhật Lead (gán student_id và converted_at)
        lead.setStudentId(savedStudent.getId());
        lead.setConvertedAt(now);
        if (!"CONSULTED".equalsIgnoreCase(lead.getStatus())) {
            lead.setStatus("CONSULTED");
            lead.setConsultedAt(now);
        }
        leadRepository.save(lead);

        // 5. Thêm bản ghi AcademicHistories ban đầu nếu có khóa học
        if (effectiveCourseId != null) {
            AcademicHistory history = new AcademicHistory();
            history.setStudentId(savedStudent.getId());
            history.setLeadId(lead.getId());
            history.setCourseId(effectiveCourseId);
            history.setClassId(request.getClassId());
            academicHistoryRepository.save(history);
        }

        // 6. Ghi log StudentStatusLogs
        recordStatusLog(savedStudent.getId(), null, "ACTIVE", "Chuyển đổi thành công từ Lead #" + lead.getId(), actorId);

        log.info("Chuyển đổi thành công Lead id={} sang Student id={}, studentCode={}", lead.getId(), savedStudent.getId(), savedStudent.getStudentCode());
        return toResponse(savedStudent);
    }

    private void ensureStudentAccount(Student student) {
        if (student.getUserId() != null) {
            return;
        }
        String normalizedEmail = student.getEmail() != null ? student.getEmail().trim().toLowerCase() : "";
        if (normalizedEmail.isBlank()) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Học viên cần có email để cấp tài khoản đăng nhập");
        }

        Optional<Account> existingAccount = accountRepository.findByEmail(normalizedEmail);
        if (existingAccount.isPresent()) {
            Account account = existingAccount.get();
            if (!account.isStudent()) {
                throw new ErrorHandler(HttpStatus.CONFLICT,
                        "Email " + normalizedEmail + " đã thuộc một tài khoản không phải học viên");
            }
            student.setUserId(account.getId());
            return;
        }

        Role studentRole = roleRepository.findByCode("STUDENT")
                .orElseThrow(() -> new ErrorHandler(HttpStatus.INTERNAL_SERVER_ERROR,
                        "Không tìm thấy vai trò STUDENT"));
        Account newAccount = new Account();
        newAccount.setEmail(normalizedEmail);
        String temporaryPassword = temporaryCredentialStore.issue(normalizedEmail);
        if (temporaryPassword == null || temporaryPassword.isBlank()) {
            throw new ErrorHandler(HttpStatus.INTERNAL_SERVER_ERROR,
                    "Không thể tạo mật khẩu tạm cho tài khoản học viên");
        }
        newAccount.setPasswordHash(passwordEncoder.encode(temporaryPassword));
        newAccount.setRole(studentRole);
        newAccount.setIsActive(true);
        newAccount.setIsLocked(false);
        newAccount.setFailedLoginCount(0);

        UserProfile profile = new UserProfile();
        profile.setAccount(newAccount);
        profile.setFullName(student.getFullName());
        profile.setPhone(student.getPhone());
        newAccount.setUserProfile(profile);
        student.setUserId(accountRepository.save(newAccount).getId());
    }

    @Override
    @Transactional
    public StudentResponse update(Long id, StudentUpdateRequest request) {
        Student student = findStudentById(id);

        // Bất biến: Tuyệt đối KHÔNG cho phép sửa mã học viên sau khi cấp
        if (request.getStudentCode() != null && !request.getStudentCode().isBlank()) {
            String requestedCode = request.getStudentCode().trim().toUpperCase();
            if (!requestedCode.equals(student.getStudentCode())) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Quy tắc nghiệp vụ: Mã học viên (studentCode) là bất biến, không được phép chỉnh sửa sau khi đã cấp");
            }
        }

        if (request.getFullName() != null && !request.getFullName().isBlank()) {
            student.setFullName(request.getFullName().trim());
        }
        if (request.getEmail() != null) {
            student.setEmail(emptyToNull(request.getEmail().toLowerCase()));
        }
        if (request.getPhone() != null) {
            student.setPhone(emptyToNull(request.getPhone()));
        }
        if (request.getDateOfBirth() != null) {
            student.setDob(request.getDateOfBirth());
        }
        if (request.getAddress() != null) {
            student.setAddress(emptyToNull(request.getAddress()));
        }
        if (request.getUserId() != null) {
            student.setUserId(request.getUserId());
        }

        // Cập nhật trạng thái nếu có
        if (request.getStatus() != null && !request.getStatus().isBlank()) {
            String newStatus = request.getStatus().trim().toUpperCase();
            if (!newStatus.equalsIgnoreCase(student.getStatus())) {
                recordStatusLog(student.getId(), student.getStatus(), newStatus, "Cập nhật trạng thái qua API", SecurityUtils.getCurrentAccountId());
                student.setStatus(newStatus);
            }
        }

        // Cập nhật mật khẩu nếu có
        if (request.getPassword() != null && !request.getPassword().isBlank()) {
            String rawPassword = request.getPassword().trim();
            if (rawPassword.length() < 6) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Mật khẩu phải từ 6 ký tự trở lên");
            }
            Account account = null;
            if (student.getUserId() != null) {
                account = accountRepository.findById(student.getUserId()).orElse(null);
            }
            if (account == null && student.getEmail() != null) {
                account = accountRepository.findByEmail(student.getEmail()).orElse(null);
                if (account != null && student.getUserId() == null) {
                    student.setUserId(account.getId());
                }
            }
            if (account != null) {
                account.setPasswordHash(passwordEncoder.encode(rawPassword));
                account.setIsLocked(false);
                account.setFailedLoginCount(0);
                accountRepository.save(account);
                authSessionRepository.revokeAllByAccountId(account.getId(), LocalDateTime.now(), "Admin cập nhật mật khẩu");
                log.info("Admin đã cập nhật mật khẩu cho học viên id={}, accountId={}", student.getId(), account.getId());
            } else if (student.getEmail() != null && !student.getEmail().isBlank()) {
                Account newAcc = new Account();
                newAcc.setEmail(student.getEmail().trim().toLowerCase());
                newAcc.setPasswordHash(passwordEncoder.encode(rawPassword));
                newAcc.setRole(roleRepository.findByCode("STUDENT").orElse(null));
                newAcc.setIsActive(true);
                newAcc.setIsLocked(false);
                newAcc.setFailedLoginCount(0);

                UserProfile profile = new UserProfile();
                profile.setAccount(newAcc);
                profile.setFullName(student.getFullName());
                profile.setPhone(student.getPhone());
                newAcc.setUserProfile(profile);

                Account savedAcc = accountRepository.save(newAcc);
                student.setUserId(savedAcc.getId());
                log.info("Admin đã khởi tạo tài khoản và đặt mật khẩu cho học viên id={}, accountId={}", student.getId(), savedAcc.getId());
            } else {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Học viên chưa có email nên không thể tạo/cập nhật tài khoản và mật khẩu");
            }
        }

        Student saved = studentRepository.save(student);
        log.info("Cập nhật học viên id={}, code={}", saved.getId(), saved.getStudentCode());
        return toResponse(saved);
    }

    @Override
    @Transactional
    public StudentResponse updateStatus(Long id, StudentStatusChangeRequest request) {
        Student student = findStudentById(id);
        String oldStatus = student.getStatus();
        String newStatus = request.getStatus().trim().toUpperCase();

        if (!newStatus.equalsIgnoreCase(oldStatus)) {
            student.setStatus(newStatus);
            studentRepository.save(student);
            recordStatusLog(student.getId(), oldStatus, newStatus, request.getReason(), SecurityUtils.getCurrentAccountId());
            log.info("Đổi trạng thái học viên id={} từ {} sang {}", id, oldStatus, newStatus);
        }

        return toResponse(student);
    }

    @Override
    @Transactional
    public StudentResponse lockAccount(Long id, StudentAccountLockRequest request) {
        Student student = findStudentById(id);
        Account account = null;
        if (student.getUserId() != null) {
            account = accountRepository.findById(student.getUserId()).orElse(null);
        }
        if (account == null && student.getEmail() != null) {
            account = accountRepository.findByEmail(student.getEmail()).orElse(null);
            if (account != null && student.getUserId() == null) {
                student.setUserId(account.getId());
                studentRepository.save(student);
            }
        }

        if (account == null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Học viên này chưa có tài khoản đăng nhập trên hệ thống");
        }

        boolean isLocked = Boolean.TRUE.equals(request.getIsLocked());
        account.setIsLocked(isLocked);
        if (isLocked) {
            account.setLockedUntil(null);
            authSessionRepository.revokeAllByAccountId(
                    account.getId(),
                    LocalDateTime.now(),
                    "Admin khóa tài khoản: " + (request.getReason() != null ? request.getReason() : "")
            );
            log.info("Khóa tài khoản học viên: studentId={}, accountId={}, reason={}", id, account.getId(), request.getReason());
        } else {
            account.setLockedUntil(null);
            account.setFailedLoginCount(0);
            log.info("Mở khóa tài khoản học viên: studentId={}, accountId={}", id, account.getId());
        }
        accountRepository.save(account);

        String actionDesc = isLocked ? "Khóa tài khoản: " : "Mở khóa tài khoản: ";
        recordStatusLog(student.getId(), student.getStatus(), student.getStatus(),
                actionDesc + (request.getReason() != null ? request.getReason() : "Bởi Admin"),
                SecurityUtils.getCurrentAccountId());

        return toResponse(student);
    }

    @Override
    @Transactional
    public GuardianResponse addGuardian(Long studentId, GuardianRequest request) {
        findStudentById(studentId);

        Guardian guardian = new Guardian();
        guardian.setStudentId(studentId);
        guardian.setFullName(request.getFullName().trim());
        guardian.setRelationship(request.getRelationship().trim());
        guardian.setPhone(request.getPhone().trim());
        guardian.setEmail(emptyToNull(request.getEmail()));

        Guardian saved = guardianRepository.save(guardian);
        log.info("Thêm người giám hộ id={} cho học viên studentId={}", saved.getId(), studentId);
        return toGuardianResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public List<GuardianResponse> getGuardians(Long studentId) {
        findStudentById(studentId);
        return guardianRepository.findByStudentId(studentId)
                .stream().map(this::toGuardianResponse).toList();
    }

    @Override
    @Transactional
    public void deleteGuardian(Long studentId, Long guardianId) {
        findStudentById(studentId);
        Guardian guardian = guardianRepository.findById(guardianId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Không tìm thấy người giám hộ với ID: " + guardianId));

        if (!guardian.getStudentId().equals(studentId)) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Người giám hộ không thuộc về học viên này");
        }

        guardianRepository.delete(guardian);
        log.info("Đã xóa người giám hộ id={} của học viên studentId={}", guardianId, studentId);
    }

    @Override
    @Transactional(readOnly = true)
    public List<AcademicHistoryResponse> getAcademicHistories(Long studentId) {
        findStudentById(studentId);
        return academicHistoryRepository.findByStudentIdOrderByCreatedAtDesc(studentId)
                .stream().map(this::toAcademicHistoryResponse).toList();
    }

    @Override
    @Transactional
    public void delete(Long id) {
        Student student = findStudentById(id);
        // Soft delete: chuyển trạng thái sang INACTIVE
        if (!"INACTIVE".equalsIgnoreCase(student.getStatus())) {
            recordStatusLog(student.getId(), student.getStatus(), "INACTIVE", "Xóa mềm / ngừng kích hoạt học viên", SecurityUtils.getCurrentAccountId());
            student.setStatus("INACTIVE");
            studentRepository.save(student);
            log.info("Đã xóa mềm học viên id={} (status=INACTIVE)", id);
        }
    }

    // ===== Private Helper Methods =====

    private Student findStudentById(Long id) {
        return studentRepository.findById(id)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Không tìm thấy học viên với ID: " + id));
    }

    private void recordStatusLog(Long studentId, String oldStatus, String newStatus, String reason, Long changedBy) {
        StudentStatusLog logEntity = new StudentStatusLog();
        logEntity.setStudentId(studentId);
        logEntity.setOldStatus(oldStatus);
        logEntity.setNewStatus(newStatus);
        logEntity.setReason(reason);
        logEntity.setUpdatedBy(changedBy);
        logEntity.setUpdatedByType(changedBy != null ? "USER" : "SYSTEM");
        logEntity.setUpdatedAt(LocalDateTime.now());
        statusLogRepository.save(logEntity);
    }

    /**
     * Sinh mã học viên theo định dạng STD + yyyyMM + 4 chữ số ngẫu nhiên (VD: STD2026120483)
     * theo quy tắc nghiệp vụ BR-ST-01.
     */
    private String generateUniqueStudentCode() {
        String prefix = "STD" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMM"));
        int attempts = 0;
        String code;
        do {
            attempts++;
            if (attempts <= 200) {
                int randomNum = ThreadLocalRandom.current().nextInt(0, 10000);
                code = String.format("%s%04d", prefix, randomNum);
            } else {
                log.error("CẢNH BÁO QUẢN TRỊ: Đã thử sinh mã học viên nhiều lần nhưng bị trùng: prefix={}", prefix);
                throw new ErrorHandler(HttpStatus.INTERNAL_SERVER_ERROR, "Không thể sinh mã học viên duy nhất. Vui lòng liên hệ quản trị hệ thống");
            }
        } while (studentRepository.existsByStudentCode(code));
        return code;
    }

    private void copyPropertiesToResponse(Student student, StudentResponse response) {
        response.setId(student.getId());
        response.setStudentCode(student.getStudentCode());
        response.setLeadId(student.getLeadId());
        response.setUserId(student.getUserId());
        response.setFullName(student.getFullName());
        response.setEmail(student.getEmail());
        response.setPhone(student.getPhone());
        response.setDateOfBirth(student.getDob());
        response.setAddress(student.getAddress());
        response.setStatus(student.getStatus());
        response.setCreatedAt(student.getCreatedAt());
        response.setUpdatedAt(student.getUpdatedAt());

        Account account = null;
        if (student.getUserId() != null) {
            account = accountRepository.findById(student.getUserId()).orElse(null);
        }
        if (account == null && student.getEmail() != null) {
            account = accountRepository.findByEmail(student.getEmail()).orElse(null);
        }
        if (account != null) {
            response.setHasAccount(true);
            response.setIsAccountLocked(Boolean.TRUE.equals(account.getIsLocked()));
            if (student.getUserId() == null) {
                response.setUserId(account.getId());
            }
        } else {
            response.setHasAccount(false);
            response.setIsAccountLocked(false);
        }

        List<StudentDetailResponse.EnrollmentSummary> summaries = buildEnrollmentSummaries(student.getId());
        String riskReason = extractRiskReason(summaries);
        response.setAttendanceRisk(riskReason != null);
        response.setAttendanceRiskReason(riskReason);
    }

    private StudentResponse toResponse(Student student) {
        StudentResponse response = new StudentResponse();
        copyPropertiesToResponse(student, response);
        return response;
    }

    private GuardianResponse toGuardianResponse(Guardian guardian) {
        GuardianResponse response = new GuardianResponse();
        response.setId(guardian.getId());
        response.setStudentId(guardian.getStudentId());
        response.setFullName(guardian.getFullName());
        response.setRelationship(guardian.getRelationship());
        response.setPhone(guardian.getPhone());
        response.setEmail(guardian.getEmail());
        return response;
    }

    private AcademicHistoryResponse toAcademicHistoryResponse(AcademicHistory history) {
        AcademicHistoryResponse response = new AcademicHistoryResponse();
        response.setId(history.getId());
        response.setStudentId(history.getStudentId());
        response.setLeadId(history.getLeadId());
        response.setEnrollmentId(history.getEnrollmentId());
        response.setCourseId(history.getCourseId());
        response.setClassId(history.getClassId());
        response.setFinalGrade(history.getFinalGrade());
        response.setCreatedAt(history.getCreatedAt());
        return response;
    }

    private String emptyToNull(String str) {
        return (str == null || str.trim().isEmpty()) ? null : str.trim();
    }

    private List<StudentDetailResponse.EnrollmentSummary> buildEnrollmentSummaries(Long studentId) {
        List<Enrollment> enrollments = enrollmentRepository.findByStudentIdOrderByEnrolledAtDesc(studentId);
        if (enrollments.isEmpty()) return Collections.emptyList();

        LocalDateTime now = LocalDateTime.now();
        List<StudentDetailResponse.EnrollmentSummary> result = new ArrayList<>();
        for (Enrollment e : enrollments) {
            Course course = courseRepository.findById(e.getCourseId()).orElse(null);
            List<Session> sessions = sessionRepository.findAllWithDetailsByCourse(e.getCourseId());
            Map<Long, Session> sessionMap = sessions.stream()
                    .collect(Collectors.toMap(Session::getId, s -> s, (a, b) -> a));

            List<AttendanceRecord> records = attendanceRecordRepository.findByEnrollmentIdOrderByCreatedAtDesc(e.getId());
            List<AttendanceRecord> marked = records.stream()
                    .filter(r -> r.getStatus() != null && r.getStatus() != AttendanceStatus.NOT_MARKED)
                    .sorted((a, b) -> {
                        Session sa = sessionMap.get(a.getSessionId());
                        Session sb = sessionMap.get(b.getSessionId());
                        LocalDateTime ta = sa != null && sa.getStartTime() != null ? sa.getStartTime() : a.getCreatedAt();
                        LocalDateTime tb = sb != null && sb.getStartTime() != null ? sb.getStartTime() : b.getCreatedAt();
                        return tb.compareTo(ta);
                    })
                    .toList();

            long present = marked.stream().filter(r -> r.getStatus() == AttendanceStatus.PRESENT).count();
            long absent = marked.stream().filter(r -> r.getStatus() == AttendanceStatus.ABSENT).count();
            long excused = marked.stream().filter(r -> r.getStatus() == AttendanceStatus.EXCUSED).count();
            long totalMarked = marked.size();
            double rate = totalMarked > 0 ? Math.round(((double) (present + excused) / totalMarked) * 1000.0) / 10.0 : 100.0;

            int consecutiveAbsences = 0;
            for (AttendanceRecord r : marked) {
                if (r.getStatus() == AttendanceStatus.ABSENT) {
                    consecutiveAbsences++;
                } else {
                    break;
                }
            }

            boolean atRisk = e.getStatus() == EnrollmentStatus.ACTIVE
                    && (consecutiveAbsences >= 2 || (totalMarked >= 3 && ((double) absent / totalMarked) > 0.20));

            List<StudentDetailResponse.UpcomingSessionInfo> upcoming = sessions.stream()
                    .filter(s -> s.getStartTime() != null && !s.getStartTime().isBefore(now))
                    .sorted(Comparator.comparing(Session::getStartTime))
                    .limit(5)
                    .map(s -> StudentDetailResponse.UpcomingSessionInfo.builder()
                            .sessionId(s.getId())
                            .sessionNumber(s.getSessionNumber())
                            .title(s.getTitle())
                            .startTime(s.getStartTime())
                            .endTime(s.getEndTime())
                            .roomName(s.getRoom() != null ? s.getRoom().getName() : null)
                            .build())
                    .toList();

            result.add(StudentDetailResponse.EnrollmentSummary.builder()
                    .enrollmentId(e.getId())
                    .courseId(e.getCourseId())
                    .courseCode(course != null ? course.getCode() : null)
                    .courseTitle(course != null ? course.getTitle() : ("Khóa #" + e.getCourseId()))
                    .courseType(course != null && course.getCourseType() != null ? course.getCourseType().name() : null)
                    .status(e.getStatus() != null ? e.getStatus().name() : null)
                    .enrolledAt(e.getEnrolledAt())
                    .totalMarkedSessions(totalMarked)
                    .presentCount(present)
                    .absentCount(absent)
                    .excusedCount(excused)
                    .attendanceRate(rate)
                    .consecutiveAbsences(consecutiveAbsences)
                    .atRisk(atRisk)
                    .upcomingSessions(upcoming)
                    .build());
        }
        return result;
    }

    private String extractRiskReason(List<StudentDetailResponse.EnrollmentSummary> summaries) {
        for (StudentDetailResponse.EnrollmentSummary s : summaries) {
            if (!s.isAtRisk()) continue;
            if (s.getConsecutiveAbsences() >= 2) {
                return String.format("%s: Vắng %d buổi liên tiếp", s.getCourseTitle(), s.getConsecutiveAbsences());
            }
            double absPct = s.getTotalMarkedSessions() > 0
                    ? Math.round(((double) s.getAbsentCount() / s.getTotalMarkedSessions()) * 1000.0) / 10.0 : 0.0;
            return String.format("%s: Tỷ lệ vắng %.1f%% (>20%%)", s.getCourseTitle(), absPct);
        }
        return null;
    }

    @Override
    @Transactional(readOnly = true)
    public Map<String, Object> notifyGuardians(Long studentId, String reportType, String customSubject, String customNote) {
        StudentDetailResponse detail = getDetailById(studentId);
        List<GuardianResponse> withEmail = detail.getGuardians().stream()
                .filter(g -> g.getEmail() != null && !g.getEmail().isBlank())
                .toList();
        boolean sendToStudentFallback = withEmail.isEmpty();
        if (sendToStudentFallback && (detail.getEmail() == null || detail.getEmail().isBlank())) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "Cả người giám hộ và học viên đều chưa có địa chỉ Email");
        }

        String type = reportType != null ? reportType.trim().toUpperCase() : "FULL_REPORT";
        if ("CUSTOM".equals(type) && (customNote == null || customNote.isBlank())) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Vui lòng nhập nội dung báo cáo");
        }
        String subject = switch (type) {
            case "CUSTOM" -> (customSubject != null && !customSubject.isBlank())
                    ? customSubject.trim()
                    : "[ECMS] Thông báo từ trung tâm cho học viên " + detail.getFullName();
            case "ATTENDANCE" -> "[ECMS] Thông báo tình hình chuyên cần của học viên " + detail.getFullName();
            case "ACADEMIC" -> "[ECMS] Báo cáo kết quả học tập của học viên " + detail.getFullName();
            case "TUITION" -> "[ECMS] Thông báo tình hình học phí của học viên " + detail.getFullName();
            default -> "[ECMS] Báo cáo tổng hợp 360° tình hình học tập của " + detail.getFullName();
        };

        StringBuilder html = new StringBuilder();
        if ("CUSTOM".equals(type)) {
            String safeContent = customNote.trim()
                    .replace("&", "&amp;")
                    .replace("<", "&lt;")
                    .replace(">", "&gt;")
                    .replace("\n", "<br/>");
            html.append("<div style='background:#f8fafc;border:1px solid #e2e8f0;padding:14px 16px;margin:12px 0;border-radius:8px;line-height:1.7'>")
                .append(safeContent)
                .append("</div>");
        } else if (customNote != null && !customNote.isBlank()) {
            html.append("<div style='background:#fffbeb;border-left:4px solid #f59e0b;padding:12px 14px;margin:12px 0;border-radius:4px'>")
                .append("<b>Lời nhắn từ trung tâm:</b> ").append(customNote.trim())
                .append("</div>");
        }

        if ("ATTENDANCE".equals(type) || "FULL_REPORT".equals(type)) {
            html.append("<h3 style='color:#1e293b;margin-top:16px'>1. Tình hình lớp học & Chuyên cần</h3>");
            if (detail.getEnrollments().isEmpty()) {
                html.append("<p>Hiện chưa ghi danh lớp học nào.</p>");
            } else {
                html.append("<ul>");
                for (var e : detail.getEnrollments()) {
                    html.append("<li><b>").append(e.getCourseTitle()).append("</b> (")
                        .append(e.getStatus()).append("): Chuyên cần <b>").append(e.getAttendanceRate())
                        .append("%</b> (Có mặt: ").append(e.getPresentCount())
                        .append(", Vắng: ").append(e.getAbsentCount())
                        .append(", Có phép: ").append(e.getExcusedCount()).append(")")
                        .append(e.isAtRisk() ? " <span style='color:#dc2626;font-weight:bold'>[Cảnh báo chuyên cần]</span>" : "")
                        .append("</li>");
                }
                html.append("</ul>");
            }
        }

        if ("ACADEMIC".equals(type) || "FULL_REPORT".equals(type)) {
            html.append("<h3 style='color:#1e293b;margin-top:16px'>2. Kết quả học tập & Bài kiểm tra</h3>");
            if (detail.getQuizResults().isEmpty()) {
                html.append("<p>Chưa có kết quả bài kiểm tra nào được ghi nhận.</p>");
            } else {
                html.append("<ul>");
                for (var q : detail.getQuizResults().stream().limit(5).toList()) {
                    html.append("<li><b>").append(q.getQuizTitle()).append("</b> (").append(q.getCourseTitle())
                        .append("): Điểm <b>").append(q.getScore()).append("/").append(q.getMaxScore()).append("</b>")
                        .append(Boolean.TRUE.equals(q.getIsPassed()) ? " - Đạt" : "")
                        .append("</li>");
                }
                html.append("</ul>");
            }
        }

        if ("TUITION".equals(type) || "FULL_REPORT".equals(type)) {
            html.append("<h3 style='color:#1e293b;margin-top:16px'>3. Tình hình học phí</h3>")
                .append("<p>• Đã thanh toán: <b>").append(detail.getTotalPaidAmount()).append(" VNĐ</b><br/>")
                .append("• Đang chờ thanh toán / Quá hạn: <b style='color:#dc2626'>")
                .append(detail.getTotalPendingAmount()).append(" VNĐ</b></p>");
        }

        int sentCount = 0;
        List<String> sentEmails = new ArrayList<>();
        if (!sendToStudentFallback) {
            for (GuardianResponse g : withEmail) {
                String targetEmail = g.getEmail().trim();
                emailService.sendGuardianReportEmail(
                        targetEmail, g.getFullName(), detail.getFullName(),
                        detail.getStudentCode(), subject, html.toString());
                sentEmails.add(targetEmail);
                sentCount++;
            }
        } else {
            String targetEmail = detail.getEmail().trim();
            emailService.sendGuardianReportEmail(
                    targetEmail, "Học viên " + detail.getFullName(), detail.getFullName(),
                    detail.getStudentCode(), subject, html.toString());
            sentEmails.add(targetEmail);
            sentCount = 1;
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("sentCount", sentCount);
        res.put("recipientType", sendToStudentFallback ? "STUDENT" : "GUARDIAN");
        res.put("emails", sentEmails);
        return res;
    }

    @Override
    @Transactional(readOnly = true)
    public Map<String, Object> notifyBulkByCourse(Long courseId, String reportType, String customSubject, String customNote) {
        // 1. Lấy tất cả enrollment ACTIVE của khóa
        List<com.ecms_web_application.OC01.entity.Enrollment> enrollments =
                enrollmentRepository.findByCourseIdAndStatus(courseId,
                        com.ecms_web_application.OC01.entity.enums.EnrollmentStatus.ACTIVE);
        if (enrollments.isEmpty()) {
            Map<String, Object> res = new java.util.LinkedHashMap<>();
            res.put("totalStudents", 0);
            res.put("sentCount", 0);
            res.put("skippedCount", 0);
            res.put("failedEmails", List.of());
            return res;
        }

        String type = reportType != null ? reportType.trim().toUpperCase() : "FULL_REPORT";
        if ("CUSTOM".equals(type) && (customNote == null || customNote.isBlank())) {
            throw new com.ecms_web_application.OC01.exception.ErrorHandler(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Vui lòng nhập nội dung báo cáo");
        }

        int sentCount = 0;
        int skippedCount = 0;
        List<String> failedEmails = new ArrayList<>();

        for (com.ecms_web_application.OC01.entity.Enrollment enrollment : enrollments) {
            Long studentId = enrollment.getStudentId();
            try {
                notifyGuardians(studentId, type, customSubject, customNote);
                sentCount++;
            } catch (com.ecms_web_application.OC01.exception.ErrorHandler ex) {
                // Học viên không có email → bỏ qua, không làm fail cả batch
                if (org.springframework.http.HttpStatus.BAD_REQUEST.equals(ex.getStatus())) {
                    skippedCount++;
                    failedEmails.add("studentId=" + studentId + ": " + ex.getMessage());
                } else {
                    throw ex;
                }
            } catch (Exception ex) {
                skippedCount++;
                failedEmails.add("studentId=" + studentId + ": " + ex.getMessage());
                log.error("Bulk email: lỗi gửi cho studentId={}", studentId, ex);
            }
        }

        Map<String, Object> res = new java.util.LinkedHashMap<>();
        res.put("totalStudents", enrollments.size());
        res.put("sentCount", sentCount);
        res.put("skippedCount", skippedCount);
        res.put("failedEmails", failedEmails);
        return res;
    }

    /**
     * Cảnh báo học viên có nguy cơ nghỉ học (vắng >= 2 buổi liên tiếp hoặc tỷ lệ vắng > 20%).
     * Quét định kỳ mỗi 1 giờ và gửi thông báo cho Giảng viên / TVV phụ trách (1 lần/ngày/học viên).
     */
    @Scheduled(fixedRate = 3_600_000, initialDelay = 120_000)
    public void alertAttendanceRiskStudents() {
        LocalDate today = LocalDate.now();
        List<Student> activeStudents = studentRepository.findAll().stream()
                .filter(s -> "ACTIVE".equalsIgnoreCase(s.getStatus()))
                .toList();

        for (Student s : activeStudents) {
            if (today.equals(alertedRiskToday.get(s.getId()))) continue;

            List<StudentDetailResponse.EnrollmentSummary> summaries = buildEnrollmentSummaries(s.getId());
            String reason = extractRiskReason(summaries);
            if (reason == null) continue;

            Set<Long> receiverIds = new LinkedHashSet<>();
            for (StudentDetailResponse.EnrollmentSummary es : summaries) {
                if (es.isAtRisk()) {
                    courseRepository.findById(es.getCourseId()).ifPresent(c -> {
                        if (c.getTeacher() != null) receiverIds.add(c.getTeacher().getId());
                    });
                }
            }
            if (s.getLeadId() != null) {
                leadRepository.findById(s.getLeadId()).ifPresent(l -> {
                    if (l.getAssignedConsultantId() != null) receiverIds.add(l.getAssignedConsultantId());
                });
            }
            if (receiverIds.isEmpty()) continue;

            try {
                notificationService.sendNotification(NotificationRequest.builder()
                        .notificationType("STUDENT_ATTENDANCE_RISK")
                        .title("⚠️ Cảnh báo học viên có nguy cơ nghỉ học")
                        .content(String.format("Học viên %s (%s): %s. Vui lòng liên hệ hỏi thăm kịp thời!",
                                s.getFullName(), s.getStudentCode(), reason))
                        .referenceType("STUDENT")
                        .referenceId(s.getId())
                        .priority("HIGH")
                        .receiverAccountIds(new ArrayList<>(receiverIds))
                        .extraData(Map.of("studentId", s.getId(), "url", "/admin/students"))
                        .build());
                alertedRiskToday.put(s.getId(), today);
            } catch (Exception ex) {
                log.warn("[AttendanceRiskAlert] Lỗi gửi thông báo cho studentId={}: {}", s.getId(), ex.getMessage());
            }
        }
    }

    @Override
    @Transactional(readOnly = true)
    public StudentResponse getByAccountId(Long accountId) {
        if (accountId == null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "accountId không được để trống");
        }
        Student student = studentRepository.findByUserId(accountId)
                .orElseThrow(() -> new ErrorHandler(
                        HttpStatus.NOT_FOUND, "Không tìm thấy học viên gắn với tài khoản ID: " + accountId));
        return toResponse(student);
    }

    @Override
    @Transactional(readOnly = true)
    public StudentDetailResponse getDetailByAccountId(Long accountId) {
        if (accountId == null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "accountId không được để trống");
        }
        Student student = studentRepository.findByUserId(accountId)
                .orElseThrow(() -> new ErrorHandler(
                        HttpStatus.NOT_FOUND, "Không tìm thấy học viên gắn với tài khoản ID: " + accountId));
        return getDetailById(student.getId());
    }
}
