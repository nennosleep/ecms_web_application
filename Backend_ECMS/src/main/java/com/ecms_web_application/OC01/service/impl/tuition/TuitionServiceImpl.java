package com.ecms_web_application.OC01.service.impl.tuition;

import com.ecms_web_application.OC01.config.SecurityUtils;
import com.ecms_web_application.OC01.dto.request.tuition.CancelInvoiceRequest;
import com.ecms_web_application.OC01.dto.request.tuition.CreateInvoiceFromLeadRequest;
import com.ecms_web_application.OC01.dto.request.tuition.OnlineCheckoutRequest;
import com.ecms_web_application.OC01.dto.request.tuition.ExtendInvoiceDueDateRequest;
import com.ecms_web_application.OC01.dto.request.request.RequestCreateRequest;
import com.ecms_web_application.OC01.dto.request.tuition.RefundInvoiceRequest;
import com.ecms_web_application.OC01.dto.request.tuition.SubmitRefundApprovalRequest;
import com.ecms_web_application.OC01.dto.response.request.RequestDetailResponse;
import com.ecms_web_application.OC01.dto.response.tuition.RefundApprovalStatusResponse;
import com.ecms_web_application.OC01.dto.response.tuition.CreateInvoiceFromLeadResponse;
import com.ecms_web_application.OC01.dto.response.tuition.EligibleLeadResponse;
import com.ecms_web_application.OC01.dto.response.tuition.InvoiceResponse;
import com.ecms_web_application.OC01.dto.response.tuition.PaymentLinkResponse;
import com.ecms_web_application.OC01.dto.response.tuition.PublicCheckoutResponse;
import com.ecms_web_application.OC01.dto.response.tuition.TuitionInvoiceStatsResponse;
import com.ecms_web_application.OC01.dto.response.tuition.PaymentReconciliationResponse;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.Invoice;
import com.ecms_web_application.OC01.entity.Lead;
import com.ecms_web_application.OC01.entity.Student;
import com.ecms_web_application.OC01.entity.enums.CourseType;
import com.ecms_web_application.OC01.entity.enums.CourseStatus;
import com.ecms_web_application.OC01.entity.enums.EnrollmentStatus;
import com.ecms_web_application.OC01.entity.enums.InvoiceStatus;
import com.ecms_web_application.OC01.entity.enums.InvoiceType;
import com.ecms_web_application.OC01.entity.enums.PaymentMethod;
import com.ecms_web_application.OC01.dto.request.StudentConvertFromLeadRequest;
import com.ecms_web_application.OC01.dto.response.StudentResponse;
import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.entity.enums.RequestStatus;
import com.ecms_web_application.OC01.entity.enums.RequestType;
import com.ecms_web_application.OC01.entity.request.Request;
import com.ecms_web_application.OC01.event.InvoiceCreatedFromLeadEvent;
import com.ecms_web_application.OC01.event.InvoicePaidEvent;
import com.ecms_web_application.OC01.event.InvoiceExtendedEvent;
import com.ecms_web_application.OC01.event.InvoiceRefundedEvent;
import com.ecms_web_application.OC01.event.RefundApprovalRequestedEvent;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import com.ecms_web_application.OC01.repository.AccountRepository;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.EnrollmentRepository;
import com.ecms_web_application.OC01.repository.InvoiceRepository;
import com.ecms_web_application.OC01.repository.LeadRepository;
import com.ecms_web_application.OC01.repository.RequestRepository;
import com.ecms_web_application.OC01.repository.PaymentWebhookLogRepository;
import com.ecms_web_application.OC01.repository.StudentRepository;
import com.ecms_web_application.OC01.service.AuditLogService;
import com.ecms_web_application.OC01.service.EnrollmentService;
import com.ecms_web_application.OC01.service.TuitionService;
import com.ecms_web_application.OC01.service.request.RequestService;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import com.ecms_web_application.OC01.dto.request.NotificationRequest;
import com.ecms_web_application.OC01.service.NotificationService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class TuitionServiceImpl implements TuitionService {
    private static final List<EnrollmentStatus> SEAT_HOLDING_STATUSES =
            List.of(EnrollmentStatus.PENDING, EnrollmentStatus.ACTIVE);

    private final InvoiceRepository invoiceRepository;
    private final CourseRepository courseRepository;
    private final StudentRepository studentRepository;
    private final LeadRepository leadRepository;
    private final AccountRepository accountRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final EnrollmentService enrollmentService;
    private final ApplicationEventPublisher eventPublisher;
    private final TuitionPaymentLinkService paymentLinkService;
    private final AuditLogService auditLogService;
    private final NotificationService notificationService;
    private final SimpMessagingTemplate messagingTemplate;
    private final RequestService requestService;
    private final RequestRepository requestRepository;
    private final PaymentWebhookLogRepository paymentWebhookLogRepository;

    @Override
    @Transactional
    public InvoiceResponse createOnlineCheckoutInvoice(Long courseId, OnlineCheckoutRequest request) {
        Long accountId = SecurityUtils.requireCurrentAccountId();
        return toResponse(createOrReuseOnlineCheckoutInvoice(courseId, request, accountId));
    }

    @Override
    @Transactional
    public PublicCheckoutResponse createPublicOnlineCheckout(Long courseId, OnlineCheckoutRequest request) {
        // Khách chưa đăng nhập: email trùng tài khoản có sẵn sẽ được yêu cầu đăng nhập để xác minh.
        Invoice invoice = createOrReuseOnlineCheckoutInvoice(courseId, request, SecurityUtils.getCurrentAccountId());
        String paymentToken = invoice.getStatus() == InvoiceStatus.PENDING
                ? paymentLinkService.createPaymentToken(invoice.getId())
                : null;
        Course course = courseRepository.findById(invoice.getCourseId()).orElse(null);
        return new PublicCheckoutResponse(
                invoice.getId(),
                invoice.getInvoiceCode(),
                invoice.getCourseId(),
                course != null ? course.getTitle() : null,
                invoice.getAmount(),
                invoice.getStatus(),
                paymentToken);
    }

    private Invoice createOrReuseOnlineCheckoutInvoice(Long courseId, OnlineCheckoutRequest request, Long accountId) {
        Course course = courseRepository.findByIdForUpdate(courseId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
        if (course.getStatus() != CourseStatus.PUBLISHED && course.getStatus() != CourseStatus.ONGOING) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ có thể mua khóa học đang mở ghi danh (PUBLISHED hoặc ONGOING)");
        }
        if (Boolean.TRUE.equals(course.getIsFree()) || course.getPrice() == null
                || course.getPrice().compareTo(BigDecimal.ZERO) <= 0) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Khóa học miễn phí không cần tạo hóa đơn");
        }

        CheckoutOwner owner = resolveCheckoutOwner(accountId, request.getPayerEmail());
        Lead lead = null;
        if (owner.student() == null) {
            // Chỉ đọc ở đây: không tạo lead/notification khi checkout bị chặn vì ưu tiên lead invoice.
            lead = findCheckoutLead(request);
            // A consulted lead may already have been converted into a student.
            if (lead != null && lead.getStudentId() != null) {
                Student existing = studentRepository.findById(lead.getStudentId()).orElse(null);
                if (existing != null) {
                    owner = new CheckoutOwner(existing);
                    lead = null;
                }
            }
        }
        if (owner.student() != null
                && enrollmentRepository.existsByCourseIdAndStudentIdAndStatusNot(
                        courseId, owner.student().getId(), EnrollmentStatus.TERMINATED)) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Bạn đã mua khóa học này.");
        }

        Invoice pending = findCheckoutInvoice(courseId, owner, lead, InvoiceStatus.PENDING);
        if (pending != null) {
            if (course.getCourseType() == CourseType.OFFLINE
                    && isEffectivelyOverdue(pending, LocalDateTime.now())) {
                ensureOfflineInvoiceCapacity(course, pending.getId());
            }
            applyCheckoutContact(pending, request);
            syncInvoiceOwner(pending, owner, lead);
            pending.setStatus(InvoiceStatus.PENDING);
            pending.setDueAt(null);
            return invoiceRepository.save(pending);
        }

        // Compatibility for online invoices created before online checkouts became non-expiring.
        Invoice overdue = findCheckoutInvoice(courseId, owner, lead, InvoiceStatus.OVERDUE);
        if (overdue != null) {
            if (course.getCourseType() == CourseType.OFFLINE) {
                ensureOfflineInvoiceCapacity(course, overdue.getId());
            }
            applyCheckoutContact(overdue, request);
            syncInvoiceOwner(overdue, owner, lead);
            overdue.setStatus(InvoiceStatus.PENDING);
            overdue.setDueAt(null);
            return invoiceRepository.save(overdue);
        }

        if (course.getCourseType() == CourseType.OFFLINE) {
            ensureLeadInvoicePriorityForCheckout(course);
            ensureOfflineInvoiceCapacity(course, null);
        }
        if (owner.student() == null && lead == null) {
            lead = createCheckoutLead(request, courseId);
        }
        Invoice invoice = new Invoice();
        invoice.setInvoiceCode(generateInvoiceCode());
        invoice.setType(InvoiceType.TUITION_PAYMENT);
        invoice.setCourseId(course.getId());
        invoice.setAmount(course.getPrice());
        invoice.setStatus(InvoiceStatus.PENDING);
        // Mua ngay remains payable until the learner completes payment.
        invoice.setDueAt(null);
        invoice.setCreatedBy(accountId);
        applyCheckoutContact(invoice, request);
        syncInvoiceOwner(invoice, owner, lead);
        return invoiceRepository.save(invoice);
    }

    private record CheckoutOwner(Student student) { }

    /**
     * Xác định chủ sở hữu hóa đơn.
     * - Người đang đăng nhập: luôn dùng tài khoản hiện tại; email trên hóa đơn chỉ là thông tin liên hệ.
     * - Khách chưa đăng nhập: nếu email đã thuộc một tài khoản, yêu cầu đăng nhập thay vì tự động
     *   gắn hóa đơn vào tài khoản đó (tránh gắn hóa đơn/ghi danh sai tài khoản khi chưa xác minh email).
     */
    private CheckoutOwner resolveCheckoutOwner(Long currentAccountId, String payerEmail) {
        if (currentAccountId != null) {
            Student student = studentRepository.findByUserId(currentAccountId).orElse(null);
            return new CheckoutOwner(student);
        }
        if (payerEmail != null && !payerEmail.isBlank()
                && accountRepository.findByEmail(payerEmail.trim().toLowerCase(Locale.ROOT)).isPresent()) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Email này đã gắn với một tài khoản ECMS. Vui lòng đăng nhập để tiếp tục thanh toán.",
                    "CHECKOUT_ACCOUNT_EXISTS");
        }
        return new CheckoutOwner(null);
    }

    private Lead findCheckoutLead(OnlineCheckoutRequest request) {
        String normalizedEmail = request.getPayerEmail().trim().toLowerCase(Locale.ROOT);
        return leadRepository.findFirstByEmailOrderByCreatedAtDesc(normalizedEmail).orElse(null);
    }

    private Lead createCheckoutLead(OnlineCheckoutRequest request, Long courseId) {
        String normalizedEmail = request.getPayerEmail().trim().toLowerCase(Locale.ROOT);
        Lead lead = new Lead();
        lead.setFullName(request.getPayerName().trim());
        lead.setEmail(normalizedEmail);
        lead.setPhone(request.getPayerPhone().trim());
        lead.setCourseId(courseId);
        lead.setStatus("NEW");
        lead.setSourceName("Website - Mua ngay");
        lead.setChannelType("ONLINE");
        Course course = courseRepository.findById(courseId).orElse(null);
        String courseTitle = course != null ? course.getTitle() : "Khóa học #" + courseId;
        lead.setNote("Khách đặt mua trực tuyến khóa học '" + courseTitle + "' (chờ thanh toán)");
        Lead saved = leadRepository.save(lead);
        sendNewLeadBuyNowNotification(saved, courseId);
        return saved;
    }

    private void sendNewLeadBuyNowNotification(Lead lead, Long courseId) {
        try {
            Course course = courseRepository.findById(courseId).orElse(null);
            String courseTitle = course != null ? course.getTitle() : "Khóa học #" + courseId;
            NotificationRequest noti = NotificationRequest.builder()
                    .notificationType("LEAD")
                    .title("Khách đặt mua ngay khóa học")
                    .content("Khách hàng " + lead.getFullName() + " (" + lead.getPhone() + ") vừa đặt mua ngay khóa học '" + courseTitle + "' trên Website.")
                    .referenceType("lead")
                    .referenceId(lead.getId())
                    .receiverRole("ADMIN_AND_CONSULTANT")
                    .priority("HIGH")
                    .extraData(Map.of("url", "/admin/leads?leadId=" + lead.getId()))
                    .build();
            notificationService.sendNotification(noti);

            // Bắn WebSocket Fast-Claim trực tiếp đến topic để TVV nhận ngay
            Map<String, Object> fastClaimPayload = Map.of(
                    "type", "FAST_CLAIM_NEW_LEAD",
                    "leadId", lead.getId(),
                    "fullName", lead.getFullName(),
                    "phone", lead.getPhone() != null ? lead.getPhone() : "",
                    "courseName", courseTitle,
                    "source", "Website - Mua ngay (Chờ thanh toán)",
                    "note", lead.getNote() != null ? lead.getNote() : "",
                    "timestamp", System.currentTimeMillis()
            );
            try {
                messagingTemplate.convertAndSend("/topic/leads/fast-claim", fastClaimPayload);
            } catch (Exception ex) {
                log.warn("[FastClaim] Lỗi broadcast FAST_CLAIM_NEW_LEAD: {}", ex.getMessage());
            }

            log.info("[BuyNowNotification] Đã gửi thông báo cho Lead mua ngay id={}", lead.getId());
        } catch (Exception e) {
            log.warn("[BuyNowNotification] Không thể gửi thông báo cho Lead mua ngay: {}", e.getMessage());
        }
    }

    private Invoice findCheckoutInvoice(Long courseId, CheckoutOwner owner, Lead lead, InvoiceStatus status) {
        if (owner.student() != null) {
            Invoice found = invoiceRepository
                    .findFirstByStudentIdAndCourseIdAndTypeAndStatusOrderByCreatedAtDesc(
                            owner.student().getId(), courseId, InvoiceType.TUITION_PAYMENT, status)
                    .orElse(null);
            if (found != null) {
                return found;
            }
        }
        if (lead != null) {
            Invoice found = invoiceRepository
                    .findFirstByLeadIdAndCourseIdAndTypeAndStatusOrderByCreatedAtDesc(
                            lead.getId(), courseId, InvoiceType.TUITION_PAYMENT, status)
                    .orElse(null);
            if (found != null) {
                return found;
            }
        }
        return null;
    }

    private void syncInvoiceOwner(Invoice invoice, CheckoutOwner owner, Lead lead) {
        if (owner.student() != null) {
            invoice.setStudentId(owner.student().getId());
            invoice.setLeadId(owner.student().getLeadId());
        } else if (lead != null) {
            invoice.setLeadId(lead.getId());
        }
    }

    private void applyCheckoutContact(Invoice invoice, OnlineCheckoutRequest request) {
        invoice.setPayerName(request.getPayerName().trim());
        invoice.setPayerEmail(request.getPayerEmail().trim().toLowerCase());
        invoice.setPayerPhone(request.getPayerPhone().trim());
    }

    private static final List<InvoiceStatus> ACTIVE_INVOICE_STATUSES = List.of(
            InvoiceStatus.PENDING, InvoiceStatus.PAID, InvoiceStatus.OVERDUE);

    @Override
    @Transactional
    public CreateInvoiceFromLeadResponse createInvoiceFromLead(CreateInvoiceFromLeadRequest request) {
        requireAdminOrConsultant();
        Long actorId = SecurityUtils.requireCurrentAccountId();
        Lead lead = leadRepository.findById(request.getLeadId())
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Lead không tồn tại"));
        if (!"CONSULTED".equalsIgnoreCase(lead.getStatus())) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Chỉ tạo hóa đơn cho lead đã được tư vấn");
        }
        String latestInteractionResult = lead.getInteractions() == null ? null : lead.getInteractions().stream()
                .filter(Objects::nonNull)
                .max(Comparator.comparing(com.ecms_web_application.OC01.entity.LeadInteraction::getCreatedAt,
                        Comparator.nullsFirst(Comparator.naturalOrder())))
                .map(com.ecms_web_application.OC01.entity.LeadInteraction::getResult)
                .filter(Objects::nonNull)
                .map(result -> result.trim().toUpperCase(Locale.ROOT))
                .orElse(null);
        if (!"INTERESTED".equals(latestInteractionResult)) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ tạo hóa đơn khi kết quả tư vấn gần nhất là Quan tâm (INTERESTED)");
        }
        if (lead.getCourseId() == null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Lead chưa chọn khóa học");
        }
        Course course = lockOfflineCourse(lead.getCourseId());
        if (course.getCourseType() != CourseType.OFFLINE) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Chỉ tạo hóa đơn thủ công cho khóa OFFLINE");
        }
        ensureCourseOpenForNewLeadInvoice(course);
        Student matchedStudent = null;
        if (lead.getStudentId() != null) {
            matchedStudent = studentRepository.findById(lead.getStudentId()).orElse(null);
        }
        if (matchedStudent == null && lead.getPhone() != null && !lead.getPhone().isBlank()) {
            matchedStudent = studentRepository.findByPhone(lead.getPhone().trim()).orElse(null);
        }
        if (matchedStudent == null && lead.getEmail() != null && !lead.getEmail().isBlank()) {
            matchedStudent = studentRepository.findByEmailIgnoreCase(lead.getEmail().trim()).orElse(null);
        }
        if (matchedStudent != null) {
            if (enrollmentRepository.existsByCourseIdAndStudentIdAndStatusNot(
                    course.getId(), matchedStudent.getId(), EnrollmentStatus.TERMINATED)) {
                throw new ErrorHandler(HttpStatus.CONFLICT,
                        "Học viên này đã được ghi danh khóa học; không cần tạo hóa đơn lần nữa");
            }
            if (invoiceRepository.existsByStudentIdAndCourseIdAndTypeAndStatusIn(
                    matchedStudent.getId(), course.getId(), InvoiceType.TUITION_PAYMENT,
                    List.of(InvoiceStatus.PENDING, InvoiceStatus.PAID, InvoiceStatus.OVERDUE))) {
                throw new ErrorHandler(HttpStatus.CONFLICT,
                        "Học viên này đã có hóa đơn cho khóa học; không thể tạo hóa đơn trùng");
            }
            if (lead.getStudentId() == null) {
                lead.setStudentId(matchedStudent.getId());
                leadRepository.save(lead);
            }
        }
        if (course.getPrice() == null || course.getPrice().compareTo(BigDecimal.ZERO) <= 0) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Khóa học chưa có học phí hợp lệ");
        }
        ensureOfflineInvoiceCapacity(course, null);
        if (invoiceRepository.existsByLeadIdAndCourseIdAndTypeAndStatusIn(
                lead.getId(), course.getId(), InvoiceType.TUITION_PAYMENT,
                List.of(InvoiceStatus.PENDING, InvoiceStatus.PAID, InvoiceStatus.OVERDUE))) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Lead đã có hóa đơn học phí đang mở cho khóa này");
        }

        PaymentMethod method = request.getPaymentMethod();
        if (method != PaymentMethod.CASH && method != PaymentMethod.BANK_TRANSFER) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Phương thức thanh toán không hợp lệ");
        }

        Invoice invoice = new Invoice();
        invoice.setInvoiceCode(generateInvoiceCode());
        invoice.setType(InvoiceType.TUITION_PAYMENT);
        invoice.setCourseId(course.getId());
        invoice.setLeadId(lead.getId());
        if (matchedStudent != null) {
            invoice.setStudentId(matchedStudent.getId());
        }
        invoice.setAmount(course.getPrice());
        invoice.setCreatedBy(actorId);
        invoice.setPaymentMethod(method);

        if (method == PaymentMethod.CASH) {
            if (request.getProofUrl() == null || request.getProofUrl().isBlank()) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Vui lòng tải ảnh chứng từ thu tiền mặt");
            }
            invoice.setStatus(InvoiceStatus.PAID);
            invoice.setPaidAt(LocalDateTime.now());
            invoice.setConfirmedBy(actorId);
            invoice.setPaymentProofUrl(request.getProofUrl().trim());
            Invoice saved = invoiceRepository.save(invoice);
            // Vẫn phát InvoicePaidEvent để tạo ghi danh/email, nhưng tắt notification mặc định
            // vì luồng này có thông báo riêng cho kế toán/học viên.
            eventPublisher.publishEvent(new InvoicePaidEvent(saved.getId(), false));
            eventPublisher.publishEvent(new InvoiceCreatedFromLeadEvent(saved.getId(),
                    matchedStudent != null, matchedStudent == null ? null : matchedStudent.getId()));
            return new CreateInvoiceFromLeadResponse(toResponse(saved), null);
        }

        // Chuyển khoản: hạn thanh toán trùng hạn của link VNPAY, tự động 24 giờ.
        invoice.setStatus(InvoiceStatus.PENDING);
        invoice.setDueAt(LocalDateTime.now().plusHours(24));
        Invoice saved = invoiceRepository.save(invoice);
        PaymentLinkResponse link = matchedStudent == null
                ? paymentLinkService.queuePaymentLinkFromLead(saved.getId(), request.getEmail())
                : null;
        eventPublisher.publishEvent(new InvoiceCreatedFromLeadEvent(saved.getId(),
                matchedStudent != null, matchedStudent == null ? null : matchedStudent.getId()));
        return new CreateInvoiceFromLeadResponse(toResponse(saved), link);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<EligibleLeadResponse> searchEligibleLeads(String search, Pageable pageable) {
        requireAdminOrConsultant();
        Page<Lead> leads;
        if (search == null || search.trim().isEmpty()) {
            leads = leadRepository.findConsultedLeads(
                    InvoiceType.TUITION_PAYMENT, ACTIVE_INVOICE_STATUSES, pageable);
        } else {
            leads = leadRepository.searchConsultedLeads(
                    search.trim(), InvoiceType.TUITION_PAYMENT, ACTIVE_INVOICE_STATUSES, pageable);
        }

        if (leads.isEmpty()) {
            return Page.empty(pageable);
        }

        // Batch-fetch tất cả Course liên quan trong 1 query thay vì N+1
        Set<Long> courseIds = leads.stream()
                .map(Lead::getCourseId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<Long, Course> courseMap = courseIds.isEmpty() ? Map.of()
                : courseRepository.findAllById(courseIds).stream()
                        .collect(Collectors.toMap(Course::getId, c -> c, (c1, c2) -> c1));

        return leads.map(lead -> {
            Course course = lead.getCourseId() == null ? null : courseMap.get(lead.getCourseId());
            return new EligibleLeadResponse(
                    lead.getId(), lead.getFullName(), lead.getEmail(), lead.getPhone(),
                    lead.getCourseId(),
                    course == null ? null : course.getTitle(),
                    course == null ? null : course.getPrice(),
                    lead.getConsultedAt(), lead.getAssignedConsultantId(), lead.getNote());
        });
    }

    @Override
    @Transactional(readOnly = true)
    public Page<InvoiceResponse> search(InvoiceType type, InvoiceStatus status, CourseType courseType, Long courseId,
                                        Long studentId, Long leadId, String search, boolean refundable,
                                        Pageable pageable) {
        Long ownerStudentId = null;
        Long ownerLeadId = null;
        String ownerEmail = null;
        String ownerPhone = null;
        if (!isFinanceStaff()) {
            Long currentAccountId = SecurityUtils.requireCurrentAccountId();
            Student ownerStudent = studentRepository.findByUserId(currentAccountId).orElse(null);
            ownerStudentId = ownerStudent != null ? ownerStudent.getId() : -1L;
            ownerLeadId = ownerStudent != null ? ownerStudent.getLeadId() : null;
            ownerEmail = ownerStudent != null ? ownerStudent.getEmail() : null;
            ownerPhone = ownerStudent != null ? ownerStudent.getPhone() : null;
        }
        boolean hideUnpaidCheckout = isFinanceStaff();
        Page<Invoice> page = invoiceRepository.findAll(buildSearchSpecification(type, status, courseType, courseId,
                studentId, leadId, ownerStudentId, ownerLeadId, ownerEmail, ownerPhone,
                search, refundable, hideUnpaidCheckout), pageable);
        InvoiceResponseContext context = loadResponseContext(page.getContent());
        return page.map(invoice -> toResponse(invoice, context));
    }

    @Override
    @Transactional(readOnly = true)
    public TuitionInvoiceStatsResponse getStats() {
        Long ownerStudentId = null;
        if (!isFinanceStaff()) {
            Long currentAccountId = SecurityUtils.requireCurrentAccountId();
            ownerStudentId = studentRepository.findByUserId(currentAccountId).map(Student::getId).orElse(-1L);
        }

        boolean hideUnpaidCheckout = isFinanceStaff();
        Map<InvoiceStatus, Long> counts = new EnumMap<>(InvoiceStatus.class);
        for (Object[] row : invoiceRepository.countByTypeGroupedByStatus(
                InvoiceType.TUITION_PAYMENT, ownerStudentId, hideUnpaidCheckout,
                InvoiceStatus.PAID)) {
            counts.put((InvoiceStatus) row[0], ((Number) row[1]).longValue());
        }
        long total = counts.values().stream().mapToLong(Long::longValue).sum();
        // PENDING đã qua hạn thanh toán được đếm là OVERDUE, khớp trạng thái hiển thị
        // ở danh sách hóa đơn (job định kỳ cập nhật cột status có thể chưa chạy).
        long expiredPending = invoiceRepository.countExpiredPendingTuitionInvoices(
                InvoiceType.TUITION_PAYMENT, InvoiceStatus.PENDING, LocalDateTime.now(),
                ownerStudentId);
        return new TuitionInvoiceStatsResponse(total,
                counts.getOrDefault(InvoiceStatus.PENDING, 0L) - expiredPending,
                counts.getOrDefault(InvoiceStatus.PAID, 0L),
                counts.getOrDefault(InvoiceStatus.OVERDUE, 0L) + expiredPending,
                counts.getOrDefault(InvoiceStatus.CANCELLED, 0L));
    }

    @Override
    @Transactional(readOnly = true)
    public Page<PaymentReconciliationResponse> getPaymentReconciliation(
            com.ecms_web_application.OC01.entity.enums.WebhookProcessingStatus status, Pageable pageable) {
        requireAdmin();
        Page<com.ecms_web_application.OC01.entity.PaymentWebhookLog> logs = status == null
                ? paymentWebhookLogRepository.findAllByOrderByReceivedAtDesc(pageable)
                : paymentWebhookLogRepository.findAllByProcessingStatusOrderByReceivedAtDesc(status, pageable);
        return logs
                .map(PaymentReconciliationResponse::from);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<InvoiceResponse> getPaidInvoicesWithoutEnrollment(
            CourseType courseType, String search, Pageable pageable) {
        requireFinanceStaff();
        Page<Invoice> invoices = invoiceRepository.findPaidEnrollmentCandidates(
                null, InvoiceType.TUITION_PAYMENT, InvoiceStatus.PAID,
                InvoiceType.REFUND, InvoiceStatus.PAID,
                trimToNull(search) == null ? "" : trimToNull(search), courseType, pageable);
        InvoiceResponseContext context = loadResponseContext(invoices.getContent());
        return invoices.map(invoice -> toResponse(invoice, context));
    }

    @Override
    @Transactional
    public InvoiceResponse retryEnrollmentForPaidInvoice(Long invoiceId) {
        requireFinanceStaff();
        Invoice invoice = invoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Hóa đơn không tồn tại"));
        requireTuitionInvoice(invoice);
        if (invoice.getStatus() != InvoiceStatus.PAID) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ có thể đối soát hóa đơn học phí đã thanh toán (PAID)");
        }
        if (invoiceRepository.existsByOriginalInvoiceIdAndTypeAndStatus(
                invoiceId, InvoiceType.REFUND, InvoiceStatus.PAID)) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Hóa đơn đã được hoàn tiền; không thể tạo ghi danh từ hóa đơn này");
        }

        // Repeated clicks are safe; an existing enrollment means the reconciliation already succeeded.
        if (!enrollmentRepository.existsByInvoiceId(invoiceId)) {
            Course course = courseRepository.findById(invoice.getCourseId())
                    .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
            if (course.getStatus() != CourseStatus.PUBLISHED && course.getStatus() != CourseStatus.ONGOING) {
                throw new ErrorHandler(HttpStatus.CONFLICT,
                        "Khóa học không còn nhận ghi danh; cần đối soát chuyển khóa hoặc hoàn tiền trước");
            }

            if (course.getCourseType() == CourseType.ONLINE) {
                enrollmentService.createOnlineFromPaidInvoice(invoiceId);
            } else {
                enrollmentService.createOfflineAfterPayment(invoiceId);
            }
            auditLogService.log("RETRY_PAID_INVOICE_ENROLLMENT", "Invoice", invoiceId,
                    "Nhân viên thử lại ghi danh từ hóa đơn đã thanh toán " + invoice.getInvoiceCode());
            // Listener notifications run after this transaction commits; enrollment commits in REQUIRES_NEW.
            eventPublisher.publishEvent(new InvoicePaidEvent(invoiceId));
        }
        return toResponse(invoiceRepository.findById(invoiceId).orElse(invoice));
    }

    @Override
    @Transactional(readOnly = true)
    public InvoiceResponse getById(Long invoiceId) {
        Invoice invoice = getInvoice(invoiceId);
        requireCanView(invoice);
        return toResponse(invoice);
    }

    @Override
    @Transactional
    public InvoiceResponse confirmCashPayment(Long invoiceId, String proofUrl) {
        requireFinanceStaff();
        Invoice snapshot = invoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Hóa đơn không tồn tại"));
        Course course = lockOfflineCourse(snapshot.getCourseId());
        Invoice invoice = invoiceRepository.findByIdForUpdate(invoiceId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Hóa đơn không tồn tại"));
        requireTuitionInvoice(invoice);
        requirePayable(invoice);
        if (course.getCourseType() != CourseType.OFFLINE) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Chỉ xác nhận tiền mặt cho khóa OFFLINE");
        }
        ensureCourseAcceptsEnrollment(course);
        if (invoiceNeedsCapacity(invoice)) {
            ensureOfflineInvoiceCapacity(course, invoice.getId());
        }

        invoice.setPaymentMethod(PaymentMethod.CASH);
        invoice.setStatus(InvoiceStatus.PAID);
        invoice.setPaidAt(LocalDateTime.now());
        invoice.setConfirmedBy(SecurityUtils.requireCurrentAccountId());
        if (proofUrl != null && !proofUrl.isBlank()) {
            invoice.setPaymentProofUrl(proofUrl.trim());
        }
        Invoice saved = invoiceRepository.save(invoice);
        eventPublisher.publishEvent(new InvoicePaidEvent(saved.getId()));
        return InvoiceResponse.from(saved);
    }

    @Override
    @Transactional
    public InvoiceResponse confirmBankTransferPayment(Long invoiceId, String transactionReference, String proofUrl) {
        requireFinanceStaff();
        Invoice snapshot = invoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Hóa đơn không tồn tại"));
        Course course = lockOfflineCourse(snapshot.getCourseId());
        Invoice invoice = invoiceRepository.findByIdForUpdate(invoiceId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Hóa đơn không tồn tại"));
        requireTuitionInvoice(invoice);
        requirePayable(invoice);
        if (course.getCourseType() != CourseType.OFFLINE) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Chỉ xác nhận chuyển khoản cho khóa OFFLINE");
        }
        ensureCourseAcceptsEnrollment(course);
        if (transactionReference == null || transactionReference.isBlank()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Vui lòng nhập mã giao dịch ngân hàng");
        }
        if (invoiceNeedsCapacity(invoice)) {
            ensureOfflineInvoiceCapacity(course, invoice.getId());
        }

        invoice.setPaymentMethod(PaymentMethod.BANK_TRANSFER);
        invoice.setTransactionReference(transactionReference.trim());
        invoice.setStatus(InvoiceStatus.PAID);
        invoice.setPaidAt(LocalDateTime.now());
        invoice.setConfirmedBy(SecurityUtils.requireCurrentAccountId());
        if (proofUrl != null && !proofUrl.isBlank()) {
            invoice.setPaymentProofUrl(proofUrl.trim());
        }
        Invoice saved = invoiceRepository.save(invoice);
        eventPublisher.publishEvent(new InvoicePaidEvent(saved.getId()));
        return InvoiceResponse.from(saved);
    }

    @Override
    @Transactional
    public InvoiceResponse extendDueDate(Long invoiceId, ExtendInvoiceDueDateRequest request) {
        requireFinanceStaff();
        Invoice snapshot = invoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Hóa đơn không tồn tại"));
        Course course = lockOfflineCourse(snapshot.getCourseId());
        Invoice invoice = invoiceRepository.findByIdForUpdate(invoiceId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Hóa đơn không tồn tại"));
        requireTuitionInvoice(invoice);
        if (invoice.getPaymentMethod() != PaymentMethod.BANK_TRANSFER) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ gia hạn được hóa đơn học phí thanh toán bằng chuyển khoản");
        }
        // Chấp nhận cả PENDING đã qua hạn: hiển thị là OVERDUE ngay khi hết hạn
        // chứ không đợi job định kỳ cập nhật cột status trong DB.
        if (!isEffectivelyOverdue(invoice, LocalDateTime.now())) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Chỉ gia hạn được hóa đơn đã quá hạn thanh toán");
        }
        ensureCourseAcceptsEnrollment(course);
        if (course.getCourseType() != CourseType.OFFLINE || request.getDueAt() == null
                || !request.getDueAt().isAfter(LocalDateTime.now())
                || (invoice.getCreatedAt() != null && request.getDueAt().isBefore(invoice.getCreatedAt()))) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "Hạn thanh toán phải ở tương lai và không được trước ngày tạo hóa đơn");
        }
        ensureOfflineInvoiceCapacity(course, invoice.getId());
        invoice.setDueAt(request.getDueAt());
        invoice.setStatus(InvoiceStatus.PENDING);
        invoice.setDueReminderSentAt(null);
        Invoice saved = invoiceRepository.save(invoice);
        eventPublisher.publishEvent(new InvoiceExtendedEvent(saved.getId()));
        return InvoiceResponse.from(saved);
    }

    @Override
    @Transactional
    public InvoiceResponse cancel(Long invoiceId, CancelInvoiceRequest request) {
        requireFinanceStaff();
        Invoice snapshot = invoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Hóa đơn không tồn tại"));
        lockOfflineCourse(snapshot.getCourseId());
        Invoice invoice = invoiceRepository.findByIdForUpdate(invoiceId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Hóa đơn không tồn tại"));
        requireTuitionInvoice(invoice);
        if (invoice.getPaymentMethod() != PaymentMethod.BANK_TRANSFER) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ hủy được hóa đơn học phí thanh toán bằng chuyển khoản");
        }
        if (invoice.getStatus() != InvoiceStatus.PENDING && invoice.getStatus() != InvoiceStatus.OVERDUE) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Chỉ hủy hóa đơn PENDING hoặc OVERDUE");
        }
        invoice.setStatus(InvoiceStatus.CANCELLED);
        invoice.setReason(request.getReason().trim());
        Invoice saved = invoiceRepository.save(invoice);
        eventPublisher.publishEvent(new com.ecms_web_application.OC01.event.InvoiceCancelledEvent(saved.getId()));
        return InvoiceResponse.from(saved);
    }

    @Override
    @Transactional
    public RequestDetailResponse submitRefundApprovalRequest(Long invoiceId, SubmitRefundApprovalRequest request) {
        requireFinanceStaff();
        validateRefundApprovalRequest(invoiceId, request);

        Invoice original = getInvoice(invoiceId);
        RequestCreateRequest req = new RequestCreateRequest();
        req.setRequestType(RequestType.INVOICE_REFUND.name());
        req.setTargetEntityId(invoiceId);
        req.setTitle("Yêu cầu duyệt hoàn tiền hóa đơn " + original.getInvoiceCode());
        req.setDescription(request.getReason() != null ? request.getReason().trim() : null);

        Map<String, Object> payload = new HashMap<>();
        payload.put("amount", request.getAmount());
        payload.put("reason", request.getReason() != null ? request.getReason().trim() : null);
        req.setPayload(payload);

        RequestDetailResponse created = requestService.create(req);
        eventPublisher.publishEvent(new RefundApprovalRequestedEvent(
                created.getId(), invoiceId, SecurityUtils.requireCurrentAccountId()));
        auditLogService.log("REFUND_APPROVAL_REQUEST", "Invoice", invoiceId,
                "Gửi yêu cầu duyệt hoàn tiền cho hóa đơn " + original.getInvoiceCode()
                        + " với số tiền dự kiến " + request.getAmount());
        return created;
    }

    @Override
    @Transactional(readOnly = true)
    public void validateRefundApprovalRequest(Long invoiceId, SubmitRefundApprovalRequest request) {
        Invoice original = invoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Hóa đơn không tồn tại"));
        requireTuitionInvoice(original);
        if (original.getStatus() != InvoiceStatus.PAID) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Chỉ hoàn tiền cho hóa đơn đã PAID");
        }
        Course originalCourse = getCourse(original.getCourseId());
        if (originalCourse.getCourseType() != CourseType.OFFLINE) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Chỉ hoàn tiền cho hóa đơn khóa OFFLINE");
        }
        ensureRefundBeforeCourseEnd(originalCourse, null);
        if (invoiceRepository.existsByOriginalInvoiceId(original.getId())) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Hóa đơn gốc đã có chứng từ hoàn tiền");
        }
        if (request == null || request.getAmount() == null
                || request.getAmount().compareTo(BigDecimal.ZERO) <= 0
                || request.getAmount().compareTo(original.getAmount()) > 0) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Số tiền hoàn phải lớn hơn 0 và không vượt số tiền đã thu");
        }
        if (request.getReason() == null || request.getReason().trim().isEmpty()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Vui lòng nhập lý do hoàn tiền");
        }
    }

    @Override
    @Transactional(readOnly = true)
    public RefundApprovalStatusResponse getRefundApprovalStatus(Long invoiceId) {
        requireFinanceStaff();
        Invoice original = getInvoice(invoiceId);
        requireTuitionInvoice(original);
        Request latest = requestRepository.findLatestByTargetAndType("INVOICE", invoiceId, RequestType.INVOICE_REFUND)
                .orElse(null);
        if (latest == null) {
            return RefundApprovalStatusResponse.none();
        }
        String status = switch (latest.getStatus()) {
            case PENDING -> "PENDING_APPROVAL";
            case APPROVED -> "APPROVED";
            case REJECTED -> "REJECTED";
            case CANCELLED -> "CANCELLED";
        };
        BigDecimal requestedAmount = null;
        String reason = null;
        if (latest.getPayload() != null) {
            Object amount = latest.getPayload().get("amount");
            if (amount instanceof Number n) requestedAmount = BigDecimal.valueOf(n.doubleValue());
            else if (amount != null) {
                try { requestedAmount = new BigDecimal(String.valueOf(amount)); } catch (NumberFormatException ignored) {}
            }
            Object payloadReason = latest.getPayload().get("reason");
            reason = payloadReason == null ? null : String.valueOf(payloadReason);
        }
        boolean canRecordRefund = latest.getStatus() == RequestStatus.APPROVED
                && !invoiceRepository.existsByOriginalInvoiceId(invoiceId);
        return new RefundApprovalStatusResponse(
                status,
                latest.getId(),
                latest.getRequestCode(),
                latest.getCreatedAt(),
                latest.getRejectReason(),
                latest.getResolvedAt(),
                requestedAmount,
                reason,
                canRecordRefund);
    }

    @Override
    @Transactional
    public InvoiceResponse recordApprovedRefund(Long invoiceId, RefundInvoiceRequest request) {
        requireFinanceStaff();
        Request approved = requestRepository.findLatestByTargetAndTypeAndStatus(
                "INVOICE", invoiceId, RequestType.INVOICE_REFUND, RequestStatus.APPROVED)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.CONFLICT,
                        "Hóa đơn chưa có yêu cầu hoàn tiền được phê duyệt"));
        if (invoiceRepository.existsByOriginalInvoiceId(invoiceId)) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Hóa đơn gốc đã có chứng từ hoàn tiền");
        }
        // Nếu khi gửi duyệt có số tiền dự kiến, lần ghi nhận phải khớp để đảm bảo đúng phê duyệt.
        if (approved.getPayload() != null && approved.getPayload().get("amount") != null && request != null) {
            try {
                BigDecimal approvedAmount = new BigDecimal(String.valueOf(approved.getPayload().get("amount")));
                if (request.getAmount() == null || approvedAmount.compareTo(request.getAmount()) != 0) {
                    throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                            "Số tiền hoàn phải đúng số tiền đã được phê duyệt (" + approvedAmount.toPlainString() + ")");
                }
            } catch (NumberFormatException ignored) {
                // bỏ qua nếu payload cũ không hợp lệ, vẫn validate theo hóa đơn gốc ở doRefund
            }
        }
        validateRefundRecordRequest(request);
        Long actorId = SecurityUtils.requireCurrentAccountId();
        InvoiceResponse response = doRefund(invoiceId, request, actorId);
        auditLogService.log("REFUND_RECORDED", "Invoice", invoiceId,
                "Ghi nhận hoàn tiền đã thực hiện cho hóa đơn (theo yêu cầu " + approved.getRequestCode() + ")");
        return response;
    }

    private void validateRefundRecordRequest(RefundInvoiceRequest request) {
        if (request == null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Thiếu thông tin hoàn tiền");
        }
        if (request.getPaymentMethod() == null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Vui lòng chọn phương thức hoàn tiền");
        }
        if (request.getReason() == null || request.getReason().trim().isEmpty()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Vui lòng nhập lý do hoàn tiền");
        }
        if (request.getProofUrl() == null || request.getProofUrl().trim().isEmpty()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Vui lòng tải ảnh minh chứng hoàn tiền");
        }
        if (request.getPayerName() == null || request.getPayerName().trim().isEmpty()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Vui lòng nhập họ tên người nhận hoàn");
        }
        // Email người nhận hoàn không bắt buộc: để trống sẽ lấy mặc định từ hóa đơn gốc /
        // hồ sơ học viên (xem resolveRefundEmail).
        if (request.getRefundedAt() != null && request.getRefundedAt().isAfter(LocalDateTime.now())) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Ngày hoàn tiền không được ở tương lai");
        }
    }

    private InvoiceResponse doRefund(Long invoiceId, RefundInvoiceRequest request, Long actorId) {
        Invoice original = invoiceRepository.findByIdForUpdate(invoiceId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Hóa đơn không tồn tại"));
        requireTuitionInvoice(original);
        if (original.getStatus() != InvoiceStatus.PAID) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Chỉ hoàn tiền cho hóa đơn đã PAID");
        }
        Course originalCourse = getCourse(original.getCourseId());
        if (originalCourse.getCourseType() != CourseType.OFFLINE) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Chỉ hoàn tiền cho hóa đơn khóa OFFLINE");
        }
        ensureRefundBeforeCourseEnd(originalCourse, request.getRefundedAt());
        if (request.getAmount() == null || request.getAmount().compareTo(BigDecimal.ZERO) <= 0
                || request.getAmount().compareTo(original.getAmount()) > 0) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Số tiền hoàn phải lớn hơn 0 và không vượt số tiền đã thu");
        }
        if (invoiceRepository.existsByOriginalInvoiceId(original.getId())) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Hóa đơn gốc đã có chứng từ hoàn tiền");
        }

        String refundEmail = resolveRefundEmail(original, request.getPayerEmail());
        if (refundEmail == null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "Hóa đơn gốc chưa có email người nhận; vui lòng nhập email người nhận hoàn");
        }

        Invoice refund = new Invoice();
        refund.setInvoiceCode(generateInvoiceCode());
        refund.setType(InvoiceType.REFUND);
        refund.setOriginalInvoiceId(original.getId());
        refund.setStudentId(original.getStudentId());
        refund.setLeadId(original.getLeadId());
        refund.setPayerName(request.getPayerName() != null ? request.getPayerName().trim() : null);
        refund.setPayerEmail(refundEmail);
        refund.setPayerPhone(trimToNull(request.getPayerPhone()));
        refund.setCourseId(original.getCourseId());
        refund.setAmount(request.getAmount());
        refund.setStatus(InvoiceStatus.PAID);
        refund.setPaymentMethod(request.getPaymentMethod());
        refund.setTransactionReference(trimToNull(request.getTransactionReference()));
        refund.setPaidAt(request.getRefundedAt() != null ? request.getRefundedAt() : LocalDateTime.now());
        refund.setConfirmedBy(actorId);
        refund.setCreatedBy(actorId);
        refund.setReason(request.getReason() != null ? request.getReason().trim() : null);
        refund.setPaymentProofUrl(request.getProofUrl() != null ? request.getProofUrl().trim() : null);
        Invoice saved = invoiceRepository.save(refund);

        auditLogService.log("REFUND", "Invoice", saved.getId(),
                "Hoàn tiền cho hóa đơn " + original.getInvoiceCode() + " với số tiền " + saved.getAmount());

        enrollmentService.terminateForRefund(original.getId(), actorId,
                "Hoàn tiền hóa đơn " + original.getInvoiceCode()
                        + " - Lý do: " + saved.getReason());

        eventPublisher.publishEvent(new InvoiceRefundedEvent(saved.getId()));
        return toResponse(saved);
    }

    /**
     * Email nhận xác nhận hoàn tiền: ưu tiên email kế toán nhập, sau đó email trên hóa đơn gốc,
     * rồi email hồ sơ học viên / lead của hóa đơn gốc. Trả null khi không xác định được email.
     */
    private String resolveRefundEmail(Invoice original, String requestedEmail) {
        String requested = trimToNull(requestedEmail);
        if (requested != null) {
            return requested;
        }
        String invoiceEmail = trimToNull(original.getPayerEmail());
        if (invoiceEmail != null) {
            return invoiceEmail;
        }
        if (original.getStudentId() != null) {
            String studentEmail = studentRepository.findById(original.getStudentId())
                    .map(Student::getEmail)
                    .map(this::trimToNull)
                    .orElse(null);
            if (studentEmail != null) {
                return studentEmail;
            }
        }
        if (original.getLeadId() != null) {
            String leadEmail = leadRepository.findById(original.getLeadId())
                    .map(Lead::getEmail)
                    .map(this::trimToNull)
                    .orElse(null);
            if (leadEmail != null) {
                return leadEmail;
            }
        }
        return null;
    }

    private void ensureRefundBeforeCourseEnd(Course course, LocalDateTime refundedAt) {
        LocalDate endDate = course.getEndDate();
        if (endDate == null) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Khóa học chưa có ngày kết thúc nên chưa thể xác định thời hạn hoàn tiền");
        }
        LocalDate todayInVietnam = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        if (!todayInVietnam.isBefore(endDate)) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Không thể hoàn tiền từ ngày kết thúc khóa học trở đi");
        }
        if (refundedAt != null && !refundedAt.toLocalDate().isBefore(endDate)) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "Ngày hoàn tiền thực tế phải trước ngày kết thúc khóa học");
        }
    }

    private InvoiceResponse toResponse(Invoice invoice) {
        return toResponse(invoice, loadResponseContext(List.of(invoice)));
    }

    /**
     * Nạp trước học viên/lead/tài khoản/khóa học/hóa đơn gốc cho cả trang bằng vài query,
     * thay vì mỗi dòng hóa đơn lại truy vấn riêng (N+1).
     */
    private InvoiceResponseContext loadResponseContext(List<Invoice> invoices) {
        if (invoices.isEmpty()) {
            return new InvoiceResponseContext(Map.of(), Map.of(), Map.of(), Map.of());
        }

        Set<Long> studentIds = new HashSet<>();
        Set<Long> leadIds = new HashSet<>();
        Set<Long> courseIds = new HashSet<>();
        Set<Long> originalInvoiceIds = new HashSet<>();
        for (Invoice invoice : invoices) {
            addIfPresent(studentIds, invoice.getStudentId());
            addIfPresent(leadIds, invoice.getLeadId());
            addIfPresent(courseIds, invoice.getCourseId());
            addIfPresent(originalInvoiceIds, invoice.getOriginalInvoiceId());
        }

        Map<Long, Student> students = studentIds.isEmpty() ? Map.of()
                : studentRepository.findAllById(studentIds).stream()
                        .collect(Collectors.toMap(Student::getId, student -> student));
        Map<Long, Lead> leads = leadIds.isEmpty() ? Map.of()
                : leadRepository.findAllById(leadIds).stream()
                        .collect(Collectors.toMap(Lead::getId, lead -> lead));
        Map<Long, Course> courses = courseIds.isEmpty() ? Map.of()
                : courseRepository.findAllById(courseIds).stream()
                        .collect(Collectors.toMap(Course::getId, course -> course));
        Map<Long, Invoice> originalInvoices = originalInvoiceIds.isEmpty() ? Map.of()
                : invoiceRepository.findAllById(originalInvoiceIds).stream()
                        .collect(Collectors.toMap(Invoice::getId, invoice -> invoice));
        return new InvoiceResponseContext(students, leads, courses, originalInvoices);
    }

    private void addIfPresent(Set<Long> ids, Long id) {
        if (id != null) {
            ids.add(id);
        }
    }

    private InvoiceResponse toResponse(Invoice invoice, InvoiceResponseContext context) {
        String name = invoice.getPayerName(), email = invoice.getPayerEmail(), phone = invoice.getPayerPhone();
        if (email == null && invoice.getStudentId() != null) {
            Student student = context.students().get(invoice.getStudentId());
            if (student != null) { name = student.getFullName(); email = student.getEmail(); phone = student.getPhone(); }
        } else if (email == null && invoice.getLeadId() != null) {
            Lead lead = context.leads().get(invoice.getLeadId());
            if (lead != null) { name = lead.getFullName(); email = lead.getEmail(); phone = lead.getPhone(); }
        }
        Course course = invoice.getCourseId() == null ? null : context.courses().get(invoice.getCourseId());
        Invoice original = invoice.getOriginalInvoiceId() == null ? null
                : context.originalInvoices().get(invoice.getOriginalInvoiceId());
        return InvoiceResponse.from(invoice, name, email, phone,
                course == null ? null : course.getTitle(), course == null ? null : course.getCourseType(),
                original == null ? null : original.getInvoiceCode());
    }

    private record InvoiceResponseContext(
            Map<Long, Student> students,
            Map<Long, Lead> leads,
            Map<Long, Course> courses,
            Map<Long, Invoice> originalInvoices
    ) {
    }

    private Specification<Invoice> buildSearchSpecification(InvoiceType type, InvoiceStatus status, CourseType courseType,
            Long courseId, Long studentId, Long leadId, Long ownerStudentId, Long ownerLeadId,
            String ownerEmail, String ownerPhone, String search, boolean refundable, boolean hideUnpaidCheckout) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (hideUnpaidCheckout) {
                predicates.add(cb.or(
                        cb.equal(root.get("status"), InvoiceStatus.PAID),
                        cb.isNotNull(root.get("dueAt"))));
            }
            if (type != null) {
                predicates.add(cb.equal(root.get("type"), type));
            }
            if (status != null) {
                if (status == InvoiceStatus.PENDING) {
                    // "Chờ thanh toán" = PENDING và chưa qua hạn thanh toán, khớp trạng thái hiển thị.
                    predicates.add(cb.equal(root.get("status"), InvoiceStatus.PENDING));
                    predicates.add(cb.or(cb.isNull(root.get("dueAt")),
                            cb.greaterThan(root.get("dueAt"), LocalDateTime.now())));
                } else if (status == InvoiceStatus.OVERDUE) {
                    // "Quá hạn" = OVERDUE đã lưu hoặc PENDING đã qua hạn (job cập nhật DB có thể chưa chạy).
                    predicates.add(cb.or(
                            cb.equal(root.get("status"), InvoiceStatus.OVERDUE),
                            cb.and(cb.equal(root.get("status"), InvoiceStatus.PENDING),
                                    cb.lessThanOrEqualTo(root.get("dueAt"), LocalDateTime.now()))));
                } else {
                    predicates.add(cb.equal(root.get("status"), status));
                }
            }
            if (refundable) {
                predicates.add(cb.equal(root.get("type"), InvoiceType.TUITION_PAYMENT));
                predicates.add(cb.equal(root.get("status"), InvoiceStatus.PAID));
                // Hoàn tiền chỉ áp dụng cho khóa OFFLINE.
                var offlineCourseQuery = query.subquery(Long.class);
                var offlineCourse = offlineCourseQuery.from(Course.class);
                offlineCourseQuery.select(offlineCourse.get("id"))
                        .where(cb.equal(offlineCourse.get("courseType"), CourseType.OFFLINE));
                predicates.add(root.get("courseId").in(offlineCourseQuery));
                if (query != null) {
                    var refundQuery = query.subquery(Long.class);
                    var refund = refundQuery.from(Invoice.class);
                    refundQuery.select(refund.get("id")).where(
                            cb.equal(refund.get("originalInvoiceId"), root.get("id")),
                            cb.equal(refund.get("type"), InvoiceType.REFUND));
                    predicates.add(cb.not(cb.exists(refundQuery)));
                }
            }
            if (courseType != null) {
                var courseTypeQuery = query.subquery(Long.class);
                var course = courseTypeQuery.from(Course.class);
                courseTypeQuery.select(course.get("id"))
                        .where(cb.equal(course.get("courseType"), courseType));
                predicates.add(root.get("courseId").in(courseTypeQuery));
            }
            if (courseId != null) {
                predicates.add(cb.equal(root.get("courseId"), courseId));
            }
            if (studentId != null) {
                predicates.add(cb.equal(root.get("studentId"), studentId));
            }
            if (leadId != null) {
                predicates.add(cb.equal(root.get("leadId"), leadId));
            }
            if (ownerStudentId != null) {
                List<Predicate> ownerPredicates = new ArrayList<>();
                ownerPredicates.add(cb.equal(root.get("studentId"), ownerStudentId));
                if (ownerLeadId != null) {
                    ownerPredicates.add(cb.equal(root.get("leadId"), ownerLeadId));
                }
                var linkedLeadQuery = query.subquery(Long.class);
                var linkedLead = linkedLeadQuery.from(Lead.class);
                List<Predicate> linkedLeadOwners = new ArrayList<>();
                linkedLeadOwners.add(cb.equal(linkedLead.get("studentId"), ownerStudentId));
                if (ownerEmail != null && !ownerEmail.isBlank()) {
                    linkedLeadOwners.add(cb.equal(cb.lower(linkedLead.get("email")), ownerEmail.trim().toLowerCase(Locale.ROOT)));
                }
                if (ownerPhone != null && !ownerPhone.isBlank()) {
                    linkedLeadOwners.add(cb.equal(linkedLead.get("phone"), ownerPhone.trim()));
                }
                linkedLeadQuery.select(linkedLead.get("id")).where(
                        cb.or(linkedLeadOwners.toArray(Predicate[]::new)));
                ownerPredicates.add(root.get("leadId").in(linkedLeadQuery));
                predicates.add(cb.or(ownerPredicates.toArray(Predicate[]::new)));
            }
            if (search != null && !search.isBlank()) {
                String pattern = "%" + search.trim().toLowerCase() + "%";
                var studentQuery = query.subquery(Long.class);
                var student = studentQuery.from(com.ecms_web_application.OC01.entity.Student.class);
                studentQuery.select(student.get("id")).where(cb.or(
                        cb.like(cb.lower(student.get("fullName")), pattern),
                        cb.like(cb.lower(student.get("email")), pattern),
                        cb.like(cb.lower(student.get("studentCode")), pattern)));
                var leadQuery = query.subquery(Long.class);
                var lead = leadQuery.from(com.ecms_web_application.OC01.entity.Lead.class);
                leadQuery.select(lead.get("id")).where(cb.or(
                        cb.like(cb.lower(lead.get("fullName")), pattern),
                        cb.like(cb.lower(lead.get("email")), pattern),
                        cb.like(cb.lower(lead.get("phone")), pattern)));
                var courseQuery = query.subquery(Long.class);
                var course = courseQuery.from(Course.class);
                courseQuery.select(course.get("id")).where(cb.or(
                        cb.like(cb.lower(course.get("title")), pattern), cb.like(cb.lower(course.get("code")), pattern)));
                var originalInvoiceQuery = query.subquery(Long.class);
                var originalInvoice = originalInvoiceQuery.from(Invoice.class);
                originalInvoiceQuery.select(originalInvoice.get("id"))
                        .where(cb.like(cb.lower(originalInvoice.get("invoiceCode")), pattern));
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("invoiceCode")), pattern),
                        cb.like(cb.lower(root.get("payerName")), pattern),
                        cb.like(cb.lower(root.get("payerEmail")), pattern),
                        cb.like(cb.lower(root.get("payerPhone")), pattern),
                        root.get("studentId").in(studentQuery), root.get("leadId").in(leadQuery),
                        root.get("courseId").in(courseQuery),
                        root.get("originalInvoiceId").in(originalInvoiceQuery)));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }

    private Course getCourse(Long courseId) {
        return courseRepository.findById(courseId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
    }

    private Course lockOfflineCourse(Long courseId) {
        Course course = courseRepository.findByIdForUpdate(courseId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
        if (course.getCourseType() != CourseType.OFFLINE) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Thao tác này chỉ áp dụng cho khóa OFFLINE");
        }
        return course;
    }

    private void ensureCourseAcceptsEnrollment(Course course) {
        if (course.getStatus() != CourseStatus.PUBLISHED && course.getStatus() != CourseStatus.ONGOING) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ khóa PUBLISHED hoặc ONGOING mới được tạo/xác nhận hóa đơn ghi danh "
                            + "(trạng thái hiện tại: " + course.getStatus() + ")");
        }
    }

    private void ensureCourseOpenForNewLeadInvoice(Course course) {
        if (course.getStatus() != CourseStatus.PUBLISHED) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ khóa PUBLISHED đang mở ghi danh mới được tạo hóa đơn cho lead "
                            + "(trạng thái hiện tại: " + course.getStatus() + ")");
        }
    }

    /**
     * Ưu tiên hóa đơn PENDING do tư vấn viên tạo từ lead: nếu số chỗ còn lại không đủ cho
     * các hóa đơn lead đang chờ, checkout công khai không được tạo thêm hóa đơn cạnh tranh.
     * Hóa đơn checkout có dueAt = null nên không bị tính vào đây; người dùng vẫn có thể
     * mở lại chính hóa đơn lead của mình qua luồng reuse ở trên.
     */
    private void ensureLeadInvoicePriorityForCheckout(Course course) {
        Integer maximum = course.getMaxStudents();
        if (maximum == null || maximum <= 0) return;
        long leadPending = invoiceRepository.countEffectiveLeadPendingInvoicesByCourse(
                course.getId(), InvoiceType.TUITION_PAYMENT, InvoiceStatus.PENDING,
                InvoiceType.REFUND, InvoiceStatus.PAID, LocalDateTime.now());
        if (leadPending == 0) return;
        long enrolled = enrollmentRepository.countByCourseIdAndStatusIn(
                course.getId(), SEAT_HOLDING_STATUSES);
        long current = course.getCurrentStudents() == null ? 0 : course.getCurrentStudents();
        long freeSeats = Math.max(0, maximum - Math.max(enrolled, current));
        if (leadPending >= freeSeats) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Khóa học đang có hóa đơn chờ thanh toán từ tư vấn; vui lòng ưu tiên thanh toán hóa đơn đó trước");
        }
    }

    /** Use the same occupancy rule as the available-seats response for OFFLINE courses. */
    private void ensureOfflineInvoiceCapacity(Course course, Long excludedInvoiceId) {
        Integer maximum = course.getMaxStudents();
        if (maximum == null || maximum <= 0) return;
        long effectiveInvoices = invoiceRepository.countEffectiveTuitionInvoicesByCourse(
                course.getId(), InvoiceType.TUITION_PAYMENT, InvoiceStatus.PENDING, InvoiceStatus.PAID,
                InvoiceType.REFUND, LocalDateTime.now(), excludedInvoiceId);
        long enrolledCount = enrollmentRepository.countByCourseIdAndStatusIn(
                course.getId(), SEAT_HOLDING_STATUSES);
        int currentStudents = course.getCurrentStudents() != null ? course.getCurrentStudents() : 0;
        long occupiedSeats = Math.max(effectiveInvoices, Math.max(enrolledCount, currentStudents));
        if (occupiedSeats >= maximum) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Khóa học đã đủ sĩ số; không thể tạo hoặc kích hoạt hóa đơn mới");
        }
    }

    private boolean invoiceNeedsCapacity(Invoice invoice) {
        return isEffectivelyOverdue(invoice, LocalDateTime.now());
    }

    /** OVERDUE đã lưu, hoặc PENDING đã qua hạn thanh toán (chưa kịp job cập nhật DB). */
    private boolean isEffectivelyOverdue(Invoice invoice, LocalDateTime now) {
        return invoice.getStatus() == InvoiceStatus.OVERDUE
                || (invoice.getStatus() == InvoiceStatus.PENDING
                && invoice.getDueAt() != null && !invoice.getDueAt().isAfter(now));
    }

    private Invoice getInvoice(Long invoiceId) {
        return invoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Hóa đơn không tồn tại"));
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private void requireTuitionInvoice(Invoice invoice) {
        if (invoice.getType() != InvoiceType.TUITION_PAYMENT) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Thao tác này chỉ áp dụng cho hóa đơn thu học phí");
        }
    }

    private void requirePayable(Invoice invoice) {
        if (invoice.getStatus() != InvoiceStatus.PENDING && invoice.getStatus() != InvoiceStatus.OVERDUE) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Hóa đơn không ở trạng thái có thể thanh toán");
        }
    }

    private void requireAdmin() {
        if (!SecurityUtils.hasRole("ADMIN")) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, "Thao tác này chỉ dành cho nhân viên quản lý học phí");
        }
    }

    private boolean isFinanceStaff() {
        return SecurityUtils.hasRole("ADMIN") || SecurityUtils.hasRole("ACCOUNTANT");
    }

    private void requireFinanceStaff() {
        if (!isFinanceStaff()) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, "Thao tác này chỉ dành cho nhân viên tài chính");
        }
    }

    private void requireAdminOrConsultant() {
        if (!SecurityUtils.hasRole("ADMIN") && !SecurityUtils.hasRole("CONSULTANT")
                && !SecurityUtils.hasRole("CONSULTANT_MANAGER") && !SecurityUtils.hasRole("ACCOUNTANT")) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN,
                    "Chỉ ADMIN, ACCOUNTANT, CONSULTANT hoặc CONSULTANT_MANAGER được tạo hóa đơn từ lead");
        }
    }

    private void requireCanView(Invoice invoice) {
        if (isFinanceStaff()) return;
        Long accountId = SecurityUtils.requireCurrentAccountId();
        Student owner = studentRepository.findByUserId(accountId).orElse(null);
        boolean ownsAsStudent = owner != null && (owner.getId().equals(invoice.getStudentId())
                || (invoice.getLeadId() != null && (invoice.getLeadId().equals(owner.getLeadId())
                || leadRepository.findById(invoice.getLeadId())
                .map(lead -> owner.getId().equals(lead.getStudentId())
                        || sameContact(lead.getEmail(), owner.getEmail())
                        || sameContact(lead.getPhone(), owner.getPhone()))
                .orElse(false))));
        if (!ownsAsStudent) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, "Bạn không có quyền xem hóa đơn này");
        }
    }

    private boolean sameContact(String left, String right) {
        return left != null && right != null && left.trim().equalsIgnoreCase(right.trim());
    }

    private String generateInvoiceCode() {
        String date = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMddHHmmss"));
        return "INV-" + date + "-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
    }
}
