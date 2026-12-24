package com.ecms_web_application.OC01.service.impl.certificate;

import com.ecms_web_application.OC01.config.SecurityUtils;
import com.ecms_web_application.OC01.dto.request.NotificationRequest;
import com.ecms_web_application.OC01.dto.request.certificate.IssueDocumentRequest;
import com.ecms_web_application.OC01.dto.request.certificate.RevokeDocumentRequest;
import com.ecms_web_application.OC01.dto.request.certificate.SubmitDocumentApprovalRequest;
import com.ecms_web_application.OC01.dto.request.certificate.UpdateDraftDocumentRequest;
import com.ecms_web_application.OC01.dto.request.request.RequestCreateRequest;
import com.ecms_web_application.OC01.dto.response.certificate.DocumentVerificationResponse;
import com.ecms_web_application.OC01.dto.response.certificate.IssuedDocumentResponse;
import com.ecms_web_application.OC01.dto.response.certificate.ScoreImportResult;
import com.ecms_web_application.OC01.dto.response.request.RequestDetailResponse;
import com.ecms_web_application.OC01.entity.Enrollment;
import com.ecms_web_application.OC01.entity.Student;
import com.ecms_web_application.OC01.entity.certificate.CertificateType;
import com.ecms_web_application.OC01.entity.certificate.IssuedDocument;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.enums.CompletionResult;
import com.ecms_web_application.OC01.entity.enums.CourseStatus;
import com.ecms_web_application.OC01.entity.enums.CourseType;
import com.ecms_web_application.OC01.entity.enums.EnrollmentStatus;
import com.ecms_web_application.OC01.entity.enums.RequestStatus;
import com.ecms_web_application.OC01.entity.enums.RequestType;
import com.ecms_web_application.OC01.entity.request.Request;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import com.ecms_web_application.OC01.generic.FileStorageService;
import com.ecms_web_application.OC01.repository.*;
import com.ecms_web_application.OC01.service.AuditLogService;
import com.ecms_web_application.OC01.service.IssuedDocumentService;
import com.ecms_web_application.OC01.service.NotificationService;
import com.ecms_web_application.OC01.service.request.RequestService;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Lazy;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@Slf4j
public class IssuedDocumentServiceImpl implements IssuedDocumentService {

    private final IssuedDocumentRepository issuedDocumentRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final StudentRepository studentRepository;
    private final CourseRepository courseRepository;
    private final CertificateTypeRepository certificateTypeRepository;
    private final RequestRepository requestRepository;
    private final FileStorageService fileStorageService;
    private final DocumentPdfGenerator pdfGenerator;
    private final AuditLogService auditLogService;
    private final NotificationService notificationService;
    private final RequestService requestService;
    private final ObjectMapper objectMapper;

    public IssuedDocumentServiceImpl(
            IssuedDocumentRepository issuedDocumentRepository,
            EnrollmentRepository enrollmentRepository,
            StudentRepository studentRepository,
            CourseRepository courseRepository,
            CertificateTypeRepository certificateTypeRepository,
            RequestRepository requestRepository,
            FileStorageService fileStorageService,
            DocumentPdfGenerator pdfGenerator,
            AuditLogService auditLogService,
            NotificationService notificationService,
            @Lazy RequestService requestService,
            ObjectMapper objectMapper
    ) {
        this.issuedDocumentRepository = issuedDocumentRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.studentRepository = studentRepository;
        this.courseRepository = courseRepository;
        this.certificateTypeRepository = certificateTypeRepository;
        this.requestRepository = requestRepository;
        this.fileStorageService = fileStorageService;
        this.pdfGenerator = pdfGenerator;
        this.auditLogService = auditLogService;
        this.notificationService = notificationService;
        this.requestService = requestService;
        this.objectMapper = objectMapper;
    }

    @Value("${app.frontend-url:http://localhost:5173}")
    private String frontendUrl;

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String VCODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final List<String> ACTIVE_PIPELINE_STATUSES = List.of("DRAFT", "PENDING_APPROVAL", "ISSUED");
    private static final List<String> STUDENT_VISIBLE_STATUSES = List.of("ISSUED", "REVOKED");

    // ============================================================
    // 1. CREATE DRAFT (NHẬP ĐIỂM TRƯỚC KHI XUẤT / DUYỆT)
    // ============================================================
    @Override
    @Transactional
    public IssuedDocumentResponse createDraft(IssueDocumentRequest request) {
        return createDraftInternal(request, false);
    }

    private IssuedDocumentResponse createDraftInternal(
            IssueDocumentRequest request, boolean fromApprovedGradeSnapshot) {
        Enrollment enrollment = enrollmentRepository.findById(request.getEnrollmentId())
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Không tìm thấy bản ghi ghi danh (enrollment)"));

        Course course = courseRepository.findById(enrollment.getCourseId())
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));

        Student student = studentRepository.findById(enrollment.getStudentId())
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Học viên không tồn tại"));

        String kind = resolveDocumentKind(request.getDocumentKind(), course);
        if (fromApprovedGradeSnapshot) {
            if (!"CERTIFICATE".equals(kind) || course.getCertificateTypeId() == null
                    || !isCourseGradeApproved(course.getId())) {
                throw new ErrorHandler(HttpStatus.CONFLICT,
                        "Chỉ được tạo lại bản nháp chứng chỉ từ bảng điểm đã được duyệt");
            }
        } else {
            requireScoreEntryEligible(course, enrollment);
            requireCertificateScoreEditable(course.getId(), "tạo bản nháp điểm chứng chỉ");
        }

        issuedDocumentRepository.findFirstByEnrollmentIdAndDocumentKindAndStatusInOrderByCreatedAtDesc(
                        enrollment.getId(), kind, ACTIVE_PIPELINE_STATUSES)
                .ifPresent(existing -> {
                    throw new ErrorHandler(HttpStatus.CONFLICT,
                            "Đã tồn tại " + kind + " ở trạng thái " + existing.getStatus()
                                    + " cho học viên này (Số hiệu: " + existing.getDocumentNo() + ")");
                });

        CertificateType certType = resolveCertificateType(course, kind);
        Map<String, Object> scores = buildScores(request.getScores(), enrollment);

        String mappedCefrLevel = resolveCefrLevel(certType, scores);
        String cefrLevel = StringUtils.hasText(mappedCefrLevel)
                ? mappedCefrLevel
                : StringUtils.hasText(request.getCefrLevel())
                    ? request.getCefrLevel().trim().toUpperCase(Locale.ROOT) : null;

        String overallResult = StringUtils.hasText(request.getOverallResult())
                ? request.getOverallResult().trim().toUpperCase(Locale.ROOT)
                : resolveOverallResult(enrollment, course, scores);

        LocalDateTime now = LocalDateTime.now();
        String documentNo = generateUniqueDocumentNo(kind, certType);
        String verificationCode = generateUniqueVerificationCode();
        Map<String, Object> snapshotData = buildSnapshotData(student, course, enrollment, certType, now, null);

        IssuedDocument doc = new IssuedDocument();
        doc.setDocumentKind(kind);
        doc.setDocumentNo(documentNo);
        doc.setCertificateTypeId(certType != null ? certType.getId() : null);
        doc.setStudentId(student.getId());
        doc.setEnrollmentId(enrollment.getId());
        doc.setCourseId(course.getId());
        doc.setIssuedAt(now);
        doc.setIssuedBy(SecurityUtils.getCurrentAccountId());
        doc.setStatus("DRAFT");
        doc.setVerificationCode(verificationCode);
        doc.setVerificationHash("DRAFT_PENDING_HASH");
        doc.setSnapshotData(snapshotData);
        doc.setScores(scores);
        doc.setCefrLevel(cefrLevel);
        doc.setOverallResult(overallResult);
        doc.setTemplateHtml(request.getTemplateHtml());
        doc.setTemplateCss(request.getTemplateCss());

        IssuedDocument saved = issuedDocumentRepository.save(doc);
        auditLogService.log("CREATE_DRAFT_DOCUMENT", "ISSUED_DOCUMENT", saved.getId(),
                "Tạo bản nháp " + kind + " (" + documentNo + ") cho học viên " + student.getStudentCode());

        return toResponse(saved, certType, student, course);
    }

    // ============================================================
    // 2. UPDATE DRAFT (CHỈNH SỬA BẢNG ĐIỂM TRƯỚC KHI TRÌNH DUYỆT)
    // ============================================================
    @Override
    @Transactional
    public IssuedDocumentResponse updateDraft(Long id, UpdateDraftDocumentRequest request) {
        IssuedDocument doc = issuedDocumentRepository.findById(id)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Văn bằng không tồn tại"));

        if (!"DRAFT".equalsIgnoreCase(doc.getStatus())) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ được chỉnh sửa điểm khi văn bằng ở trạng thái DRAFT (hiện tại: " + doc.getStatus() + ")");
        }

        Enrollment enrollment = enrollmentRepository.findById(doc.getEnrollmentId())
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Không tìm thấy enrollment"));
        Course course = courseRepository.findById(doc.getCourseId())
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
        requireScoreEntryEligible(course, enrollment);
        requireCertificateScoreEditable(course.getId(), "chỉnh sửa điểm chứng chỉ");
        Student student = studentRepository.findById(doc.getStudentId())
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Học viên không tồn tại"));
        CertificateType certType = doc.getCertificateTypeId() != null
                ? certificateTypeRepository.findById(doc.getCertificateTypeId()).orElse(null)
                : null;

        if (request.getScores() != null && !request.getScores().isEmpty()) {
            Map<String, Object> mergedScores = new LinkedHashMap<>();
            if (doc.getScores() != null) mergedScores.putAll(doc.getScores());
            mergedScores.putAll(request.getScores());
            doc.setScores(mergedScores);
        }

        String mappedCefrLevel = resolveCefrLevel(certType, doc.getScores());
        doc.setCefrLevel(StringUtils.hasText(mappedCefrLevel)
                ? mappedCefrLevel
                : StringUtils.hasText(request.getCefrLevel())
                    ? request.getCefrLevel().trim().toUpperCase(Locale.ROOT) : null);

        if (StringUtils.hasText(request.getOverallResult())) {
            doc.setOverallResult(request.getOverallResult().trim().toUpperCase(Locale.ROOT));
        } else {
            doc.setOverallResult(resolveOverallResult(enrollment, course, doc.getScores()));
        }

        if (request.getTemplateHtml() != null) {
            doc.setTemplateHtml(request.getTemplateHtml());
        }
        if (request.getTemplateCss() != null) {
            doc.setTemplateCss(request.getTemplateCss());
        }

        IssuedDocument saved = issuedDocumentRepository.save(doc);
        auditLogService.log("UPDATE_DRAFT_DOCUMENT", "ISSUED_DOCUMENT", saved.getId(),
                "Cập nhật điểm bản nháp " + saved.getDocumentNo());

        return toResponse(saved, certType, student, course);
    }

    // ============================================================
    // 3. DELETE DRAFT
    // ============================================================
    @Override
    @Transactional
    public void deleteDraft(Long id) {
        IssuedDocument doc = issuedDocumentRepository.findById(id)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Văn bằng không tồn tại"));

        if (!"DRAFT".equalsIgnoreCase(doc.getStatus())) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ được xóa bản nháp ở trạng thái DRAFT (hiện tại: " + doc.getStatus() + ")");
        }

        issuedDocumentRepository.delete(doc);
        auditLogService.log("DELETE_DRAFT_DOCUMENT", "ISSUED_DOCUMENT", id,
                "Xóa bản nháp văn bằng " + doc.getDocumentNo());
    }

    // ============================================================
    // 4. SUBMIT FOR APPROVAL (TẠO REQUEST CERTIFICATE_REQUEST)
    // ============================================================
    @Override
    @Transactional
    public RequestDetailResponse submitForApproval(Long id, SubmitDocumentApprovalRequest request) {
        IssuedDocument doc = issuedDocumentRepository.findById(id)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Văn bằng không tồn tại"));

        if (!"DRAFT".equalsIgnoreCase(doc.getStatus())) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ được gửi duyệt văn bằng đang ở trạng thái DRAFT (hiện tại: " + doc.getStatus() + ")");
        }

        Student student = studentRepository.findById(doc.getStudentId())
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Học viên không tồn tại"));
        Course course = courseRepository.findById(doc.getCourseId())
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
        requireCertificateApprovalPrerequisites(doc, course);

        String defaultTitle = String.format("Phê duyệt cấp %s (%s) — %s (%s)",
                "CERTIFICATE".equals(doc.getDocumentKind()) ? "chứng chỉ" : "bảng điểm",
                doc.getDocumentNo(), student.getFullName(), course.getCode());

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("issuedDocumentId", doc.getId());
        payload.put("documentKind", doc.getDocumentKind());
        payload.put("documentNo", doc.getDocumentNo());
        payload.put("studentId", student.getId());
        payload.put("studentCode", student.getStudentCode());
        payload.put("studentName", student.getFullName());
        payload.put("courseId", course.getId());
        payload.put("courseTitle", course.getTitle());
        payload.put("scores", doc.getScores());
        payload.put("cefrLevel", doc.getCefrLevel());
        payload.put("overallResult", doc.getOverallResult());

        RequestCreateRequest reqDto = new RequestCreateRequest();
        reqDto.setRequestType("CERTIFICATE_REQUEST");
        reqDto.setTargetEntityId(doc.getEnrollmentId());
        reqDto.setTitle(request != null && StringUtils.hasText(request.getTitle())
                ? request.getTitle().trim() : defaultTitle);
        reqDto.setDescription(request != null ? request.getDescription() : null);
        reqDto.setPayload(payload);

        // RequestServiceImpl.create() sẽ gọi CertificateRequestHandler.onCreate()
        // -> tự động chuyển doc.status sang PENDING_APPROVAL
        return requestService.create(reqDto);
    }

    @Override
    @Transactional(readOnly = true)
    public void validateCertificateApprovalPrerequisites(Long documentId, Long enrollmentId, Long courseId) {
        IssuedDocument doc = issuedDocumentRepository.findById(documentId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Văn bằng không tồn tại"));
        if (enrollmentId != null && !enrollmentId.equals(doc.getEnrollmentId())) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Văn bằng không thuộc enrollment được yêu cầu");
        }
        if (courseId != null && !courseId.equals(doc.getCourseId())) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Văn bằng không thuộc khóa học được yêu cầu");
        }
        Course course = courseRepository.findById(doc.getCourseId())
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
        requireCertificateApprovalPrerequisites(doc, course);
    }

    private void requireCertificateApprovalPrerequisites(IssuedDocument doc, Course course) {
        if (!"CERTIFICATE".equalsIgnoreCase(doc.getDocumentKind()) || course.getCertificateTypeId() == null) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Bảng điểm được công bố sau khi xét hoàn thành và không cần gửi duyệt cấp chứng chỉ");
        }
        if (course.getStatus() != CourseStatus.FINISHED) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ gửi duyệt cấp chứng chỉ sau khi khóa học kết thúc");
        }
        if (course.getCourseType() == CourseType.OFFLINE) {
            boolean gradeApproved = requestRepository
                    .findLatestByTargetAndType("COURSE", course.getId(), RequestType.COURSE_GRADE_APPROVAL)
                    .map(request -> request.getStatus() == RequestStatus.APPROVED)
                    .orElse(false);
            if (!gradeApproved) {
                throw new ErrorHandler(HttpStatus.CONFLICT,
                        "Bảng điểm chứng chỉ của khóa chưa được duyệt — hãy duyệt bảng điểm trước khi gửi duyệt cấp chứng chỉ");
            }
        }
    }

    // ============================================================
    // 4b. SUBMIT COURSE CERTIFICATES BATCH FOR APPROVAL
    // ============================================================
    @Override
    @Transactional
    public RequestDetailResponse submitCourseCertificatesForApproval(Long courseId, SubmitDocumentApprovalRequest request) {
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
        if (course.getCertificateTypeId() == null) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Khóa học chỉ cấp bảng điểm; không cần gửi duyệt cấp chứng chỉ");
        }
        if (course.getStatus() != CourseStatus.FINISHED) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Chỉ gửi duyệt cấp chứng chỉ sau khi khóa học kết thúc");
        }
        if (course.getCourseType() == CourseType.OFFLINE) {
            boolean gradeApproved = requestRepository
                    .findLatestByTargetAndType("COURSE", courseId, RequestType.COURSE_GRADE_APPROVAL)
                    .map(r -> r.getStatus() == RequestStatus.APPROVED)
                    .orElse(false);
            if (!gradeApproved) {
                throw new ErrorHandler(HttpStatus.CONFLICT,
                        "Bảng điểm chứng chỉ của khóa chưa được duyệt — hãy duyệt bảng điểm trước khi gửi duyệt cấp chứng chỉ");
            }
        }
        if (requestRepository.existsByRequestTypeAndTargetEntityTypeAndTargetEntityIdAndStatus(
                RequestType.COURSE_CERTIFICATE_APPROVAL, "COURSE", courseId, RequestStatus.PENDING)) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Danh sách cấp chứng chỉ của khóa đang chờ duyệt");
        }

        String kind = resolveDocumentKind(null, course);
        CertificateType certType = course.getCertificateTypeId() != null
                ? certificateTypeRepository.findById(course.getCertificateTypeId()).orElse(null)
                : null;

        List<Enrollment> passedEnrollments = enrollmentRepository.findByCourseIdAndStatus(courseId, EnrollmentStatus.COMPLETED)
                .stream()
                .filter(e -> e.getCompletionResult() == CompletionResult.PASSED)
                .toList();
        if (passedEnrollments.isEmpty()) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Khóa học chưa có học viên hoàn thành (Đạt) để gửi duyệt cấp chứng chỉ");
        }

        Map<Long, Enrollment> passedMap = passedEnrollments.stream()
                .collect(Collectors.toMap(Enrollment::getId, Function.identity()));
        Set<Long> studentIds = passedEnrollments.stream()
                .map(Enrollment::getStudentId).filter(Objects::nonNull).collect(Collectors.toSet());
        Map<Long, Student> studentMap = studentRepository.findAllById(studentIds).stream()
                .collect(Collectors.toMap(Student::getId, Function.identity()));

        List<IssuedDocument> draftsToSubmit = new ArrayList<>();
        for (Enrollment enr : passedEnrollments) {
            issuedDocumentRepository
                    .findFirstByEnrollmentIdAndDocumentKindAndStatusInOrderByCreatedAtDesc(
                            enr.getId(), kind, List.of("DRAFT"))
                    .ifPresent(draftsToSubmit::add);
        }
        if (draftsToSubmit.isEmpty()) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chưa có chứng chỉ bản nháp (DRAFT) nào cho học viên Đạt — hãy tạo bản nháp trước khi gửi duyệt");
        }

        CertificateScoreRuleHelper.ScoreRule scoreRule =
                CertificateScoreRuleHelper.getRule(certType != null ? certType.getCode() : null);
        List<String> scoreColumns = new ArrayList<>();
        String scoreTotalKey = null;
        if (scoreRule != null) {
            scoreRule.columns().forEach(column -> scoreColumns.add(column.key()));
            scoreTotalKey = scoreRule.totalKey();
            if (!scoreColumns.contains(scoreTotalKey)) scoreColumns.add(scoreTotalKey);
        } else {
            for (IssuedDocument doc : draftsToSubmit) {
                if (doc.getScores() == null) continue;
                for (String key : doc.getScores().keySet()) {
                    if (!scoreColumns.contains(key)) scoreColumns.add(key);
                }
            }
            for (String candidate : List.of("certificateScore", "total", "TOTAL", "overall", "OVERALL")) {
                if (scoreColumns.contains(candidate)) {
                    scoreTotalKey = candidate;
                    break;
                }
            }
        }

        List<Map<String, Object>> items = new ArrayList<>();
        List<Long> issuedDocumentIds = new ArrayList<>();
        for (IssuedDocument doc : draftsToSubmit) {
            Enrollment enr = passedMap.get(doc.getEnrollmentId());
            Student st = enr != null ? studentMap.get(enr.getStudentId()) : null;
            issuedDocumentIds.add(doc.getId());
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("issuedDocumentId", doc.getId());
            item.put("documentNo", doc.getDocumentNo());
            item.put("documentKind", doc.getDocumentKind());
            item.put("enrollmentId", doc.getEnrollmentId());
            item.put("studentId", doc.getStudentId());
            item.put("studentCode", st != null ? st.getStudentCode() : null);
            item.put("studentName", st != null ? st.getFullName() : null);
            item.put("scores", doc.getScores());
            String mappedCefr = resolveCefrLevel(certType, doc.getScores());
            if (StringUtils.hasText(mappedCefr)) {
                doc.setCefrLevel(mappedCefr);
                issuedDocumentRepository.save(doc);
            }
            item.put("cefrLevel", StringUtils.hasText(mappedCefr) ? mappedCefr : doc.getCefrLevel());
            item.put("overallResult", doc.getOverallResult());
            items.add(item);
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("courseId", course.getId());
        payload.put("courseCode", course.getCode());
        payload.put("courseTitle", course.getTitle());
        payload.put("certificateTypeName", certType != null ? certType.getName() : null);
        payload.put("cefrMapping", certType != null ? certType.getCefrMapping() : List.of());
        payload.put("scoreColumns", scoreColumns);
        payload.put("scoreTotalKey", scoreTotalKey);
        payload.put("documentKind", kind);
        payload.put("totalCount", items.size());
        payload.put("issuedDocumentIds", issuedDocumentIds);
        payload.put("items", items);

        String approvalTitle = "CERTIFICATE".equals(kind)
                ? "Phê duyệt danh sách cấp chứng chỉ"
                : "Phê duyệt danh sách bảng điểm";
        String defaultTitle = String.format("%s (%d học viên) — %s",
                approvalTitle, items.size(), course.getCode());

        RequestCreateRequest reqDto = new RequestCreateRequest();
        reqDto.setRequestType(RequestType.COURSE_CERTIFICATE_APPROVAL.name());
        reqDto.setTargetEntityId(courseId);
        reqDto.setTitle(request != null && StringUtils.hasText(request.getTitle())
                ? request.getTitle().trim() : defaultTitle);
        reqDto.setDescription(request != null ? request.getDescription() : null);
        reqDto.setPayload(payload);

        return requestService.create(reqDto);
    }

    // ============================================================
    // 5. PUBLISH DOCUMENT (CHỐT PHÁT HÀNH & XUẤT PDF)
    // ============================================================
    @Override
    @Transactional
    public IssuedDocumentResponse publishDocument(Long id) {
        IssuedDocument doc = issuedDocumentRepository.findById(id)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Văn bằng không tồn tại"));

        if ("CERTIFICATE".equalsIgnoreCase(doc.getDocumentKind())) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chứng chỉ chỉ được phát hành sau khi yêu cầu duyệt cấp chứng chỉ được phê duyệt");
        }
        if ("TRANSCRIPT".equalsIgnoreCase(doc.getDocumentKind())) {
            Enrollment enrollment = enrollmentRepository.findById(doc.getEnrollmentId())
                    .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Không tìm thấy enrollment"));
            if (enrollment.getStatus() != EnrollmentStatus.COMPLETED) {
                throw new ErrorHandler(HttpStatus.CONFLICT,
                        "Bảng điểm chỉ được công bố sau khi xét hoàn thành học viên");
            }
        }

        if (!"DRAFT".equalsIgnoreCase(doc.getStatus()) && !"PENDING_APPROVAL".equalsIgnoreCase(doc.getStatus())) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ có thể phát hành văn bằng ở trạng thái DRAFT hoặc PENDING_APPROVAL (hiện tại: " + doc.getStatus() + ")");
        }

        Long actorId = SecurityUtils.getCurrentAccountId();
        IssuedDocument published = finalizeAndRenderPdf(doc, actorId);

        CertificateType certType = published.getCertificateTypeId() != null
                ? certificateTypeRepository.findById(published.getCertificateTypeId()).orElse(null)
                : null;
        Student student = studentRepository.findById(published.getStudentId()).orElse(null);
        Course course = courseRepository.findById(published.getCourseId()).orElse(null);

        return toResponse(published, certType, student, course);
    }

    // ============================================================
    // 6. ISSUE DOCUMENT DIRECTLY (1 BƯỚC TỪ ENROLLMENT -> ISSUED)
    // ============================================================
    @Override
    @Transactional
    public IssuedDocumentResponse issueDocument(IssueDocumentRequest request) {
        Enrollment enrollment = enrollmentRepository.findById(request.getEnrollmentId())
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Không tìm thấy enrollment"));
        Course course = courseRepository.findById(enrollment.getCourseId())
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
        if ("CERTIFICATE".equals(resolveDocumentKind(request.getDocumentKind(), course))) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chứng chỉ phải được gửi duyệt và phê duyệt trước khi phát hành");
        }
        IssuedDocumentResponse draft = createDraft(request);
        return publishDocument(draft.getId());
    }

    // ============================================================
    // 7. ISSUE BULK FOR COURSE (CÓ TÙY CHỌN NHẬP NHÁP HÀNG LOẠT HOẶC XUẤT NGAY)
    // ============================================================
    @Override
    @Transactional
    public List<IssuedDocumentResponse> issueBulkForCourse(Long courseId, String documentKind, boolean asDraft) {
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));

        String kind = resolveDocumentKind(documentKind, course);
        CertificateType certType = resolveCertificateType(course, kind);
        if ("CERTIFICATE".equals(kind) && !asDraft) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chứng chỉ phải được gửi duyệt và phê duyệt trước khi phát hành");
        }
        boolean fromApprovedGradeSnapshot = "CERTIFICATE".equals(kind)
                && asDraft && isCourseGradeApproved(courseId);
        Map<Long, Map<String, Object>> approvedScores = fromApprovedGradeSnapshot
                ? loadApprovedCertificateScores(courseId) : Map.of();
        if (!fromApprovedGradeSnapshot) {
            requireCertificateScoreEditable(courseId, "nhập điểm chứng chỉ từ Excel");
        }
        List<Enrollment> enrollments = enrollmentRepository.findByCourseIdAndStatus(courseId, EnrollmentStatus.COMPLETED);

        List<IssuedDocumentResponse> results = new ArrayList<>();
        for (Enrollment e : enrollments) {
            if ("CERTIFICATE".equals(kind) && e.getCompletionResult() != CompletionResult.PASSED) {
                continue;
            }
            Optional<IssuedDocument> existingOpt = issuedDocumentRepository
                    .findFirstByEnrollmentIdAndDocumentKindAndStatusInOrderByCreatedAtDesc(
                            e.getId(), kind, ACTIVE_PIPELINE_STATUSES);
            if (existingOpt.isPresent()) {
                IssuedDocument existing = existingOpt.get();
                if (asDraft && "DRAFT".equalsIgnoreCase(existing.getStatus())) {
                    Student st = studentRepository.findById(existing.getStudentId()).orElse(null);
                    results.add(toResponse(existing, certType, st, course));
                } else if (!asDraft && "DRAFT".equalsIgnoreCase(existing.getStatus())) {
                    results.add(publishDocument(existing.getId()));
                }
                continue;
            }

            // Transcript scores are recorded on the draft before completion; never publish a fabricated zero score.
            if ("TRANSCRIPT".equals(kind) && !asDraft) continue;

            IssueDocumentRequest req = new IssueDocumentRequest();
            req.setEnrollmentId(e.getId());
            req.setDocumentKind(kind);
            Map<String, Object> approvedScore = null;
            if (fromApprovedGradeSnapshot) {
                approvedScore = approvedScores.get(e.getId());
                if (approvedScore == null) {
                    throw new ErrorHandler(HttpStatus.CONFLICT,
                            "Không tìm thấy điểm đã duyệt trong bảng điểm của học viên #" + e.getId());
                }
                req.setScores(approvedScore);
            }
            try {
                if (fromApprovedGradeSnapshot) {
                    results.add(createDraftInternal(req, true));
                } else {
                    results.add(asDraft ? createDraft(req) : issueDocument(req));
                }
            } catch (Exception ex) {
                log.warn("[IssuedDocument] Bỏ qua enrollmentId={} khi xử lý hàng loạt: {}", e.getId(), ex.getMessage());
            }
        }
        return results;
    }

    private boolean isCourseGradeApproved(Long courseId) {
        return requestRepository
                .findLatestByTargetAndType("COURSE", courseId, RequestType.COURSE_GRADE_APPROVAL)
                .map(request -> request.getStatus() == RequestStatus.APPROVED)
                .orElse(false);
    }

    private Map<Long, Map<String, Object>> loadApprovedCertificateScores(Long courseId) {
        Request approval = requestRepository
                .findLatestByTargetAndType("COURSE", courseId, RequestType.COURSE_GRADE_APPROVAL)
                .filter(request -> request.getStatus() == RequestStatus.APPROVED)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.CONFLICT,
                        "Bảng điểm chứng chỉ chưa được duyệt"));
        Map<String, Object> snapshot = approval.getResponseData() != null
                ? approval.getResponseData() : approval.getPayload();
        Object rawGrades = snapshot != null && snapshot.get("grades") != null
                ? snapshot.get("grades")
                : approval.getPayload() != null ? approval.getPayload().get("grades") : null;
        if (!(rawGrades instanceof List<?> rows)) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Không tìm thấy danh sách điểm trong bảng điểm đã duyệt");
        }

        Map<Long, Map<String, Object>> scores = new HashMap<>();
        for (Object rawRow : rows) {
            if (!(rawRow instanceof Map<?, ?> row)) continue;
            Long enrollmentId = toLongValue(row.get("enrollmentId"));
            Object rawScore = row.get("certificateScore");
            BigDecimal score = toBigDecimalValue(rawScore);
            if (enrollmentId != null && score != null) {
                Map<String, Object> detailScores = new LinkedHashMap<>();
                if (row.get("scores") instanceof Map<?, ?> rowScores) {
                    rowScores.forEach((key, value) -> {
                        if (key != null && value != null) detailScores.put(String.valueOf(key), value);
                    });
                }
                boolean containsTotal = List.of("certificateScore", "TOTAL", "total", "overall", "OVERALL")
                        .stream().anyMatch(detailScores::containsKey);
                if (!containsTotal) detailScores.put("certificateScore", score);
                scores.put(enrollmentId, detailScores);
            }
        }
        return scores;
    }

    private Long toLongValue(Object value) {
        if (value instanceof Number number) return number.longValue();
        if (value instanceof String text && !text.isBlank()) {
            try {
                return Long.parseLong(text.trim());
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    private BigDecimal toBigDecimalValue(Object value) {
        if (value instanceof BigDecimal decimal) return decimal;
        if (value instanceof Number number) return new BigDecimal(number.toString());
        if (value instanceof String text && !text.isBlank()) {
            try {
                return new BigDecimal(text.trim());
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    @Override
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void publishTranscriptForCompletedEnrollment(Long enrollmentId) {
        Enrollment enrollment = enrollmentRepository.findById(enrollmentId).orElse(null);
        if (enrollment == null || enrollment.getStatus() != EnrollmentStatus.COMPLETED) return;

        Course course = courseRepository.findById(enrollment.getCourseId()).orElse(null);
        if (course == null || course.getCertificateTypeId() != null) return;

        IssuedDocument transcript = issuedDocumentRepository
                .findFirstByEnrollmentIdAndDocumentKindAndStatusInOrderByCreatedAtDesc(
                        enrollmentId, "TRANSCRIPT", List.of("DRAFT", "ISSUED"))
                .orElse(null);
        if (transcript == null || "ISSUED".equalsIgnoreCase(transcript.getStatus())) return;

        finalizeAndRenderPdf(transcript, enrollment.getCompletedBy());
    }

    // ============================================================
    // 8. REVOKE DOCUMENT
    // ============================================================
    @Override
    @Transactional
    public IssuedDocumentResponse revokeDocument(Long id, RevokeDocumentRequest request) {
        IssuedDocument doc = issuedDocumentRepository.findById(id)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Văn bằng không tồn tại"));

        if (!"ISSUED".equalsIgnoreCase(doc.getStatus())) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ được thu hồi văn bằng đang ở trạng thái ISSUED (hiện tại: " + doc.getStatus() + ")");
        }

        Long actorId = SecurityUtils.getCurrentAccountId();
        doc.setStatus("REVOKED");
        doc.setRevokedAt(LocalDateTime.now());
        doc.setRevokedReason(request.getReason().trim());
        doc.setRevokedBy(actorId);

        IssuedDocument saved = issuedDocumentRepository.save(doc);
        auditLogService.log("REVOKE_DOCUMENT", "ISSUED_DOCUMENT", saved.getId(),
                "Thu hồi văn bằng " + saved.getDocumentNo() + ": " + request.getReason().trim());

        Student student = studentRepository.findById(saved.getStudentId()).orElse(null);
        Course course = courseRepository.findById(saved.getCourseId()).orElse(null);
        CertificateType certType = saved.getCertificateTypeId() != null
                ? certificateTypeRepository.findById(saved.getCertificateTypeId()).orElse(null)
                : null;
        notifyStudentDocumentRevoked(student, course, saved, request.getReason().trim(), actorId);
        notifyInstructorDocumentRevoked(course, student, saved, request.getReason().trim(), actorId);

        return toResponse(saved, certType, student, course);
    }

    private void notifyStudentDocumentRevoked(Student student, Course course, IssuedDocument doc,
            String reason, Long actorId) {
        if (student == null || student.getUserId() == null) return;
        try {
            String kind = "CERTIFICATE".equalsIgnoreCase(doc.getDocumentKind()) ? "chứng chỉ" : "bảng điểm";
            String courseTitle = course != null ? course.getTitle() : "khóa học #" + doc.getCourseId();
            Map<String, Object> extra = new LinkedHashMap<>();
            extra.put("issuedDocumentId", doc.getId());
            extra.put("documentId", doc.getId());
            extra.put("documentNo", doc.getDocumentNo());
            extra.put("courseId", doc.getCourseId());
            extra.put("reason", reason);
            notificationService.sendNotification(NotificationRequest.builder()
                    .senderAccountId(actorId)
                    .receiverAccountIds(List.of(student.getUserId()))
                    .notificationType("ISSUED_DOCUMENT_REVOKED")
                    .title("Văn bằng đã được thu hồi")
                    .content(String.format("%s %s của khóa học '%s' đã được thu hồi. Lý do: %s",
                            kind, doc.getDocumentNo(), courseTitle, reason))
                    .referenceType("ISSUED_DOCUMENT")
                    .referenceId(doc.getId())
                    .priority("HIGH")
                    .extraData(extra)
                    .build());
        } catch (Exception ex) {
            log.warn("[IssuedDocument] Không thể thông báo thu hồi văn bằng {} cho học viên: {}",
                    doc.getId(), ex.getMessage());
        }
    }

    private void notifyInstructorDocumentRevoked(Course course, Student student, IssuedDocument doc,
            String reason, Long actorId) {
        if (course == null || course.getTeacher() == null || course.getTeacher().getId() == null) return;
        try {
            String kind = "CERTIFICATE".equalsIgnoreCase(doc.getDocumentKind()) ? "chứng chỉ" : "bảng điểm";
            String studentName = student != null ? student.getFullName() : "học viên";
            Map<String, Object> extra = new LinkedHashMap<>();
            extra.put("issuedDocumentId", doc.getId());
            extra.put("documentId", doc.getId());
            extra.put("documentNo", doc.getDocumentNo());
            extra.put("courseId", course.getId());
            extra.put("studentId", doc.getStudentId());
            extra.put("studentName", studentName);
            extra.put("reason", reason);
            extra.put("targetUrl", "/instructor/courses/" + course.getId()
                    + "/edit?tab=certificates&revokedDocumentId=" + doc.getId());
            notificationService.sendNotification(NotificationRequest.builder()
                    .senderAccountId(actorId)
                    .receiverAccountIds(List.of(course.getTeacher().getId()))
                    .notificationType("ISSUED_DOCUMENT_REVOKED")
                    .title("Chứng chỉ học viên đã bị thu hồi")
                    .content(String.format("%s %s của học viên %s trong khóa học '%s' đã được thu hồi. Lý do: %s",
                            kind, doc.getDocumentNo(), studentName, course.getTitle(), reason))
                    .referenceType("ISSUED_DOCUMENT")
                    .referenceId(doc.getId())
                    .priority("HIGH")
                    .extraData(extra)
                    .build());
        } catch (Exception ex) {
            log.warn("[IssuedDocument] Không thể thông báo thu hồi văn bằng {} cho giảng viên khóa {}: {}",
                    doc.getId(), course.getId(), ex.getMessage());
        }
    }

    // ============================================================
    // 9. CALLBACK HOOKS TỪ CERTIFICATE_REQUEST HANDLER
    // ============================================================
    @Override
    @Transactional
    public void markPendingApprovalFromRequest(Long documentId, Long enrollmentId, String documentKind) {
        IssuedDocument doc = findTargetDocumentForRequest(documentId, enrollmentId, documentKind);
        if (!"CERTIFICATE".equalsIgnoreCase(doc.getDocumentKind())) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Bảng điểm được công bố sau khi xét hoàn thành và không cần gửi duyệt cấp chứng chỉ");
        }
        if (!"DRAFT".equalsIgnoreCase(doc.getStatus())) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Văn bằng phải ở trạng thái DRAFT mới có thể trình duyệt (hiện tại: " + doc.getStatus() + ")");
        }
        doc.setStatus("PENDING_APPROVAL");
        issuedDocumentRepository.save(doc);
    }

    @Override
    @Transactional
    public void approveAndPublishFromRequest(Long documentId, Long enrollmentId, String documentKind, Long reviewerId) {
        IssuedDocument doc = findTargetDocumentForRequest(documentId, enrollmentId, documentKind);
        if (!"CERTIFICATE".equalsIgnoreCase(doc.getDocumentKind())) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Bảng điểm không đi qua bước duyệt cấp chứng chỉ");
        }
        Course course = courseRepository.findById(doc.getCourseId())
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
        requireCertificateApprovalPrerequisites(doc, course);
        if (!"PENDING_APPROVAL".equalsIgnoreCase(doc.getStatus()) && !"DRAFT".equalsIgnoreCase(doc.getStatus())) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Trạng thái văn bằng không hợp lệ để duyệt phát hành: " + doc.getStatus());
        }
        finalizeAndRenderPdf(doc, reviewerId);
    }

    @Override
    @Transactional
    public void returnToDraftFromRequest(Long documentId, Long enrollmentId, String documentKind) {
        IssuedDocument doc = findTargetDocumentForRequest(documentId, enrollmentId, documentKind);
        if ("PENDING_APPROVAL".equalsIgnoreCase(doc.getStatus())) {
            doc.setStatus("DRAFT");
            issuedDocumentRepository.save(doc);
        }
    }

    private IssuedDocument findTargetDocumentForRequest(Long documentId, Long enrollmentId, String documentKind) {
        if (documentId != null) {
            return issuedDocumentRepository.findById(documentId)
                    .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Văn bằng không tồn tại"));
        }
        if (enrollmentId == null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Thiếu enrollmentId hoặc issuedDocumentId");
        }
        Enrollment enrollment = enrollmentRepository.findById(enrollmentId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Enrollment không tồn tại"));
        Course course = courseRepository.findById(enrollment.getCourseId())
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
        String kind = resolveDocumentKind(documentKind, course);

        return issuedDocumentRepository
                .findFirstByEnrollmentIdAndDocumentKindAndStatusInOrderByCreatedAtDesc(
                        enrollmentId, kind, List.of("DRAFT", "PENDING_APPROVAL"))
                .orElseGet(() -> {
                    IssueDocumentRequest req = new IssueDocumentRequest();
                    req.setEnrollmentId(enrollmentId);
                    req.setDocumentKind(kind);
                    IssuedDocumentResponse created = createDraft(req);
                    return issuedDocumentRepository.findById(created.getId()).orElseThrow();
                });
    }

    // ============================================================
    // 10. QUERIES & DOWNLOAD & PUBLIC VERIFICATION
    // ============================================================
    @Override
    @Transactional(readOnly = true)
    public IssuedDocumentResponse getById(Long id) {
        IssuedDocument doc = issuedDocumentRepository.findById(id)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Văn bằng không tồn tại"));
        return enrichAndMap(doc);
    }

    @Override
    @Transactional(readOnly = true)
    public List<IssuedDocumentResponse> getByCourse(Long courseId, String documentKind, String status) {
        List<IssuedDocument> list;
        if (StringUtils.hasText(status)) {
            list = issuedDocumentRepository.findByCourseIdAndStatusOrderByCreatedAtDesc(
                    courseId, status.trim().toUpperCase(Locale.ROOT));
            if (StringUtils.hasText(documentKind)) {
                String k = documentKind.trim().toUpperCase(Locale.ROOT);
                list = list.stream().filter(d -> k.equalsIgnoreCase(d.getDocumentKind())).toList();
            }
        } else if (StringUtils.hasText(documentKind)) {
            list = issuedDocumentRepository.findByCourseIdAndDocumentKindOrderByCreatedAtDesc(
                    courseId, documentKind.trim().toUpperCase(Locale.ROOT));
        } else {
            list = issuedDocumentRepository.findByCourseIdOrderByCreatedAtDesc(courseId);
        }
        return list.stream().map(this::enrichAndMap).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<IssuedDocumentResponse> getByStudent(Long studentId) {
        return issuedDocumentRepository.findByStudentIdOrderByCreatedAtDesc(studentId)
                .stream().map(this::enrichAndMap).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<IssuedDocumentResponse> getMyDocuments() {
        Long accountId = SecurityUtils.requireCurrentAccountId();
        Student student = studentRepository.findByUserId(accountId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Không tìm thấy hồ sơ học viên gắn với tài khoản này"));
        // Học viên chỉ nhìn thấy văn bằng đã ISSUED hoặc REVOKED (ẩn DRAFT & PENDING_APPROVAL)
        return issuedDocumentRepository
                .findByStudentIdAndStatusInOrderByIssuedAtDesc(student.getId(), STUDENT_VISIBLE_STATUSES)
                .stream().map(this::enrichAndMap).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public Resource downloadPdf(Long id) {
        IssuedDocument doc = issuedDocumentRepository.findById(id)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Văn bằng không tồn tại"));

        if (!"ISSUED".equalsIgnoreCase(doc.getStatus()) && !"REVOKED".equalsIgnoreCase(doc.getStatus())) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "Văn bằng chưa được phát hành chính thức nên chưa có file PDF");
        }

        if (SecurityUtils.hasRole("STUDENT")
                && !SecurityUtils.hasRole("ADMIN")
                && !SecurityUtils.hasRole("ACADEMIC_ADMIN")
                && !SecurityUtils.hasRole("STAFF")) {
            Long accountId = SecurityUtils.requireCurrentAccountId();
            Student student = studentRepository.findByUserId(accountId)
                    .orElseThrow(() -> new ErrorHandler(HttpStatus.FORBIDDEN, "Bạn không có quyền tải văn bằng này"));
            if (!Objects.equals(student.getId(), doc.getStudentId())) {
                throw new ErrorHandler(HttpStatus.FORBIDDEN, "Bạn không có quyền tải văn bằng của học viên khác");
            }
        }

        if (!StringUtils.hasText(doc.getPdfUrl())) {
            throw new ErrorHandler(HttpStatus.NOT_FOUND, "Văn bằng chưa có file PDF");
        }

        return fileStorageService.loadPrivateAsResource(doc.getPdfUrl());
    }

    @Override
    @Transactional(readOnly = true)
    public DocumentVerificationResponse verifyPublic(String verificationCode) {
        if (!StringUtils.hasText(verificationCode)) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Mã xác thực không được để trống");
        }

        IssuedDocument doc = issuedDocumentRepository
                .findByVerificationCode(verificationCode.trim().toUpperCase(Locale.ROOT))
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Không tìm thấy văn bằng với mã xác thực này"));

        if (!"ISSUED".equalsIgnoreCase(doc.getStatus()) && !"REVOKED".equalsIgnoreCase(doc.getStatus())) {
            throw new ErrorHandler(HttpStatus.NOT_FOUND, "Văn bằng này chưa được phát hành chính thức");
        }

        Map<String, Object> snap = doc.getSnapshotData() != null ? doc.getSnapshotData() : Map.of();
        boolean isExpired = doc.getExpiresAt() != null && doc.getExpiresAt().isBefore(LocalDateTime.now());
        boolean isRevoked = "REVOKED".equalsIgnoreCase(doc.getStatus());

        String expectedHash = computeVerificationHash(
                doc.getDocumentNo(), doc.getVerificationCode(),
                doc.getStudentId(), doc.getCourseId(),
                doc.getScores(), doc.getIssuedAt()
        );
        boolean integrityOk = Objects.equals(expectedHash, doc.getVerificationHash());

        return DocumentVerificationResponse.builder()
                .valid(!isRevoked && !isExpired && integrityOk)
                .status(doc.getStatus())
                .documentKind(doc.getDocumentKind())
                .documentNo(doc.getDocumentNo())
                .verificationCode(doc.getVerificationCode())
                .studentName(str(snap.get("studentName")))
                .studentCode(str(snap.get("studentCode")))
                .courseTitle(str(snap.get("courseTitle")))
                .courseCode(str(snap.get("courseCode")))
                .certificateTypeName(str(snap.get("certificateTypeName")))
                .issuerName(str(snap.get("issuerName")))
                .scores(doc.getScores())
                .cefrLevel(doc.getCefrLevel())
                .overallResult(doc.getOverallResult())
                .issuedAt(doc.getIssuedAt())
                .expiresAt(doc.getExpiresAt())
                .expired(isExpired)
                .revokedAt(doc.getRevokedAt())
                .revokedReason(doc.getRevokedReason())
                .integrityVerified(integrityOk)
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public byte[] previewPdf(Long id) {
        IssuedDocument doc = issuedDocumentRepository.findById(id)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Văn bằng không tồn tại"));

        Enrollment enrollment = enrollmentRepository.findById(doc.getEnrollmentId())
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Không tìm thấy enrollment"));
        Course course = courseRepository.findById(doc.getCourseId())
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
        Student student = studentRepository.findById(doc.getStudentId())
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Học viên không tồn tại"));
        CertificateType certType = doc.getCertificateTypeId() != null
                ? certificateTypeRepository.findById(doc.getCertificateTypeId()).orElse(null)
                : null;

        String mappedCefrLevel = resolveCefrLevel(certType, doc.getScores());
        String cefrLevel = StringUtils.hasText(mappedCefrLevel) ? mappedCefrLevel : doc.getCefrLevel();

        LocalDateTime now = LocalDateTime.now();
        LocalDateTime issuedAt = doc.getIssuedAt() != null ? doc.getIssuedAt() : now;
        LocalDateTime expiresAt = doc.getExpiresAt() != null ? doc.getExpiresAt()
                : (certType != null && certType.getValidityMonths() != null && certType.getValidityMonths() > 0
                    ? issuedAt.plusMonths(certType.getValidityMonths())
                    : null);

        String verificationUrl = buildVerificationUrl(doc.getVerificationCode());
        Map<String, Object> snapshotData = (doc.getSnapshotData() != null && !doc.getSnapshotData().isEmpty())
                ? doc.getSnapshotData()
                : buildSnapshotData(student, course, enrollment, certType, issuedAt, expiresAt);

        return pdfGenerator.generatePdf(
                doc.getDocumentKind(), doc.getDocumentNo(),
                doc.getVerificationCode(), verificationUrl,
                snapshotData, doc.getScores(),
                cefrLevel, doc.getOverallResult(),
                issuedAt, expiresAt, doc.getTemplateHtml(), doc.getTemplateCss()
        );
    }

    // ============================================================
    // CORE FINALIZE & RENDER PDF HELPER
    // ============================================================
    private IssuedDocument finalizeAndRenderPdf(IssuedDocument doc, Long actorId) {
        Enrollment enrollment = enrollmentRepository.findById(doc.getEnrollmentId())
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Không tìm thấy enrollment"));
        Course course = courseRepository.findById(doc.getCourseId())
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
        Student student = studentRepository.findById(doc.getStudentId())
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Học viên không tồn tại"));
        CertificateType certType = doc.getCertificateTypeId() != null
                ? certificateTypeRepository.findById(doc.getCertificateTypeId()).orElse(null)
                : null;

        String mappedCefrLevel = resolveCefrLevel(certType, doc.getScores());
        if (StringUtils.hasText(mappedCefrLevel)) {
            doc.setCefrLevel(mappedCefrLevel);
        }

        if ("CERTIFICATE".equalsIgnoreCase(doc.getDocumentKind())) {
            validateCertificateEligibility(enrollment, course, doc.getScores());
        }

        LocalDateTime now = LocalDateTime.now();
        LocalDateTime expiresAt = (certType != null && certType.getValidityMonths() != null && certType.getValidityMonths() > 0)
                ? now.plusMonths(certType.getValidityMonths())
                : null;

        String verificationUrl = buildVerificationUrl(doc.getVerificationCode());
        Map<String, Object> snapshotData = buildSnapshotData(student, course, enrollment, certType, now, expiresAt);
        String verificationHash = computeVerificationHash(
                doc.getDocumentNo(), doc.getVerificationCode(),
                student.getId(), course.getId(), doc.getScores(), now
        );

        byte[] pdfBytes = pdfGenerator.generatePdf(
                doc.getDocumentKind(), doc.getDocumentNo(),
                doc.getVerificationCode(), verificationUrl,
                snapshotData, doc.getScores(),
                doc.getCefrLevel(), doc.getOverallResult(),
                now, expiresAt, doc.getTemplateHtml(), doc.getTemplateCss()
        );

        String storedPdfPath;
        try {
            storedPdfPath = fileStorageService.storePrivateBytes(
                    pdfBytes, "certificates/course-" + course.getId(), ".pdf");
        } catch (Exception e) {
            throw new ErrorHandler(HttpStatus.INTERNAL_SERVER_ERROR, "Lỗi lưu file PDF văn bằng: " + e.getMessage());
        }

        doc.setIssuedAt(now);
        doc.setIssuedBy(actorId);
        doc.setExpiresAt(expiresAt);
        doc.setStatus("ISSUED");
        doc.setPdfUrl(storedPdfPath);
        doc.setVerificationHash(verificationHash);
        doc.setSnapshotData(snapshotData);

        IssuedDocument saved = issuedDocumentRepository.save(doc);
        auditLogService.log("ISSUE_DOCUMENT", "ISSUED_DOCUMENT", saved.getId(),
                "Phát hành chính thức " + saved.getDocumentKind() + " số hiệu " + saved.getDocumentNo());

        notifyStudentDocumentIssued(student, course, saved);
        return saved;
    }

    // ============================================================
    // OTHER PRIVATE HELPERS
    // ============================================================
    private String resolveDocumentKind(String requestedKind, Course course) {
        if (StringUtils.hasText(requestedKind)) {
            String normalized = requestedKind.trim().toUpperCase(Locale.ROOT);
            if (!normalized.equals("CERTIFICATE") && !normalized.equals("TRANSCRIPT")) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST, "documentKind chỉ chấp nhận CERTIFICATE hoặc TRANSCRIPT");
            }
            return normalized;
        }
        return course.getCertificateTypeId() != null ? "CERTIFICATE" : "TRANSCRIPT";
    }

    private CertificateType resolveCertificateType(Course course, String kind) {
        CertificateType certType = null;
        if (course.getCertificateTypeId() != null) {
            certType = certificateTypeRepository.findById(course.getCertificateTypeId())
                    .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Loại chứng chỉ gắn với khóa học không tồn tại"));
        }
        if ("CERTIFICATE".equals(kind) && certType == null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "Khóa học này chưa cấu hình loại chứng chỉ nên không thể tạo CERTIFICATE");
        }
        return certType;
    }

    private void requireCertificateScoreEditable(Long courseId, String action) {
        boolean hasCertificateType = courseRepository.findById(courseId)
                .map(course -> course.getCertificateTypeId() != null)
                .orElse(false);
        if (!hasCertificateType) return;

        Optional<Request> latest = requestRepository.findLatestByTargetAndType(
                "COURSE", courseId, RequestType.COURSE_GRADE_APPROVAL);
        if (latest.isPresent()) {
            RequestStatus status = latest.get().getStatus();
            if (status == RequestStatus.PENDING) {
                throw new ErrorHandler(HttpStatus.CONFLICT,
                        "Bảng điểm chứng chỉ đang chờ duyệt — hãy thu hồi yêu cầu duyệt trước khi " + action);
            }
            if (status == RequestStatus.APPROVED) {
                throw new ErrorHandler(HttpStatus.CONFLICT,
                        "Bảng điểm chứng chỉ đã được duyệt — ADMIN cần mở lại bảng điểm trước khi " + action);
            }
        }
    }

    private void requireScoreEntryEligible(Course course, Enrollment enrollment) {
        requireScoreEntryCourse(course);
        if (enrollment.getStatus() != EnrollmentStatus.ACTIVE) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ nhập điểm cho học viên đang học (ACTIVE); trạng thái hiện tại: "
                            + enrollment.getStatus());
        }
    }

    private void requireScoreEntryCourse(Course course) {
        if (course.getStatus() != CourseStatus.ONGOING && course.getStatus() != CourseStatus.FINISHED) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ nhập điểm khi khóa học đang diễn ra (ONGOING) hoặc đã kết thúc (FINISHED)");
        }
    }

    private Map<String, Object> buildScores(Map<String, Object> customScores, Enrollment enrollment) {
        Map<String, Object> result = new LinkedHashMap<>();
        if (customScores != null && !customScores.isEmpty()) {
            result.putAll(customScores);
        }
        if (result.isEmpty()) {
            result.put("certificateScore", 0);
        }
        return result;
    }

    private String resolveOverallResult(Enrollment enrollment, Course course, Map<String, Object> scores) {
        if (enrollment.getCompletionResult() != null) {
            return enrollment.getCompletionResult().name();
        }
        Map<String, Object> config = course.getCertificateConfig();
        if (config != null && config.get("minPassingScore") instanceof Number minPassing) {
            double actual = extractMainScore(scores, enrollment);
            return actual >= minPassing.doubleValue() ? "PASSED" : "FAILED";
        }
        return "PASSED";
    }

    private void validateCertificateEligibility(Enrollment enrollment, Course course, Map<String, Object> scores) {
        if (enrollment.getStatus() != EnrollmentStatus.COMPLETED) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "Học viên chưa hoàn thành khóa học (trạng thái hiện tại: " + enrollment.getStatus() + ")");
        }
        if (enrollment.getCompletionResult() == CompletionResult.FAILED) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "Học viên có kết quả FAILED nên không đủ điều kiện cấp chứng chỉ");
        }

        Map<String, Object> config = course.getCertificateConfig();
        if (config == null || config.isEmpty()) return;

        Object minPassingRaw = config.get("minPassingScore");
        if (minPassingRaw instanceof Number minPassing) {
            double actualScore = extractMainScore(scores, enrollment);
            if (actualScore < minPassing.doubleValue()) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                        String.format("Điểm học viên (%.2f) chưa đạt ngưỡng tối thiểu của khóa học (%.2f)",
                                actualScore, minPassing.doubleValue()));
            }
        }
    }

    private double extractMainScore(Map<String, Object> scores, Enrollment enrollment) {
        if (scores != null) {
            for (String key : List.of("certificateScore", "TOTAL", "total", "overall", "OVERALL")) {
                Object val = scores.get(key);
                if (val instanceof Number num) {
                    return num.doubleValue();
                }
            }
        }
        return 0.0;
    }

    private String resolveCefrLevel(CertificateType certType, Map<String, Object> scores) {
        if (certType == null || certType.getCefrMapping() == null || certType.getCefrMapping().isEmpty()) {
            return null;
        }
        double total = 0.0;
        if (scores != null) {
            CertificateScoreRuleHelper.ScoreRule scoreRule = CertificateScoreRuleHelper.getRule(certType.getCode());
            String configuredTotalKey = scoreRule != null ? scoreRule.totalKey() : null;
            BigDecimal configuredTotal = configuredTotalKey != null
                    ? toBigDecimalValue(scores.get(configuredTotalKey)) : null;
            if (configuredTotal != null) {
                total = configuredTotal.doubleValue();
            } else for (String key : List.of("certificateScore", "TOTAL", "total", "overall", "OVERALL")) {
                BigDecimal val = toBigDecimalValue(scores.get(key));
                if (val != null) {
                    total = val.doubleValue();
                    break;
                }
            }
        }

        // cefrMapping is configured on CertificateType: [{min, max, cefr}, ...].
        for (Map<String, Object> rule : certType.getCefrMapping()) {
            if (rule == null) continue;
            Object cefrObj = rule.getOrDefault("cefr", rule.getOrDefault("cefrLevel", rule.get("level")));
            if (cefrObj == null) continue;

            Object minObj = rule.getOrDefault("min", rule.getOrDefault("minScore", rule.get("from")));
            Object maxObj = rule.getOrDefault("max", rule.getOrDefault("maxScore", rule.get("to")));
            BigDecimal minValue = toBigDecimalValue(minObj);
            BigDecimal maxValue = toBigDecimalValue(maxObj);
            double min = minValue != null ? minValue.doubleValue() : 0.0;
            double max = maxValue != null ? maxValue.doubleValue() : Double.MAX_VALUE;

            if (total >= min && total <= max) {
                return String.valueOf(cefrObj).trim().toUpperCase(Locale.ROOT);
            }
        }
        return null;
    }
    private Map<String, Object> buildSnapshotData(
            Student student, Course course, Enrollment enrollment,
            CertificateType certType, LocalDateTime issuedAt, LocalDateTime expiresAt) {
        Map<String, Object> snap = new LinkedHashMap<>();
        snap.put("studentId", student.getId());
        snap.put("studentCode", student.getStudentCode());
        snap.put("studentName", student.getFullName());
        snap.put("studentEmail", student.getEmail());
        snap.put("studentDob", student.getDob() != null ? student.getDob().toString() : null);
        snap.put("courseId", course.getId());
        snap.put("courseCode", course.getCode());
        snap.put("courseTitle", course.getTitle());
        snap.put("courseType", course.getCourseType() != null ? course.getCourseType().name() : "OFFLINE");
        snap.put("enrollmentId", enrollment.getId());
        snap.put("completedAt", enrollment.getCompletedAt() != null ? enrollment.getCompletedAt().toString() : null);
        if (certType != null) {
            snap.put("certificateTypeId", certType.getId());
            snap.put("certificateTypeCode", certType.getCode());
            snap.put("certificateTypeName", certType.getName());
            snap.put("certificateFamily", certType.getFamily());
            snap.put("issuerName", certType.getIssuerName());
        }
        snap.put("issuedAt", issuedAt.toString());
        snap.put("expiresAt", expiresAt != null ? expiresAt.toString() : null);
        return snap;
    }

    private String generateUniqueDocumentNo(String kind, CertificateType certType) {
        String prefix = "CERTIFICATE".equals(kind)
                ? (certType != null ? "CERT-" + certType.getFamily() : "CERT")
                : "TRN";
        String ym = DateTimeFormatter.ofPattern("yyyyMM").format(LocalDate.now());
        String docNo;
        do {
            int rand = 10000 + RANDOM.nextInt(90000);
            docNo = String.format("%s-%s-%d", prefix, ym, rand);
        } while (issuedDocumentRepository.existsByDocumentNo(docNo));
        return docNo;
    }

    private String generateUniqueVerificationCode() {
        String code;
        do {
            StringBuilder sb = new StringBuilder(12);
            for (int i = 0; i < 12; i++) {
                sb.append(VCODE_CHARS.charAt(RANDOM.nextInt(VCODE_CHARS.length())));
            }
            code = sb.toString();
        } while (issuedDocumentRepository.existsByVerificationCode(code));
        return code;
    }

    private String computeVerificationHash(
            String documentNo, String verificationCode,
            Long studentId, Long courseId,
            Map<String, Object> scores, LocalDateTime issuedAt) {
        try {
            String scoresJson = objectMapper.writeValueAsString(scores != null ? scores : Map.of());
            String payload = String.join("|",
                    documentNo,
                    verificationCode,
                    String.valueOf(studentId),
                    String.valueOf(courseId),
                    scoresJson,
                    issuedAt != null ? issuedAt.withNano(0).toString() : ""
            );
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hashBytes = digest.digest(payload.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder();
            for (byte b : hashBytes) {
                hex.append(String.format("%02x", b));
            }
            return hex.toString();
        } catch (Exception e) {
            throw new RuntimeException("Lỗi tạo mã băm xác thực văn bằng", e);
        }
    }

    private String buildVerificationUrl(String verificationCode) {
        String base = frontendUrl.endsWith("/") ? frontendUrl.substring(0, frontendUrl.length() - 1) : frontendUrl;
        return base + "/verify-document/" + verificationCode;
    }

    private void notifyStudentDocumentIssued(Student student, Course course, IssuedDocument doc) {
        if (student.getUserId() == null) return;
        try {
            boolean isCert = "CERTIFICATE".equals(doc.getDocumentKind());
            NotificationRequest req = NotificationRequest.builder()
                    .senderAccountId(SecurityUtils.getCurrentAccountId())
                    .receiverAccountIds(List.of(student.getUserId()))
                    .notificationType(isCert ? "CERTIFICATE_ISSUED" : "TRANSCRIPT_ISSUED")
                    .title(isCert ? "Bạn đã được cấp chứng chỉ hoàn thành khóa học" : "Bảng điểm khóa học của bạn đã sẵn sàng")
                    .content(String.format("%s (Số hiệu: %s) cho khóa học \"%s\" đã được phát hành. Bạn có thể xem và tải bản PDF trong mục Văn bằng của tôi.",
                            isCert ? "Chứng chỉ" : "Bảng điểm", doc.getDocumentNo(), course.getTitle()))
                    .referenceType("ISSUED_DOCUMENT")
                    .referenceId(doc.getId())
                    .extraData(Map.of(
                            "courseId", course.getId(),
                            "documentId", doc.getId(),
                            "targetUrl", "/student/courses/" + course.getId() + "/learn?tab="
                                    + (isCert ? "certificate&documentId=" + doc.getId() : "info")))
                    .priority("HIGH")
                    .sendEmail(true)
                    .build();

            notificationService.sendNotification(req);
        } catch (Exception e) {
            log.warn("[IssuedDocument] Gửi thông báo cấp văn bằng thất bại cho docId={}: {}", doc.getId(), e.getMessage());
        }
    }

    private IssuedDocumentResponse enrichAndMap(IssuedDocument doc) {
        CertificateType certType = doc.getCertificateTypeId() != null
                ? certificateTypeRepository.findById(doc.getCertificateTypeId()).orElse(null)
                : null;
        Student student = studentRepository.findById(doc.getStudentId()).orElse(null);
        Course course = courseRepository.findById(doc.getCourseId()).orElse(null);
        return toResponse(doc, certType, student, course);
    }

    private IssuedDocumentResponse toResponse(
            IssuedDocument doc, CertificateType certType, Student student, Course course) {
        Map<String, Object> snap = doc.getSnapshotData() != null ? doc.getSnapshotData() : Map.of();
        boolean isIssued = "ISSUED".equalsIgnoreCase(doc.getStatus());
        boolean isExpired = isIssued && doc.getExpiresAt() != null && doc.getExpiresAt().isBefore(LocalDateTime.now());
        boolean isDraft = "DRAFT".equalsIgnoreCase(doc.getStatus());

        return IssuedDocumentResponse.builder()
                .id(doc.getId())
                .documentKind(doc.getDocumentKind())
                .documentNo(doc.getDocumentNo())
                .certificateTypeId(doc.getCertificateTypeId())
                .certificateTypeCode(certType != null ? certType.getCode() : str(snap.get("certificateTypeCode")))
                .certificateTypeName(certType != null ? certType.getName() : str(snap.get("certificateTypeName")))
                .studentId(doc.getStudentId())
                .studentCode(student != null ? student.getStudentCode() : str(snap.get("studentCode")))
                .studentName(student != null ? student.getFullName() : str(snap.get("studentName")))
                .enrollmentId(doc.getEnrollmentId())
                .courseId(doc.getCourseId())
                .courseCode(course != null ? course.getCode() : str(snap.get("courseCode")))
                .courseTitle(course != null ? course.getTitle() : str(snap.get("courseTitle")))
                .issuedAt(doc.getIssuedAt())
                .issuedBy(doc.getIssuedBy())
                .expiresAt(doc.getExpiresAt())
                .status(doc.getStatus())
                .expired(isExpired)
                .editable(isDraft)
                .downloadUrl((isIssued || "REVOKED".equalsIgnoreCase(doc.getStatus()))
                        ? "/api/issued-documents/" + doc.getId() + "/download" : null)
                .verificationCode(doc.getVerificationCode())
                .verificationUrl(isIssued ? buildVerificationUrl(doc.getVerificationCode()) : null)
                .snapshotData(doc.getSnapshotData())
                .scores(doc.getScores())
                .cefrLevel(doc.getCefrLevel())
                .overallResult(doc.getOverallResult())
                .revokedAt(doc.getRevokedAt())
                .revokedReason(doc.getRevokedReason())
                .revokedBy(doc.getRevokedBy())
                .createdAt(doc.getCreatedAt())
                .build();
    }

    private String str(Object o) {
        return o == null ? null : String.valueOf(o);
    }


    // ============================================================
    // 11. EXPORT & IMPORT EXCEL BẢNG ĐIỂM CHỨNG CHỈ THEO KHÓA HỌC
    // ============================================================
    private static final Set<String> VALID_CEFR_LEVELS = Set.of("A1", "A2", "B1", "B2", "C1", "C2");
    private static final Set<String> VALID_OVERALL_RESULTS = Set.of("PASSED", "FAILED", "DISTINCTION", "MERIT");

    @Override
    @Transactional(readOnly = true)
    public byte[] generateCourseScoreTemplate(Long courseId) {
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
        requireScoreEntryCourse(course);
        requireCertificateScoreEditable(courseId, "nhập điểm chứng chỉ từ Excel");

        CertificateType certType = course.getCertificateTypeId() != null
                ? certificateTypeRepository.findById(course.getCertificateTypeId()).orElse(null)
                : null;
        CertificateScoreRuleHelper.ScoreRule rule =
                CertificateScoreRuleHelper.getRule(certType != null ? certType.getCode() : null);

        List<Enrollment> enrollments = enrollmentRepository.findByCourseIdOrderByEnrolledAtAscIdAsc(courseId)
                .stream()
                .filter(e -> e.getStatus() == EnrollmentStatus.ACTIVE)
                .toList();

        // Map sẵn bản nháp / văn bằng hiện có theo enrollmentId
        Map<Long, IssuedDocument> existingDocMap = new HashMap<>();
        for (IssuedDocument doc : issuedDocumentRepository.findByCourseIdOrderByCreatedAtDesc(courseId)) {
            existingDocMap.putIfAbsent(doc.getEnrollmentId(), doc);
        }

        // Batch load thông tin học viên tránh N+1 query
        Set<Long> studentIds = enrollments.stream()
                .map(Enrollment::getStudentId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<Long, Student> studentMap = studentRepository.findAllById(studentIds).stream()
                .collect(Collectors.toMap(Student::getId, Function.identity()));

        try (Workbook workbook = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet("BangDiem");

            List<String> headers = new ArrayList<>(List.of("enrollmentId", "studentCode", "studentName"));
            if (rule != null) {
                rule.columns().forEach(c -> headers.add(c.key()));
            } else {
                headers.add("certificateScore");
            }
            headers.add("cefrLevel");
            headers.add("overallResult");

            CellStyle headerStyle = workbook.createCellStyle();
            Font headerFont = workbook.createFont();
            headerFont.setBold(true);
            headerStyle.setFont(headerFont);

            Row headerRow = sheet.createRow(0);
            for (int i = 0; i < headers.size(); i++) {
                Cell cell = headerRow.createCell(i);
                cell.setCellValue(headers.get(i));
                cell.setCellStyle(headerStyle);
            }

            int rowIdx = 1;
            for (Enrollment enr : enrollments) {
                Student st = studentMap.get(enr.getStudentId());
                IssuedDocument existingDoc = existingDocMap.get(enr.getId());
                Map<String, Object> savedScores = (existingDoc != null && existingDoc.getScores() != null)
                        ? existingDoc.getScores()
                        : Map.of();

                Row row = sheet.createRow(rowIdx++);
                row.createCell(0).setCellValue(enr.getId());
                row.createCell(1).setCellValue(st != null && st.getStudentCode() != null ? st.getStudentCode() : "");
                row.createCell(2).setCellValue(st != null && st.getFullName() != null ? st.getFullName() : "");

                int colCursor = 3;
                if (rule != null) {
                    for (CertificateScoreRuleHelper.ColumnRule colRule : rule.columns()) {
                        Object val = savedScores.get(colRule.key());
                        if (val instanceof Number num) {
                            row.createCell(colCursor).setCellValue(num.doubleValue());
                        }
                        colCursor++;
                    }
                } else {
                    Object val = savedScores.get("certificateScore");
                    if (val instanceof Number num) {
                        row.createCell(colCursor).setCellValue(num.doubleValue());
                    }
                    colCursor++;
                }

                row.createCell(colCursor++).setCellValue(
                        existingDoc != null && existingDoc.getCefrLevel() != null ? existingDoc.getCefrLevel() : "");
                row.createCell(colCursor).setCellValue(
                        existingDoc != null && existingDoc.getOverallResult() != null
                                ? existingDoc.getOverallResult()
                                : (enr.getCompletionResult() != null ? enr.getCompletionResult().name() : ""));
            }

            for (int i = 0; i < headers.size(); i++) {
                sheet.autoSizeColumn(i);
            }

            // Sheet 2: Hướng dẫn thang điểm
            Sheet guideSheet = workbook.createSheet("HuongDanNhap");
            Row gHead = guideSheet.createRow(0);
            gHead.createCell(0).setCellValue("Cột dữ liệu");
            gHead.createCell(1).setCellValue("Quy tắc & Thang điểm áp dụng");
            gHead.getCell(0).setCellStyle(headerStyle);
            gHead.getCell(1).setCellStyle(headerStyle);

            int gIdx = 1;
            Row rType = guideSheet.createRow(gIdx++);
            rType.createCell(0).setCellValue("Loại chứng chỉ");
            rType.createCell(1).setCellValue(rule != null
                    ? rule.name() + " (" + rule.code() + ")"
                    : "Chứng nhận tự do (Chưa gắn loại chứng chỉ chuẩn)");

            if (rule != null) {
                for (CertificateScoreRuleHelper.ColumnRule c : rule.columns()) {
                    Row r = guideSheet.createRow(gIdx++);
                    r.createCell(0).setCellValue(c.key());
                    r.createCell(1).setCellValue(String.format("%s: Từ %.1f đến %.1f (bước %.1f%s)",
                            c.label(), c.min(), c.max(), c.step(), c.optional() ? ", tùy chọn" : ", bắt buộc"));
                }
                Row rTotal = guideSheet.createRow(gIdx++);
                rTotal.createCell(0).setCellValue(rule.totalKey());
                rTotal.createCell(1).setCellValue(rule.totalLabel() + " sẽ được hệ thống tự động tính khi import.");
            } else {
                Row rDefault = guideSheet.createRow(gIdx++);
                rDefault.createCell(0).setCellValue("certificateScore");
                rDefault.createCell(1).setCellValue("Điểm tổng kết khóa học (số >= 0).");
            }

            Row rCefr = guideSheet.createRow(gIdx++);
            rCefr.createCell(0).setCellValue("cefrLevel");
            rCefr.createCell(1).setCellValue("Tùy chọn: A1, A2, B1, B2, C1, C2 (để trống hệ thống tự quy đổi nếu có cấu hình).");

            Row rResult = guideSheet.createRow(gIdx);
            rResult.createCell(0).setCellValue("overallResult");
            rResult.createCell(1).setCellValue("Tùy chọn: PASSED, FAILED, DISTINCTION, MERIT.");

            guideSheet.autoSizeColumn(0);
            guideSheet.autoSizeColumn(1);

            workbook.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new ErrorHandler(HttpStatus.INTERNAL_SERVER_ERROR, "Không thể tạo file mẫu Excel bảng điểm");
        }
    }

    @Override
    @Transactional
    public ScoreImportResult importCourseScoresFromExcel(Long courseId, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Vui lòng chọn file Excel (.xlsx)");
        }
        String filename = file.getOriginalFilename();
        if (filename == null || !filename.toLowerCase(Locale.ROOT).endsWith(".xlsx")) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Chỉ hỗ trợ định dạng file .xlsx");
        }

        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
        requireScoreEntryCourse(course);
        requireCertificateScoreEditable(courseId, "nhập điểm chứng chỉ từ Excel");

        String kind = resolveDocumentKind(null, course);
        CertificateType certType = resolveCertificateType(course, kind);
        CertificateScoreRuleHelper.ScoreRule rule =
                CertificateScoreRuleHelper.getRule(certType != null ? certType.getCode() : null);

        List<Enrollment> courseEnrollments = enrollmentRepository.findByCourseIdOrderByEnrolledAtAscIdAsc(courseId);
        Map<Long, Enrollment> enrollmentMap = courseEnrollments.stream()
                .collect(Collectors.toMap(Enrollment::getId, Function.identity()));

        Set<Long> studentIds = courseEnrollments.stream()
                .map(Enrollment::getStudentId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<Long, Student> studentMap = studentRepository.findAllById(studentIds).stream()
                .collect(Collectors.toMap(Student::getId, Function.identity()));

        Map<Long, IssuedDocument> existingDocMap = new HashMap<>();
        for (IssuedDocument doc : issuedDocumentRepository.findByCourseIdOrderByCreatedAtDesc(courseId)) {
            if (kind.equalsIgnoreCase(doc.getDocumentKind())) {
                existingDocMap.putIfAbsent(doc.getEnrollmentId(), doc);
            }
        }
        // Văn bằng mới nhất đã REVOKED thì coi enrollment chưa có bản hiện hành; cho phép tạo bản nháp thay thế.
        existingDocMap.entrySet().removeIf(entry -> "REVOKED".equalsIgnoreCase(entry.getValue().getStatus()));

        Long actorId = SecurityUtils.getCurrentAccountId();
        DataFormatter formatter = new DataFormatter();
        List<IssuedDocument> toSave = new ArrayList<>();
        List<ScoreImportResult.RowError> errors = new ArrayList<>();
        Set<Long> processedEnrollmentIds = new HashSet<>();
        int totalRows = 0;

        try (InputStream is = file.getInputStream(); Workbook workbook = new XSSFWorkbook(is)) {
            Sheet sheet = workbook.getSheetAt(0);
            Row headerRow = sheet.getRow(0);
            if (headerRow == null) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST, "File Excel thiếu dòng tiêu đề (header)");
            }

            Map<String, Integer> colIndexMap = new LinkedHashMap<>();
            for (int c = 0; c < headerRow.getLastCellNum(); c++) {
                String h = formatter.formatCellValue(headerRow.getCell(c)).trim();
                if (!h.isEmpty()) {
                    colIndexMap.put(h, c);
                }
            }
            if (!colIndexMap.containsKey("enrollmentId")) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST, "File Excel thiếu cột bắt buộc: enrollmentId");
            }
            if (!colIndexMap.containsKey("studentCode")) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                        "File Excel thiếu cột bắt buộc: studentCode. Hãy tải mẫu mới để đối chiếu đúng danh sách học viên hiện tại.");
            }

            Set<String> reservedCols = Set.of("enrollmentId", "studentCode", "studentName", "cefrLevel", "overallResult");

            for (int i = 1; i <= sheet.getLastRowNum(); i++) {
                Row row = sheet.getRow(i);
                if (row == null || isScoreRowEmpty(row, headerRow.getLastCellNum(), formatter)) continue;

                totalRows++;
                int excelRow = i + 1;
                String rawEnrId = readCell(row, colIndexMap.get("enrollmentId"), formatter);
                String studentCodeCell = readCell(row, colIndexMap.get("studentCode"), formatter);
                String studentNameCell = readCell(row, colIndexMap.get("studentName"), formatter);

                Long enrollmentId;
                try {
                    enrollmentId = Long.parseLong(rawEnrId);
                } catch (NumberFormatException ex) {
                    errors.add(new ScoreImportResult.RowError(excelRow, null, studentNameCell,
                            "Mã ghi danh (enrollmentId) không hợp lệ: " + rawEnrId));
                    continue;
                }

                if (!processedEnrollmentIds.add(enrollmentId)) {
                    errors.add(new ScoreImportResult.RowError(excelRow, enrollmentId, studentNameCell,
                            "Trùng lặp enrollmentId #" + enrollmentId + " trong file Excel"));
                    continue;
                }

                Enrollment enrollment = enrollmentMap.get(enrollmentId);
                if (enrollment == null) {
                    errors.add(new ScoreImportResult.RowError(excelRow, enrollmentId, studentNameCell,
                            "Ghi danh #" + enrollmentId + " không thuộc khóa học này"));
                    continue;
                }
                if (enrollment.getStatus() != EnrollmentStatus.ACTIVE) {
                    errors.add(new ScoreImportResult.RowError(excelRow, enrollmentId, studentNameCell,
                            "Chỉ nhập điểm cho học viên đang học (ACTIVE); trạng thái hiện tại: "
                                    + enrollment.getStatus()));
                    continue;
                }

                Student student = studentMap.get(enrollment.getStudentId());
                if (student == null) {
                    errors.add(new ScoreImportResult.RowError(excelRow, enrollmentId, studentNameCell,
                            "Không tìm thấy hồ sơ học viên gắn với ghi danh #" + enrollmentId));
                    continue;
                }
                if (!StringUtils.hasText(studentCodeCell)) {
                    errors.add(new ScoreImportResult.RowError(excelRow, enrollmentId, studentNameCell,
                            "Thiếu mã học viên để đối chiếu với danh sách hiện tại của khóa học"));
                    continue;
                }
                if (!StringUtils.hasText(student.getStudentCode())
                        || !student.getStudentCode().equalsIgnoreCase(studentCodeCell.trim())) {
                    errors.add(new ScoreImportResult.RowError(excelRow, enrollmentId, studentNameCell,
                            "Mã học viên trong file không khớp với ghi danh hiện tại (mã đúng: "
                                    + (StringUtils.hasText(student.getStudentCode()) ? student.getStudentCode() : "chưa có")
                                    + ")"));
                    continue;
                }
                String resolvedStudentName = StringUtils.hasText(student.getFullName())
                        ? student.getFullName() : studentNameCell;

                IssuedDocument existingDoc = existingDocMap.get(enrollmentId);
                if (existingDoc != null && !"DRAFT".equalsIgnoreCase(existingDoc.getStatus())) {
                    errors.add(new ScoreImportResult.RowError(excelRow, enrollmentId, resolvedStudentName,
                            "Văn bằng #" + existingDoc.getDocumentNo() + " đang ở trạng thái " + existingDoc.getStatus() + ", không thể ghi đè"));
                    continue;
                }

                List<String> rowIssues = new ArrayList<>();
                Map<String, Object> parsedScores = new LinkedHashMap<>();

                if (rule != null) {
                    for (CertificateScoreRuleHelper.ColumnRule colRule : rule.columns()) {
                        Integer idx = colIndexMap.get(colRule.key());
                        String cellVal = idx != null ? readCell(row, idx, formatter) : "";
                        if (cellVal.isEmpty()) {
                            if (!colRule.optional()) {
                                rowIssues.add("Thiếu điểm cột " + colRule.label() + " (" + colRule.key() + ")");
                            }
                            continue;
                        }
                        try {
                            double num = Double.parseDouble(cellVal);
                            if (num < colRule.min() || num > colRule.max()) {
                                rowIssues.add(String.format("Điểm %s phải trong khoảng %.1f - %.1f",
                                        colRule.label(), colRule.min(), colRule.max()));
                            } else {
                                parsedScores.put(colRule.key(), num);
                            }
                        } catch (NumberFormatException e) {
                            rowIssues.add("Điểm " + colRule.label() + " phải là số: " + cellVal);
                        }
                    }

                    if (rowIssues.isEmpty()) {
                        Double calculatedTotal = CertificateScoreRuleHelper.calculateTotal(rule, parsedScores);
                        if (calculatedTotal != null) {
                            parsedScores.put(rule.totalKey(), calculatedTotal);
                        }
                    }
                } else {
                    for (Map.Entry<String, Integer> entry : colIndexMap.entrySet()) {
                        if (reservedCols.contains(entry.getKey())) continue;
                        String cellVal = readCell(row, entry.getValue(), formatter);
                        if (cellVal.isEmpty()) continue;
                        try {
                            double num = Double.parseDouble(cellVal);
                            if (num < 0) {
                                rowIssues.add("Điểm cột " + entry.getKey() + " không được âm");
                            } else {
                                parsedScores.put(entry.getKey(), num);
                            }
                        } catch (NumberFormatException e) {
                            rowIssues.add("Điểm cột " + entry.getKey() + " phải là số: " + cellVal);
                        }
                    }
                    if (parsedScores.isEmpty()) {
                        rowIssues.add("Chưa nhập cột điểm nào cho học viên này");
                    }
                }

                String cefrRaw = readCell(row, colIndexMap.get("cefrLevel"), formatter).toUpperCase(Locale.ROOT);
                if (!cefrRaw.isEmpty() && !VALID_CEFR_LEVELS.contains(cefrRaw)) {
                    rowIssues.add("Mức CEFR không hợp lệ: " + cefrRaw + " (chỉ nhận A1-C2)");
                }

                String resultRaw = readCell(row, colIndexMap.get("overallResult"), formatter).toUpperCase(Locale.ROOT);
                if (!resultRaw.isEmpty() && !VALID_OVERALL_RESULTS.contains(resultRaw)) {
                    rowIssues.add("Kết quả xếp loại không hợp lệ: " + resultRaw);
                }

                if (!rowIssues.isEmpty()) {
                    errors.add(new ScoreImportResult.RowError(
                            excelRow, enrollmentId, resolvedStudentName, String.join("; ", rowIssues)));
                    continue;
                }

                Map<String, Object> scoresToSave = buildScores(parsedScores, enrollment);
                String mappedCefr = resolveCefrLevel(certType, scoresToSave);
                String resolvedCefr = StringUtils.hasText(mappedCefr)
                        ? mappedCefr : !cefrRaw.isEmpty() ? cefrRaw : null;
                String resolvedResult = !resultRaw.isEmpty()
                        ? resultRaw
                        : resolveOverallResult(enrollment, course, scoresToSave);

                if (existingDoc != null) {
                    existingDoc.setScores(scoresToSave);
                    existingDoc.setCefrLevel(resolvedCefr);
                    existingDoc.setOverallResult(resolvedResult);
                    toSave.add(existingDoc);
                } else {
                    LocalDateTime now = LocalDateTime.now();
                    IssuedDocument doc = new IssuedDocument();
                    doc.setDocumentKind(kind);
                    doc.setDocumentNo(generateUniqueDocumentNo(kind, certType));
                    doc.setCertificateTypeId(certType != null ? certType.getId() : null);
                    doc.setStudentId(student.getId());
                    doc.setEnrollmentId(enrollment.getId());
                    doc.setCourseId(course.getId());
                    doc.setIssuedAt(now);
                    doc.setIssuedBy(actorId);
                    doc.setStatus("DRAFT");
                    doc.setVerificationCode(generateUniqueVerificationCode());
                    doc.setVerificationHash("DRAFT_PENDING_HASH");
                    doc.setSnapshotData(buildSnapshotData(student, course, enrollment, certType, now, null));
                    doc.setScores(scoresToSave);
                    doc.setCefrLevel(resolvedCefr);
                    doc.setOverallResult(resolvedResult);
                    toSave.add(doc);
                }
            }
        } catch (IOException e) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Không thể đọc nội dung file Excel: " + e.getMessage());
        }

        if (!toSave.isEmpty()) {
            issuedDocumentRepository.saveAll(toSave);
            auditLogService.log("IMPORT_CERTIFICATE_SCORES", "ISSUED_DOCUMENT", courseId,
                    "Imported certificate scores for " + toSave.size() + " enrollments");
        }

        return ScoreImportResult.builder()
                .totalRows(totalRows)
                .successCount(toSave.size())
                .failedCount(errors.size())
                .errors(errors)
                .build();
    }

    private String readCell(Row row, Integer colIdx, DataFormatter formatter) {
        if (colIdx == null || colIdx < 0) return "";
        Cell cell = row.getCell(colIdx);
        return cell == null ? "" : formatter.formatCellValue(cell).trim();
    }

    private boolean isScoreRowEmpty(Row row, int maxCols, DataFormatter formatter) {
        for (int c = 0; c < maxCols; c++) {
            if (StringUtils.hasText(readCell(row, c, formatter))) return false;
        }
        return true;
    }
}
