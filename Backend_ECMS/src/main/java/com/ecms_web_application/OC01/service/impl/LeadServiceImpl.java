package com.ecms_web_application.OC01.service.impl;

import com.ecms_web_application.OC01.config.SecurityUtils;
import com.ecms_web_application.OC01.dto.request.LeadAssignRequest;
import com.ecms_web_application.OC01.dto.request.LeadCreateRequest;
import com.ecms_web_application.OC01.dto.request.LeadInteractionCreateRequest;
import com.ecms_web_application.OC01.dto.request.LeadPlacementTestCreateRequest;
import com.ecms_web_application.OC01.dto.request.LeadUpdateRequest;
import com.ecms_web_application.OC01.dto.request.PublicLeadRegisterRequest;
import com.ecms_web_application.OC01.dto.response.LeadDetailResponse;
import com.ecms_web_application.OC01.dto.response.LeadInteractionResponse;
import com.ecms_web_application.OC01.dto.response.LeadPlacementTestResponse;
import com.ecms_web_application.OC01.dto.response.LeadResponse;
import com.ecms_web_application.OC01.dto.request.NotificationRequest;
import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.entity.Lead;
import com.ecms_web_application.OC01.entity.LeadAssignmentLog;
import com.ecms_web_application.OC01.entity.LeadInteraction;
import com.ecms_web_application.OC01.entity.Student;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.enums.InvoiceStatus;
import com.ecms_web_application.OC01.entity.enums.InvoiceType;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import com.ecms_web_application.OC01.dto.response.ConsultantResponse;
import com.ecms_web_application.OC01.dto.response.ConsultantPerformanceResponse;
import com.ecms_web_application.OC01.dto.response.LeadStatisticsResponse;
import com.ecms_web_application.OC01.repository.AccountRepository;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.InvoiceRepository;
import com.ecms_web_application.OC01.repository.LeadAssignmentLogRepository;
import com.ecms_web_application.OC01.repository.LeadRepository;
import com.ecms_web_application.OC01.repository.NotificationRecipientRepository;
import com.ecms_web_application.OC01.repository.StudentRepository;
import com.ecms_web_application.OC01.service.LeadService;
import com.ecms_web_application.OC01.service.NotificationService;
import com.ecms_web_application.OC01.service.ai.LeadScoringHelper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.DataFormatter;
import org.apache.poi.ss.usermodel.FillPatternType;
import org.apache.poi.ss.usermodel.Font;
import org.apache.poi.ss.usermodel.IndexedColors;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class LeadServiceImpl implements LeadService {

    private static final List<InvoiceStatus> ACTIVE_INVOICE_STATUSES = List.of(
            InvoiceStatus.PENDING, InvoiceStatus.PAID, InvoiceStatus.OVERDUE);

    private final LeadRepository leadRepository;
    private final LeadAssignmentLogRepository assignmentLogRepository;
    private final AccountRepository accountRepository;
    private final InvoiceRepository invoiceRepository;
    private final CourseRepository courseRepository;
    private final NotificationService notificationService;
    private final NotificationRecipientRepository notificationRecipientRepository;
    private final StudentRepository studentRepository;
    private final SimpMessagingTemplate messagingTemplate;

    @Value("${app.lead.sla-reclaim-hours:4}")
    private int slaReclaimHours;

    @Override
    @Transactional(readOnly = true)
    public Page<LeadResponse> search(String search, String status, Long courseId, Long sourceId, Long consultantId,
            Boolean inQueue, Boolean hasOpenInvoice, String followUpFilter, Pageable pageable) {
        if (pageable.getSort().isUnsorted()) {
            pageable = PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(),
                    Sort.by("createdAt").descending());
        }
        // Nếu người dùng là role LEAD hoặc CONSULTANT (Tư vấn viên), tự động chỉ xem khách hàng được
        // giao cho mình
        if (SecurityUtils.hasRole("LEAD") || SecurityUtils.hasRole("CONSULTANT")) {
            consultantId = SecurityUtils.getCurrentAccountId();
            inQueue = false;
        }

        Boolean hasFollowUp = null;
        LocalDateTime followUpFrom = LocalDateTime.of(1970, 1, 1, 0, 0);
        LocalDateTime followUpTo = LocalDateTime.of(2999, 12, 31, 23, 59);
        if (followUpFilter != null && !followUpFilter.isBlank()) {
            switch (followUpFilter.trim().toUpperCase(Locale.ROOT)) {
                case "TODAY" -> {
                    hasFollowUp = true;
                    followUpFrom = LocalDate.now().atStartOfDay();
                    followUpTo = LocalDate.now().atTime(LocalTime.MAX);
                }
                case "OVERDUE" -> {
                    hasFollowUp = true;
                    followUpTo = LocalDateTime.now();
                }
                case "HAS_SCHEDULE" -> hasFollowUp = true;
                default -> {}
            }
        }

        Map<Long, ConsultantResponse> consultantMap = getConsultantMap();
        Page<Lead> leads = leadRepository.searchLeads(
                emptyToNull(status), courseId, consultantId, inQueue, hasFollowUp, followUpFrom, followUpTo,
                hasOpenInvoice, InvoiceType.TUITION_PAYMENT, ACTIVE_INVOICE_STATUSES, emptyToNull(search), pageable);

        Set<Long> leadIds = new HashSet<>();
        leads.getContent().forEach(lead -> leadIds.add(lead.getId()));

        Set<Long> leadIdsWithInvoice = new HashSet<>();
        Set<Long> leadIdsWithPaidInvoice = new HashSet<>();
        Set<Long> leadIdsWithEnrollment = new HashSet<>();
        if (!leadIds.isEmpty()) {
            leadIdsWithInvoice.addAll(invoiceRepository.findLeadIdsWithActiveInvoice(
                    leadIds, InvoiceType.TUITION_PAYMENT, ACTIVE_INVOICE_STATUSES));
            leadIdsWithPaidInvoice.addAll(invoiceRepository.findLeadIdsWithPaidInvoiceForCurrentCourse(
                    leadIds, InvoiceType.TUITION_PAYMENT, InvoiceStatus.PAID));
            leadIdsWithEnrollment.addAll(invoiceRepository.findLeadIdsWithEnrollmentForCurrentCourse(
                    leadIds, InvoiceType.TUITION_PAYMENT, InvoiceStatus.PAID));
        }
        return leads.map(lead -> {
            LeadResponse response = toResponse(lead, consultantMap);
            boolean openInvoice = leadIdsWithInvoice.contains(lead.getId());
            response.setHasOpenInvoice(openInvoice);
            response.setHasPaidInvoice(leadIdsWithPaidInvoice.contains(lead.getId()));
            response.setHasEnrollment(leadIdsWithEnrollment.contains(lead.getId()));
            var score = LeadScoringHelper.evaluate(lead, openInvoice, response.getMatchedStudentId());
            response.setLeadScore(score.score());
            response.setLeadScoreTier(score.tier());
            return response;
        });
    }

    @Override
    @Transactional(readOnly = true)
    public LeadResponse getById(Long id) {
        Lead lead = findLeadById(id);
        LeadResponse response = toResponse(lead, hasOpenInvoice(lead.getId()));
        setPurchaseStatus(response, lead);
        return response;
    }

    @Override
    @Transactional(readOnly = true)
    public LeadDetailResponse getDetailById(Long id) {
        Lead lead = findLeadById(id);
        LeadDetailResponse detail = new LeadDetailResponse();
        copyPropertiesToResponse(lead, detail, getConsultantMap());
        detail.setHasOpenInvoice(hasOpenInvoice(lead.getId()));
        setPurchaseStatus(detail, lead);

        List<LeadInteractionResponse> interactions = getInteractions(id);
        List<LeadPlacementTestResponse> placementTests = getPlacementTests(id);
        List<LeadAssignmentLog> assignmentLogs = assignmentLogRepository.findByLeadIdOrderByChangedAtDesc(id);

        detail.setInteractions(interactions);
        detail.setPlacementTests(placementTests);
        detail.setAssignmentLogs(assignmentLogs);
        detail.setStatusLogs(new ArrayList<>());
        return detail;
    }

    @Override
    @Transactional
    public LeadResponse create(LeadCreateRequest request) {
        Lead lead = new Lead();
        lead.setFullName(request.getFullName().trim());

        String email = request.getEmail() != null ? request.getEmail().trim().toLowerCase() : null;
        if (email == null || email.isBlank()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Email không được để trống");
        }
        lead.setEmail(email);

        String phone = emptyToNull(request.getPhone());
        if (phone == null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Số điện thoại không được để trống");
        }
        lead.setPhone(phone);

        if (request.getCourseId() == null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Khóa học quan tâm (courseId) là bắt buộc");
        }
        lead.setCourseId(request.getCourseId());

        String sourceName = (request.getSourceName() != null && !request.getSourceName().isBlank())
                ? request.getSourceName().trim()
                : "Website";
        lead.setSourceName(sourceName);

        String channelType = (request.getChannelType() != null && !request.getChannelType().isBlank())
                ? request.getChannelType().trim().toUpperCase()
                : "ONLINE";
        lead.setChannelType(channelType);

        if (request.getAssignedConsultantId() != null) {
            validateConsultant(request.getAssignedConsultantId());
            lead.setClaimedAt(LocalDateTime.now());
        }
        lead.setAssignedConsultantId(request.getAssignedConsultantId());
        lead.setNote(emptyToNull(request.getNote()));

        String status = (request.getStatus() != null && !request.getStatus().isBlank())
                ? request.getStatus().trim().toUpperCase()
                : "NEW";
        if (!"NEW".equals(status) && !"CONSULTED".equals(status)) {
            status = "NEW";
        }
        lead.setStatus(status);
        if ("CONSULTED".equals(status)) {
            lead.setConsultedAt(LocalDateTime.now());
        } else {
            lead.setConsultedAt(null);
        }
        lead.setInteractions(new ArrayList<>());

        Lead saved = leadRepository.save(lead);
        Long currentUserId = SecurityUtils.getCurrentAccountId();

        // Ghi log phân công nếu đã chọn người phụ trách ban đầu
        if (saved.getAssignedConsultantId() != null) {
            recordAssignmentLog(saved.getId(), null, saved.getAssignedConsultantId(), "Phân công tư vấn viên ban đầu",
                    currentUserId);
        }

        // Bắn thông báo Realtime đến Admin & Tư vấn viên
        notifyNewLead(saved);

        log.info("Tạo mới Lead id={}, fullName={}, status={}", saved.getId(), saved.getFullName(), saved.getStatus());
        return toResponse(saved);
    }

    @Override
    @Transactional
    public Long registerPublicLead(PublicLeadRegisterRequest request) {
        // Email/phone: cột NOT NULL trong DB, nhưng form công khai chỉ bắt buộc MỘT
        // trong hai
        // → thiếu field nào thì lưu chuỗi rỗng (khách sẽ được liên hệ qua field còn
        // lại).
        String email = (request.getEmail() == null) ? "" : request.getEmail().trim().toLowerCase();
        String phone = (request.getPhone() == null) ? "" : request.getPhone().trim();
        if (email.isEmpty() && phone.isEmpty()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "Vui lòng nhập ít nhất Số điện thoại hoặc Email để liên hệ");
        }

        // Khóa học phải tồn tại và chưa bị xóa mềm (form chỉ hiển thị khóa hợp lệ)
        Course course = courseRepository.findById(request.getCourseId())
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND,
                        "Khóa học không tồn tại hoặc đã bị gỡ"));
        if (course.getDeletedAt() != null) {
            throw new ErrorHandler(HttpStatus.NOT_FOUND,
                    "Khóa học không tồn tại hoặc đã bị gỡ");
        }

        String fullName = request.getFullName().trim();

        // 1. Trùng SĐT hoặc Email + cùng khóa + Lead cũ còn mở (NEW / IN_PROGRESS) -> gộp vào Lead cũ, tăng số lần liên hệ
        List<String> openStatuses = List.of("NEW", "IN_PROGRESS");
        Optional<Lead> existingOpen = Optional.empty();
        if (!phone.isEmpty()) {
            existingOpen = leadRepository.findFirstByPhoneAndCourseIdAndStatusInOrderByCreatedAtDesc(
                    phone, course.getId(), openStatuses);
        }
        if (existingOpen.isEmpty() && !email.isEmpty()) {
            existingOpen = leadRepository.findFirstByEmailIgnoreCaseAndCourseIdAndStatusInOrderByCreatedAtDesc(
                    email, course.getId(), openStatuses);
        }
        if (existingOpen.isPresent()) {
            Lead existing = existingOpen.get();
            if (existing.getInteractions() == null) {
                existing.setInteractions(new ArrayList<>());
            }
            String extraNote = emptyToNull(request.getNote());
            String nowStr = LocalDateTime.now().format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm"));
            LeadInteraction dupNote = new LeadInteraction();
            dupNote.setId((long) (existing.getInteractions().size() + 1));
            dupNote.setLeadId(existing.getId());
            dupNote.setInteractionType("OTHER");
            dupNote.setResult("CONSIDERING");
            dupNote.setNotes("Khách đăng ký lại ngày " + nowStr + (extraNote != null ? (": " + extraNote) : ""));
            dupNote.setCreatedAt(LocalDateTime.now());
            existing.getInteractions().add(dupNote);
            existing.setRegistrationCount((existing.getRegistrationCount() != null ? existing.getRegistrationCount() : 1) + 1);
            leadRepository.save(existing);

            if (existing.getAssignedConsultantId() != null) {
                try {
                    notificationService.sendNotification(NotificationRequest.builder()
                            .notificationType("LEAD_DUPLICATE_INQUIRY")
                            .title("🔄 Khách hàng của bạn vừa đăng ký lại")
                            .content(String.format("Khách %s (%s) vừa đăng ký lại khóa '%s' (lần thứ %d). Vui lòng ưu tiên liên hệ!",
                                    existing.getFullName(), !phone.isEmpty() ? phone : email, course.getTitle(), existing.getRegistrationCount()))
                            .referenceType("LEAD")
                            .referenceId(existing.getId())
                            .priority("HIGH")
                            .receiverAccountIds(List.of(existing.getAssignedConsultantId()))
                            .extraData(Map.of("leadId", existing.getId(), "url", "/admin/leads?leadId=" + existing.getId()))
                            .build());
                } catch (Exception ignored) {}
            }
            log.info("Gộp đăng ký lại vào Lead đang mở id={}, courseId={}, lần={}",
                    existing.getId(), course.getId(), existing.getRegistrationCount());
            return existing.getId();
        }

        Lead lead = new Lead();
        lead.setFullName(fullName);
        lead.setRegistrationCount(1);
        lead.setEmail(email);
        lead.setPhone(phone);
        lead.setCourseId(course.getId());
        lead.setSourceName("Website - Tư vấn");
        lead.setChannelType("ONLINE");
        lead.setStatus("NEW");
        String note = emptyToNull(request.getNote());
        lead.setNote(note != null ? note : "Khách đăng ký nhận tư vấn khóa học '" + course.getTitle() + "'");
        lead.setInteractions(new ArrayList<>());

        Lead saved = leadRepository.save(lead);
        notifyNewLead(saved);
        log.info("Đăng ký tư vấn công khai: leadId={}, courseId={}, cóEmail={}, cóPhone={}",
                saved.getId(), saved.getCourseId(), !email.isEmpty(), !phone.isEmpty());
        return saved.getId();
    }

    @Override
    @Transactional
    public LeadResponse update(Long id, LeadUpdateRequest request) {
        Lead lead = findLeadById(id);
        Long currentUserId = SecurityUtils.getCurrentAccountId();

        if (request.getFullName() != null && !request.getFullName().isBlank()) {
            lead.setFullName(request.getFullName().trim());
        }
        if (request.getEmail() != null && !request.getEmail().isBlank()) {
            lead.setEmail(request.getEmail().trim().toLowerCase());
        }
        if (request.getPhone() != null && !request.getPhone().isBlank()) {
            lead.setPhone(request.getPhone().trim());
        }
        if (request.getCourseId() != null) {
            lead.setCourseId(request.getCourseId());
        }
        if (request.getSourceName() != null && !request.getSourceName().isBlank()) {
            lead.setSourceName(request.getSourceName().trim());
        }
        if (request.getChannelType() != null && !request.getChannelType().isBlank()) {
            lead.setChannelType(request.getChannelType().trim().toUpperCase());
        }
        if (request.getStudentId() != null) {
            lead.setStudentId(request.getStudentId());
        }
        if (request.getNote() != null) {
            lead.setNote(emptyToNull(request.getNote()));
        }
        if (request.getNextFollowUpAt() != null) {
            lead.setNextFollowUpAt(request.getNextFollowUpAt());
            lead.setFollowUpNotifiedAt(null);
        }
        if (request.getLostReason() != null) {
            lead.setLostReason(emptyToNull(request.getLostReason()));
        }

        // Xử lý thay đổi phân công
        if (request.getAssignedConsultantId() != null
                && !Objects.equals(request.getAssignedConsultantId(), lead.getAssignedConsultantId())) {
            Long oldConsultantId = lead.getAssignedConsultantId();
            lead.setAssignedConsultantId(request.getAssignedConsultantId());
            lead.setClaimedAt(LocalDateTime.now());
            recordAssignmentLog(lead.getId(), oldConsultantId, request.getAssignedConsultantId(),
                    "Cập nhật người phụ trách", currentUserId);
        }

        // Xử lý thay đổi trạng thái (Bất biến: KHÔNG lùi từ CONSULTED về NEW)
        if (request.getStatus() != null && !request.getStatus().isBlank()) {
            String newStatus = request.getStatus().trim().toUpperCase();
            String oldStatus = lead.getStatus();
            if ("CONSULTED".equalsIgnoreCase(oldStatus) && "NEW".equalsIgnoreCase(newStatus)) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                        "Quy tắc nghiệp vụ: Không được phép chuyển lùi trạng thái Lead từ CONSULTED về NEW");
            }
            if (!newStatus.equalsIgnoreCase(oldStatus)) {
                lead.setStatus(newStatus);
                if ("CONSULTED".equals(newStatus)) {
                    lead.setConsultedAt(LocalDateTime.now());
                } else {
                    lead.setConsultedAt(null);
                }
            }
        }

        Lead saved = leadRepository.save(lead);
        log.info("Cập nhật Lead id={}, status={}", saved.getId(), saved.getStatus());
        return toResponse(saved);
    }

    @Override
    @Transactional
    public LeadResponse assignConsultant(Long id, LeadAssignRequest request) {
        Lead lead = findLeadById(id);
        Long oldConsultantId = lead.getAssignedConsultantId();
        Long newConsultantId = request.getConsultantId();

        if (newConsultantId != null) {
            validateConsultant(newConsultantId);
            Account targetConsultant = accountRepository.findById(newConsultantId).orElse(null);
            if (targetConsultant != null && targetConsultant.getWorkStatus() != null
                    && !"AVAILABLE".equalsIgnoreCase(targetConsultant.getWorkStatus())) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                        "Chỉ được phân công cho tư vấn viên đang ở trạng thái Sẵn sàng nhận khách (AVAILABLE)");
            }
        }

        lead.setAssignedConsultantId(newConsultantId);
        lead.setClaimedAt(newConsultantId != null ? LocalDateTime.now() : null);
        // Khi hủy phân công về null -> đưa lại hàng đợi NEW; khi phân công cho TVV mà Lead đang NEW -> chuyển IN_PROGRESS
        if (newConsultantId == null && !"CONSULTED".equalsIgnoreCase(lead.getStatus())) {
            lead.setStatus("NEW");
        } else if (newConsultantId != null && "NEW".equalsIgnoreCase(lead.getStatus())) {
            lead.setStatus("IN_PROGRESS");
        }
        Lead saved = leadRepository.save(lead);

        Long currentUserId = SecurityUtils.getCurrentAccountId();
        String reason = (request.getReason() != null && !request.getReason().isBlank())
                ? request.getReason()
                : "Chuyển phân công tư vấn viên";
        recordAssignmentLog(saved.getId(), oldConsultantId, newConsultantId, reason, currentUserId);

        if (newConsultantId != null) {
            try {
                notificationRecipientRepository.dismissLeadNotificationForOtherConsultants(saved.getId(), newConsultantId);
                Account assignedAcc = accountRepository.findById(newConsultantId).orElse(null);
                String assignedName = assignedAcc != null && assignedAcc.getUserProfile() != null && assignedAcc.getUserProfile().getFullName() != null
                        ? assignedAcc.getUserProfile().getFullName()
                        : (assignedAcc != null ? assignedAcc.getEmail() : "Tư vấn viên");
                Map<String, Object> broadcastPayload = Map.of(
                        "type", "LEAD_CLAIMED",
                        "leadId", saved.getId(),
                        "claimedById", newConsultantId,
                        "claimedBy", assignedName,
                        "timestamp", System.currentTimeMillis()
                );
                messagingTemplate.convertAndSend("/topic/leads/fast-claim", broadcastPayload);
            } catch (Exception ex) {
                log.warn("[AssignConsultant] Lỗi dọn thông báo/broadcast cho các TVV khác: {}", ex.getMessage());
            }
        }

        log.info("Phân công Lead id={} từ consultant={} sang consultant={}", id, oldConsultantId, newConsultantId);
        return toResponse(saved);
    }

    @Override
    @Transactional
    public LeadInteractionResponse logInteraction(Long id, LeadInteractionCreateRequest request) {
        Lead lead = findLeadById(id);

        String result = request.getResult().trim().toUpperCase();
        if ("REJECTED".equalsIgnoreCase(result) || "TỪ CHỐI".equalsIgnoreCase(result)) {
            if (request.getRejectReason() == null || request.getRejectReason().isBlank()) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                        "Quy tắc nghiệp vụ: Bắt buộc cung cấp lý do từ chối (rejectReason) khi kết quả tư vấn là Từ chối");
            }
        }

        Long currentUserId = SecurityUtils.getCurrentAccountId();

        if (lead.getInteractions() == null) {
            lead.setInteractions(new ArrayList<>());
        }

        LeadInteraction interaction = new LeadInteraction();
        interaction.setId((long) (lead.getInteractions().size() + 1));
        interaction.setLeadId(id);
        interaction.setInteractionType(request.getInteractionType().trim().toUpperCase());
        interaction.setNotes(emptyToNull(request.getNotes()));
        interaction.setResult(result);
        interaction.setRejectReason(emptyToNull(request.getRejectReason()));
        interaction.setPerformedBy(currentUserId);
        interaction.setCreatedAt(LocalDateTime.now());
        interaction.setNextFollowUpAt(request.getNextFollowUpAt());

        lead.getInteractions().add(interaction);

        if (request.getNextFollowUpAt() != null) {
            lead.setNextFollowUpAt(request.getNextFollowUpAt());
            lead.setFollowUpNotifiedAt(null);
        }

        // Xử lý chuyển đổi trạng thái khi ghi nhận tương tác:
        // - Nếu chốt nhu cầu (INTERESTED) hoặc Từ chối (REJECTED): đã hoàn tất buổi tư vấn -> chuyển sang CONSULTED
        // - Nếu đang suy nghĩ thêm (CONSIDERING) hoặc Chưa liên lạc được (CANNOT_CONTACT): chuyển sang IN_PROGRESS (Đang tư vấn)
        if ("INTERESTED".equalsIgnoreCase(result) || "REJECTED".equalsIgnoreCase(result)) {
            lead.setStatus("CONSULTED");
            lead.setConsultedAt(LocalDateTime.now());
            if ("REJECTED".equalsIgnoreCase(result)) {
                lead.setLostReason(emptyToNull(request.getRejectReason()));
                lead.setNextFollowUpAt(null);
            } else {
                lead.setLostReason(null);
                if (request.getNextFollowUpAt() == null) {
                    lead.setNextFollowUpAt(null);
                }
            }
            log.info("Chuyển trạng thái Lead id={} sang CONSULTED (kết quả {})", id, result);
        } else {
            if (!"CONSULTED".equalsIgnoreCase(lead.getStatus())) {
                lead.setStatus("IN_PROGRESS");
                lead.setConsultedAt(null);
                log.info("Chuyển trạng thái Lead id={} sang IN_PROGRESS (kết quả {})", id, result);
            }
        }

        leadRepository.save(lead);
        return toInteractionResponse(interaction);
    }

    @Override
    @Transactional(readOnly = true)
    public List<LeadInteractionResponse> getInteractions(Long id) {
        Lead lead = findLeadById(id);
        if (lead.getInteractions() == null) {
            return Collections.emptyList();
        }
        return lead.getInteractions().stream()
                .sorted((a, b) -> {
                    if (a.getCreatedAt() == null || b.getCreatedAt() == null)
                        return 0;
                    return b.getCreatedAt().compareTo(a.getCreatedAt());
                })
                .map(this::toInteractionResponse)
                .toList();
    }

    @Override
    @Transactional
    public LeadPlacementTestResponse recordPlacementTest(Long id, LeadPlacementTestCreateRequest request) {
        Lead lead = findLeadById(id);
        String testStatus = request.getTestStatus().trim().toUpperCase();

        if ("COMPLETED".equals(testStatus)) {
            if (request.getTestScore() == null) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                        "Điểm đánh giá (testScore) là bắt buộc khi trạng thái là COMPLETED");
            }
            lead.setPlacementTestStatus("COMPLETED");
            lead.setPlacementTestScore(request.getTestScore());
            lead.setPlacementRecommendedLevel(emptyToNull(request.getRecommendedLevel()));
            lead.setPlacementTestNotes(emptyToNull(request.getNotes()));
            lead.setPlacementEvaluatedAt(
                    request.getEvaluatedAt() != null ? request.getEvaluatedAt() : LocalDateTime.now());
        } else if ("REFUSED".equals(testStatus) || "NO_SHOW".equals(testStatus)) {
            lead.setPlacementTestStatus(testStatus);
            lead.setPlacementTestScore(null);
            String notes = emptyToNull(request.getNotes());
            if (notes == null) {
                notes = "REFUSED".equals(testStatus) ? "Khách hàng từ chối làm bài kiểm tra" : "Khách hàng vắng mặt";
            }
            lead.setPlacementTestNotes(notes);
            lead.setPlacementRecommendedLevel(null);
            lead.setPlacementEvaluatedAt(
                    request.getEvaluatedAt() != null ? request.getEvaluatedAt() : LocalDateTime.now());
        } else {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "Trạng thái đánh giá đầu vào chỉ chấp nhận: COMPLETED, REFUSED, NO_SHOW");
        }

        lead.setPlacementTestCreatedAt(LocalDateTime.now());
        Lead saved = leadRepository.save(lead);
        log.info("Ghi nhận đánh giá đầu vào cho Lead id={}, status={}", id, saved.getPlacementTestStatus());
        return toPlacementTestResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public List<LeadPlacementTestResponse> getPlacementTests(Long id) {
        Lead lead = findLeadById(id);
        if (lead.getPlacementTestStatus() == null) {
            return Collections.emptyList();
        }
        return List.of(toPlacementTestResponse(lead));
    }

    @Override
    @Transactional(readOnly = true)
    public List<ConsultantResponse> getConsultants() {
        List<Account> all = new ArrayList<>(accountRepository.findByRoleCode("LEAD"));
        all.addAll(accountRepository.findByRoleCode("CONSULTANT"));
        return all.stream()
                .filter(a -> Boolean.TRUE.equals(a.getIsActive()) && a.getDeletedAt() == null)
                .distinct()
                .map(a -> new ConsultantResponse(
                        a.getId(),
                        a.getUserProfile() != null && a.getUserProfile().getFullName() != null
                                && !a.getUserProfile().getFullName().isBlank()
                                        ? a.getUserProfile().getFullName()
                                        : a.getEmail(),
                        a.getEmail(),
                        a.getWorkStatus() != null ? a.getWorkStatus() : "AVAILABLE"))
                .toList();
    }

    @Override
    @Transactional
    public void delete(Long id) {
        Lead lead = findLeadById(id);
        if ("NEW".equalsIgnoreCase(lead.getStatus())) {
            lead.setStatus("CONSULTED");
            lead.setConsultedAt(LocalDateTime.now());
            leadRepository.save(lead);
        }
        log.info("Đã cập nhật đóng tư vấn Lead id={}", id);
    }

    // ===== Private Helper Methods =====

    private Lead findLeadById(Long id) {
        return leadRepository.findById(id)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Không tìm thấy Lead với ID: " + id));
    }

    private void recordAssignmentLog(Long leadId, Long oldConsultantId, Long newConsultantId, String reason,
            Long changedBy) {
        LeadAssignmentLog logEntity = new LeadAssignmentLog();
        logEntity.setLeadId(leadId);
        logEntity.setOldConsultantId(oldConsultantId);
        logEntity.setNewConsultantId(newConsultantId);
        logEntity.setReason(reason);
        logEntity.setChangedBy(changedBy);
        logEntity.setChangedByType(changedBy != null ? "USER" : "SYSTEM");
        logEntity.setChangedAt(LocalDateTime.now());
        assignmentLogRepository.save(logEntity);
    }

    private void validateConsultant(Long consultantId) {
        if (consultantId == null) {
            return;
        }
        com.ecms_web_application.OC01.entity.Account consultant = accountRepository.findById(consultantId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.BAD_REQUEST, "Tư vấn viên không tồn tại"));
        String roleCode = consultant.getRole() != null ? consultant.getRole().getCode() : "";
        boolean isConsultantRole = "LEAD".equalsIgnoreCase(roleCode) || "CONSULTANT".equalsIgnoreCase(roleCode);
        if (!isConsultantRole || !Boolean.TRUE.equals(consultant.getIsActive())) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Tài khoản không phải là tư vấn viên hợp lệ của trung tâm");
        }
    }

    private Map<Long, ConsultantResponse> getConsultantMap() {
        return getConsultants().stream()
                .collect(Collectors.toMap(ConsultantResponse::getId, c -> c, (a, b) -> a));
    }

    private void copyPropertiesToResponse(Lead lead, LeadResponse response,
            Map<Long, ConsultantResponse> consultantMap) {
        response.setId(lead.getId());
        response.setFullName(lead.getFullName());
        response.setEmail(lead.getEmail());
        response.setPhone(lead.getPhone());
        response.setCourseId(lead.getCourseId());
        response.setStudentId(lead.getStudentId());
        Long matchedStudentId = null;
        if (lead.getStudentId() == null) {
            Student candidate = null;
            if (lead.getPhone() != null && !lead.getPhone().isBlank()) {
                candidate = studentRepository.findByPhone(lead.getPhone().trim()).orElse(null);
            }
            if (candidate == null && lead.getEmail() != null && !lead.getEmail().isBlank()) {
                candidate = studentRepository.findByEmailIgnoreCase(lead.getEmail().trim()).orElse(null);
            }
            if (candidate != null) {
                matchedStudentId = candidate.getId();
            }
        }
        response.setMatchedStudentId(matchedStudentId);
        response.setSharedContactWarning(null);
        response.setStatus(lead.getStatus());
        response.setConsultedAt(lead.getConsultedAt());
        response.setLatestInteractionResult(latestInteractionResult(lead));
        response.setConvertedAt(lead.getConvertedAt());
        response.setSourceName(lead.getSourceName());
        response.setChannelType(lead.getChannelType());
        response.setSourceId(lead.getSourceId());
        response.setAssignedConsultantId(lead.getAssignedConsultantId());
        if (lead.getAssignedConsultantId() != null) {
            ConsultantResponse c = consultantMap != null ? consultantMap.get(lead.getAssignedConsultantId()) : null;
            if (c != null) {
                response.setAssignedConsultantName(c.getName());
                response.setAssignedConsultantEmail(c.getEmail());
            } else {
                accountRepository.findByIdWithRoleAndProfile(lead.getAssignedConsultantId()).ifPresent(acc -> {
                    String name = acc.getUserProfile() != null && acc.getUserProfile().getFullName() != null
                            && !acc.getUserProfile().getFullName().isBlank()
                                    ? acc.getUserProfile().getFullName()
                                    : acc.getEmail();
                    response.setAssignedConsultantName(name);
                    response.setAssignedConsultantEmail(acc.getEmail());
                });
            }
        }
        response.setNote(lead.getNote());
        response.setPlacementTestStatus(lead.getPlacementTestStatus());
        response.setPlacementTestScore(lead.getPlacementTestScore());
        response.setPlacementRecommendedLevel(lead.getPlacementRecommendedLevel());
        response.setPlacementTestNotes(lead.getPlacementTestNotes());
        response.setPlacementEvaluatedAt(lead.getPlacementEvaluatedAt());
        response.setPlacementTestCreatedAt(lead.getPlacementTestCreatedAt());
        response.setClaimedAt(lead.getClaimedAt());
        response.setNextFollowUpAt(lead.getNextFollowUpAt());
        response.setLostReason(lead.getLostReason());
        response.setRegistrationCount(lead.getRegistrationCount() != null ? lead.getRegistrationCount() : 1);
        long dupCount = 1L;
        String dupType = null;
        if (!"CONSULTED".equalsIgnoreCase(lead.getStatus()) && lead.getStudentId() == null) {
            List<String> openStatuses = List.of("NEW", "IN_PROGRESS");
            long phoneDup = (lead.getPhone() != null && !lead.getPhone().isBlank())
                    ? leadRepository.countByPhoneAndStatusIn(lead.getPhone().trim(), openStatuses) : 0L;
            long emailDup = (lead.getEmail() != null && !lead.getEmail().isBlank())
                    ? leadRepository.countByEmailIgnoreCaseAndStatusIn(lead.getEmail().trim(), openStatuses) : 0L;
            if (phoneDup > 1 && emailDup > 1) {
                dupType = "BOTH";
            } else if (phoneDup > 1) {
                dupType = "PHONE";
            } else if (emailDup > 1) {
                dupType = "EMAIL";
            }
            dupCount = Math.max(1L, Math.max(phoneDup, emailDup));
        }
        response.setDuplicateCount(dupCount);
        response.setDuplicateType(dupType);
        var score = LeadScoringHelper.evaluate(lead, false, matchedStudentId);
        response.setLeadScore(score.score());
        response.setLeadScoreTier(score.tier());
        response.setCreatedAt(lead.getCreatedAt());
        response.setUpdatedAt(lead.getUpdatedAt());
    }

    private String latestInteractionResult(Lead lead) {
        if (lead.getInteractions() == null || lead.getInteractions().isEmpty()) return null;
        return lead.getInteractions().stream()
                .filter(Objects::nonNull)
                .max(Comparator.comparing(LeadInteraction::getCreatedAt,
                        Comparator.nullsFirst(Comparator.naturalOrder())))
                .map(LeadInteraction::getResult)
                .filter(Objects::nonNull)
                .map(result -> result.trim().toUpperCase(Locale.ROOT))
                .orElse(null);
    }

    private LeadResponse toResponse(Lead lead) {
        return toResponse(lead, getConsultantMap());
    }

    private LeadResponse toResponse(Lead lead, Map<Long, ConsultantResponse> consultantMap) {
        LeadResponse response = new LeadResponse();
        copyPropertiesToResponse(lead, response, consultantMap);
        response.setHasOpenInvoice(false);
        return response;
    }

    private LeadResponse toResponse(Lead lead, boolean hasOpenInvoice) {
        LeadResponse response = toResponse(lead);
        response.setHasOpenInvoice(hasOpenInvoice);
        var score = LeadScoringHelper.evaluate(lead, hasOpenInvoice, response.getMatchedStudentId());
        response.setLeadScore(score.score());
        response.setLeadScoreTier(score.tier());
        return response;
    }

    private boolean hasOpenInvoice(Long leadId) {
        return !invoiceRepository.findLeadIdsWithActiveInvoice(
                List.of(leadId), InvoiceType.TUITION_PAYMENT, ACTIVE_INVOICE_STATUSES).isEmpty();
    }

    private void setPurchaseStatus(LeadResponse response, Lead lead) {
        boolean sameCourse = lead.getCourseId() != null;
        response.setHasPaidInvoice(sameCourse && invoiceRepository.existsByLeadIdAndCourseIdAndTypeAndStatus(
                lead.getId(), lead.getCourseId(), InvoiceType.TUITION_PAYMENT, InvoiceStatus.PAID));
        response.setHasEnrollment(sameCourse && invoiceRepository.existsPaidInvoiceWithEnrollmentForLeadCourse(
                lead.getId(), lead.getCourseId(), InvoiceType.TUITION_PAYMENT, InvoiceStatus.PAID));
    }

    private LeadInteractionResponse toInteractionResponse(LeadInteraction interaction) {
        LeadInteractionResponse response = new LeadInteractionResponse();
        response.setId(interaction.getId());
        response.setLeadId(interaction.getLeadId());
        response.setInteractionType(interaction.getInteractionType());
        response.setNotes(interaction.getNotes());
        response.setResult(interaction.getResult() != null ? interaction.getResult() : "INTERESTED");
        response.setRejectReason(interaction.getRejectReason());
        response.setPerformedBy(interaction.getPerformedBy());
        response.setCreatedAt(interaction.getCreatedAt());
        response.setNextFollowUpAt(interaction.getNextFollowUpAt());
        return response;
    }

    private LeadPlacementTestResponse toPlacementTestResponse(Lead lead) {
        LeadPlacementTestResponse response = new LeadPlacementTestResponse();
        response.setId(lead.getId());
        response.setLeadId(lead.getId());
        response.setTestStatus(lead.getPlacementTestStatus());
        response.setScheduledAt(lead.getPlacementTestCreatedAt());
        response.setTestScore(lead.getPlacementTestScore());
        response.setRecommendedLevel(lead.getPlacementRecommendedLevel());
        response.setNotes(lead.getPlacementTestNotes());
        response.setEvaluatedAt(lead.getPlacementEvaluatedAt());
        response.setCreatedAt(
                lead.getPlacementTestCreatedAt() != null ? lead.getPlacementTestCreatedAt() : lead.getCreatedAt());
        return response;
    }

    private void notifyNewLead(Lead lead) {
        try {
            String courseTitle = "Khóa học #" + lead.getCourseId();
            if (lead.getCourseId() != null) {
                var cOpt = courseRepository.findById(lead.getCourseId());
                if (cOpt.isPresent() && cOpt.get().getTitle() != null) {
                    courseTitle = cOpt.get().getTitle();
                }
            }

            String source = (lead.getSourceName() != null && !lead.getSourceName().isBlank())
                    ? lead.getSourceName()
                    : "Website";

            String content = String.format("Khách hàng %s (SĐT: %s) vừa đăng ký tư vấn %s qua %s.",
                    lead.getFullName(), lead.getPhone(), courseTitle, source);

            NotificationRequest.NotificationRequestBuilder notiBuilder = NotificationRequest.builder()
                    .notificationType("LEAD")
                    .title("Khách hàng mới đăng ký tư vấn")
                    .content(content)
                    .referenceType("LEAD")
                    .referenceId(lead.getId())
                    .priority("HIGH")
                    .extraData(Map.of(
                            "leadId", lead.getId(),
                            "fullName", lead.getFullName(),
                            "phone", lead.getPhone(),
                            "courseId", lead.getCourseId() != null ? lead.getCourseId() : 0,
                            "url", "/admin/leads?leadId=" + lead.getId()
                    ));

            if (lead.getAssignedConsultantId() != null) {
                // Đã gán TVV cụ thể -> chỉ gửi cho chính TVV đó (Admin & Manager chỉ quản lý, không nhận chuông nhận khách)
                notiBuilder.receiverAccountIds(List.of(lead.getAssignedConsultantId()));
            } else {
                // Nằm trong hàng đợi (Queue) -> CHỈ GỬI CHO CÁC TƯ VẤN VIÊN (CONSULTANT_ONLY)
                notiBuilder.receiverRole("CONSULTANT_ONLY");

                // Phát sự kiện Fast-Claim tới WebSocket topic để tư vấn viên đang AVAILABLE nhận ngay
                List<Account> eligibleAccounts = new ArrayList<>(accountRepository.findByRoleCode("LEAD"));
                eligibleAccounts.addAll(accountRepository.findByRoleCode("CONSULTANT"));
                List<Long> eligibleConsultantIds = eligibleAccounts.stream()
                        .filter(a -> Boolean.TRUE.equals(a.getIsActive()) && a.getDeletedAt() == null)
                        .filter(a -> a.getWorkStatus() == null || "AVAILABLE".equalsIgnoreCase(a.getWorkStatus()))
                        .map(Account::getId)
                        .distinct()
                        .toList();

                String demandType = source.contains("Mua ngay") ? "BUY_NOW_PENDING" : "CONSULTATION";
                Map<String, Object> fastClaimPayload = Map.ofEntries(
                        Map.entry("type", "FAST_CLAIM_NEW_LEAD"),
                        Map.entry("leadId", lead.getId()),
                        Map.entry("fullName", lead.getFullName()),
                        Map.entry("phone", lead.getPhone() != null ? lead.getPhone() : ""),
                        Map.entry("courseTitle", courseTitle),
                        Map.entry("courseName", courseTitle),
                        Map.entry("demandType", demandType),
                        Map.entry("source", source),
                        Map.entry("note", lead.getNote() != null ? lead.getNote() : ""),
                        Map.entry("eligibleConsultantIds", eligibleConsultantIds),
                        Map.entry("timestamp", System.currentTimeMillis())
                );
                try {
                    messagingTemplate.convertAndSend("/topic/leads/fast-claim", fastClaimPayload);
                } catch (Exception ex) {
                    log.warn("[FastClaim] Lỗi broadcast FAST_CLAIM_NEW_LEAD: {}", ex.getMessage());
                }
            }

            notificationService.sendNotification(notiBuilder.build());
            log.info("[LeadNotification] Đã phát thông báo thành công cho Lead id={}", lead.getId());
        } catch (Exception e) {
            log.warn("[LeadNotification] Không thể gửi thông báo cho Lead id={}: {}", lead.getId(), e.getMessage());
        }
    }

    @Override
    @Transactional
    public LeadResponse claimLead(Long leadId, Long currentConsultantId) {
        Lead lead = findLeadById(leadId);

        if (lead.getAssignedConsultantId() != null) {
            try {
                notificationRecipientRepository.dismissLeadNotificationForOtherConsultants(lead.getId(), lead.getAssignedConsultantId());
            } catch (Exception ignored) {}
            throw new ErrorHandler(HttpStatus.CONFLICT, "Khách hàng này đã được một tư vấn viên khác tiếp nhận!");
        }

        Account consultant = accountRepository.findById(currentConsultantId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Không tìm thấy tư vấn viên"));

        if ("RESIGNED".equalsIgnoreCase(consultant.getWorkStatus()) || Boolean.FALSE.equals(consultant.getIsActive())) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Tài khoản tư vấn viên không hợp lệ hoặc đã nghỉ việc");
        }

        lead.setAssignedConsultantId(currentConsultantId);
        lead.setClaimedAt(LocalDateTime.now());
        // Lưu ý: TVV mới nhận khách về danh sách, giữ nguyên trạng thái NEW (Chưa tư vấn) cho tới khi TVV bắt đầu gọi/tương tác
        Lead saved = leadRepository.save(lead);

        // Chuyển ca trực của tư vấn viên thành BUSY
        consultant.setWorkStatus("BUSY");
        accountRepository.save(consultant);

        recordAssignmentLog(saved.getId(), null, currentConsultantId, "Tư vấn viên nhanh tay nhận khách (Fast-Claim)", currentConsultantId);

        // Xóa/ẩn thông báo của khách này ở các TVV khác để không còn hiển thị trong chuông thông báo
        try {
            int dismissed = notificationRecipientRepository.dismissLeadNotificationForOtherConsultants(saved.getId(), currentConsultantId);
            log.info("[FastClaim] Đã ẩn thông báo Lead id={} cho {} tài khoản tư vấn viên khác", saved.getId(), dismissed);
        } catch (Exception ex) {
            log.warn("[FastClaim] Lỗi dọn thông báo cho TVV khác: {}", ex.getMessage());
        }

        String consultantName = consultant.getUserProfile() != null && consultant.getUserProfile().getFullName() != null
                ? consultant.getUserProfile().getFullName() : consultant.getEmail();

        Map<String, Object> broadcastPayload = Map.of(
                "type", "LEAD_CLAIMED",
                "leadId", saved.getId(),
                "claimedById", currentConsultantId,
                "claimedBy", consultantName,
                "timestamp", System.currentTimeMillis()
        );
        try {
            messagingTemplate.convertAndSend("/topic/leads/fast-claim", broadcastPayload);
        } catch (Exception ex) {
            log.warn("[FastClaim] Lỗi broadcast LEAD_CLAIMED: {}", ex.getMessage());
        }

        log.info("[FastClaim] Tư vấn viên id={} ({}) đã nhận Lead id={}", currentConsultantId, consultantName, saved.getId());
        return toResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public String getConsultantWorkStatus(Long currentConsultantId) {
        Account consultant = accountRepository.findById(currentConsultantId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản"));
        return consultant.getWorkStatus() != null ? consultant.getWorkStatus() : "AVAILABLE";
    }

    @Override
    @Transactional
    public void updateConsultantWorkStatus(Long currentConsultantId, String workStatus) {
        Account consultant = accountRepository.findById(currentConsultantId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản"));
        consultant.setWorkStatus(workStatus != null && !workStatus.isBlank() ? workStatus.trim().toUpperCase() : "AVAILABLE");
        accountRepository.save(consultant);
        log.info("[WorkStatus] Cập nhật ca trực consultantId={} -> {}", currentConsultantId, consultant.getWorkStatus());
    }

    @Override
    @Transactional(readOnly = true)
    public List<ConsultantPerformanceResponse> getConsultantPerformance() {
        List<Account> consultants = accountRepository.findByRoleCode("LEAD");
        consultants.addAll(accountRepository.findByRoleCode("CONSULTANT"));

        Map<Long, Account> uniqueMap = consultants.stream()
                .filter(a -> Boolean.TRUE.equals(a.getIsActive()) && a.getDeletedAt() == null)
                .collect(Collectors.toMap(Account::getId, a -> a, (k1, k2) -> k1));

        List<Lead> allLeads = leadRepository.findAll();
        Map<Long, List<Lead>> leadsByConsultant = allLeads.stream()
                .filter(l -> l.getAssignedConsultantId() != null)
                .collect(Collectors.groupingBy(Lead::getAssignedConsultantId));

        return uniqueMap.values().stream().map(c -> {
            List<Lead> myLeads = leadsByConsultant.getOrDefault(c.getId(), Collections.emptyList());
            long total = myLeads.size();
            long newL = myLeads.stream().filter(l -> "NEW".equalsIgnoreCase(l.getStatus())).count();
            long inProg = myLeads.stream().filter(l -> "IN_PROGRESS".equalsIgnoreCase(l.getStatus())).count();
            long consulted = myLeads.stream().filter(l -> "CONSULTED".equalsIgnoreCase(l.getStatus())).count();
            long converted = myLeads.stream().filter(l -> "CONVERTED".equalsIgnoreCase(l.getStatus())).count();
            double rate = total > 0 ? ((double) converted / total) * 100 : 0.0;
            String tier = rate > 80.0 ? "EXCELLENT" : (rate >= 50.0 ? "STANDARD" : "NEEDS_IMPROVEMENT");

            String name = c.getUserProfile() != null && c.getUserProfile().getFullName() != null
                    ? c.getUserProfile().getFullName() : c.getEmail();
            String phone = c.getUserProfile() != null ? c.getUserProfile().getPhone() : "";

            return ConsultantPerformanceResponse.builder()
                    .consultantId(c.getId())
                    .name(name)
                    .email(c.getEmail())
                    .phone(phone)
                    .workStatus(c.getWorkStatus() != null ? c.getWorkStatus() : "AVAILABLE")
                    .totalLeads(total)
                    .newLeads(newL)
                    .inProgressLeads(inProg)
                    .consultedLeads(consulted)
                    .convertedLeads(converted)
                    .conversionRate(Math.round(rate * 10.0) / 10.0)
                    .performanceTier(tier)
                    .build();
        }).sorted((a, b) -> Double.compare(b.getConversionRate(), a.getConversionRate())).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public LeadStatisticsResponse getLeadStatistics(Long consultantId, LocalDateTime startDate, LocalDateTime endDate) {
        if ((SecurityUtils.hasRole("LEAD") || SecurityUtils.hasRole("CONSULTANT")) && !SecurityUtils.hasRole("ADMIN")) {
            consultantId = SecurityUtils.getCurrentAccountId();
        }

        List<Lead> allLeads = leadRepository.findAll();
        final Long targetConsultantId = consultantId;

        List<Lead> filtered = allLeads.stream()
                .filter(l -> targetConsultantId == null || (l.getAssignedConsultantId() != null && l.getAssignedConsultantId().equals(targetConsultantId)))
                .filter(l -> startDate == null || (l.getCreatedAt() != null && !l.getCreatedAt().isBefore(startDate)))
                .filter(l -> endDate == null || (l.getCreatedAt() != null && !l.getCreatedAt().isAfter(endDate)))
                .toList();

        long total = filtered.size();
        long newL = filtered.stream().filter(l -> "NEW".equalsIgnoreCase(l.getStatus())).count();
        long inProg = filtered.stream().filter(l -> "IN_PROGRESS".equalsIgnoreCase(l.getStatus())).count();
        long converted = filtered.stream().filter(l -> "CONVERTED".equalsIgnoreCase(l.getStatus()) || l.getStudentId() != null || l.getConvertedAt() != null).count();
        long consultedOnly = filtered.stream().filter(l -> "CONSULTED".equalsIgnoreCase(l.getStatus()) && l.getStudentId() == null && l.getConvertedAt() == null).count();
        double convRate = total > 0 ? Math.round(((double) converted / total) * 1000.0) / 10.0 : 0.0;

        Map<String, List<Lead>> groupedTime = filtered.stream()
                .filter(l -> l.getCreatedAt() != null)
                .sorted(Comparator.comparing(Lead::getCreatedAt))
                .collect(Collectors.groupingBy(
                        l -> "T" + l.getCreatedAt().getMonthValue() + "/" + l.getCreatedAt().getYear(),
                        LinkedHashMap::new,
                        Collectors.toList()
                ));

        long runLeads = 0;
        long runConv = 0;
        List<LeadStatisticsResponse.TimePoint> timeline = new ArrayList<>();
        for (Map.Entry<String, List<Lead>> entry : groupedTime.entrySet()) {
            long pLeads = entry.getValue().size();
            long pConv = entry.getValue().stream()
                    .filter(l -> "CONVERTED".equalsIgnoreCase(l.getStatus()) || l.getStudentId() != null || l.getConvertedAt() != null)
                    .count();
            runLeads += pLeads;
            runConv += pConv;
            timeline.add(LeadStatisticsResponse.TimePoint.builder()
                    .period(entry.getKey())
                    .totalLeads(pLeads)
                    .cumulativeLeads(runLeads)
                    .convertedLeads(pConv)
                    .cumulativeConverted(runConv)
                    .build());
        }

        List<LeadStatisticsResponse.DistributionPoint> distribution = List.of(
                LeadStatisticsResponse.DistributionPoint.builder()
                        .status("NEW").label("Khách mới").count(newL)
                        .percentage(total > 0 ? Math.round(((double) newL / total) * 1000.0) / 10.0 : 0.0)
                        .color("#1677ff").build(),
                LeadStatisticsResponse.DistributionPoint.builder()
                        .status("IN_PROGRESS").label("Đang tư vấn").count(inProg)
                        .percentage(total > 0 ? Math.round(((double) inProg / total) * 1000.0) / 10.0 : 0.0)
                        .color("#faad14").build(),
                LeadStatisticsResponse.DistributionPoint.builder()
                        .status("CONSULTED").label("Đã tư vấn").count(consultedOnly)
                        .percentage(total > 0 ? Math.round(((double) consultedOnly / total) * 1000.0) / 10.0 : 0.0)
                        .color("#722ed1").build(),
                LeadStatisticsResponse.DistributionPoint.builder()
                        .status("CONVERTED").label("Đã thành học viên").count(converted)
                        .percentage(total > 0 ? Math.round(((double) converted / total) * 1000.0) / 10.0 : 0.0)
                        .color("#52c41a").build()
        );

        List<ConsultantPerformanceResponse> consultantStats = new ArrayList<>();
        if (targetConsultantId == null || SecurityUtils.hasRole("ADMIN") || SecurityUtils.hasRole("CONSULTANT_MANAGER")) {
            List<Account> consultants = new ArrayList<>(accountRepository.findByRoleCode("LEAD"));
            consultants.addAll(accountRepository.findByRoleCode("CONSULTANT"));
            Map<Long, Account> uniqueMap = consultants.stream()
                    .filter(a -> Boolean.TRUE.equals(a.getIsActive()) && a.getDeletedAt() == null)
                    .collect(Collectors.toMap(Account::getId, a -> a, (k1, k2) -> k1));

            Map<Long, List<Lead>> leadsByC = allLeads.stream()
                    .filter(l -> l.getAssignedConsultantId() != null)
                    .filter(l -> startDate == null || (l.getCreatedAt() != null && !l.getCreatedAt().isBefore(startDate)))
                    .filter(l -> endDate == null || (l.getCreatedAt() != null && !l.getCreatedAt().isAfter(endDate)))
                    .collect(Collectors.groupingBy(Lead::getAssignedConsultantId));

            consultantStats = uniqueMap.values().stream().map(c -> {
                List<Lead> cLeads = leadsByC.getOrDefault(c.getId(), Collections.emptyList());
                long cTotal = cLeads.size();
                long cNew = cLeads.stream().filter(l -> "NEW".equalsIgnoreCase(l.getStatus())).count();
                long cInProg = cLeads.stream().filter(l -> "IN_PROGRESS".equalsIgnoreCase(l.getStatus())).count();
                long cConsulted = cLeads.stream().filter(l -> "CONSULTED".equalsIgnoreCase(l.getStatus())).count();
                long cConv = cLeads.stream().filter(l -> "CONVERTED".equalsIgnoreCase(l.getStatus()) || l.getStudentId() != null || l.getConvertedAt() != null).count();
                double cRate = cTotal > 0 ? Math.round(((double) cConv / cTotal) * 1000.0) / 10.0 : 0.0;
                String cTier = cRate > 80.0 ? "EXCELLENT" : (cRate >= 50.0 ? "STANDARD" : "NEEDS_IMPROVEMENT");

                String name = c.getUserProfile() != null && c.getUserProfile().getFullName() != null
                        ? c.getUserProfile().getFullName() : c.getEmail();
                String phone = c.getUserProfile() != null ? c.getUserProfile().getPhone() : "";

                return ConsultantPerformanceResponse.builder()
                        .consultantId(c.getId())
                        .name(name)
                        .email(c.getEmail())
                        .phone(phone)
                        .workStatus(c.getWorkStatus() != null ? c.getWorkStatus() : "AVAILABLE")
                        .totalLeads(cTotal)
                        .newLeads(cNew)
                        .inProgressLeads(cInProg)
                        .consultedLeads(cConsulted)
                        .convertedLeads(cConv)
                        .conversionRate(cRate)
                        .performanceTier(cTier)
                        .build();
            }).sorted((a, b) -> Double.compare(b.getConversionRate(), a.getConversionRate())).toList();
        }

        Map<String, Long> lostReasonCounts = new LinkedHashMap<>();
        for (Lead l : filtered) {
            String lr = emptyToNull(l.getLostReason());
            if (lr == null && l.getInteractions() != null && !l.getInteractions().isEmpty()) {
                lr = l.getInteractions().stream()
                        .filter(Objects::nonNull)
                        .filter(i -> "REJECTED".equalsIgnoreCase(i.getResult()) && i.getRejectReason() != null && !i.getRejectReason().isBlank())
                        .max(Comparator.comparing(LeadInteraction::getCreatedAt, Comparator.nullsFirst(Comparator.naturalOrder())))
                        .map(LeadInteraction::getRejectReason)
                        .orElse(null);
            }
            if (lr != null) {
                lostReasonCounts.merge(lr.trim().toUpperCase(Locale.ROOT), 1L, Long::sum);
            }
        }
        long totalLost = lostReasonCounts.values().stream().mapToLong(Long::longValue).sum();
        List<LeadStatisticsResponse.LostReasonPoint> lostReasons = lostReasonCounts.entrySet().stream()
                .sorted((a, b) -> Long.compare(b.getValue(), a.getValue()))
                .map(e -> LeadStatisticsResponse.LostReasonPoint.builder()
                        .reason(e.getKey())
                        .label(mapLostReasonLabel(e.getKey()))
                        .count(e.getValue())
                        .percentage(totalLost > 0 ? Math.round(((double) e.getValue() / totalLost) * 1000.0) / 10.0 : 0.0)
                        .build())
                .toList();

        return LeadStatisticsResponse.builder()
                .totalLeads(total)
                .newLeads(newL)
                .inProgressLeads(inProg)
                .consultedLeads(consultedOnly)
                .convertedLeads(converted)
                .conversionRate(convRate)
                .timeline(timeline)
                .distribution(distribution)
                .consultants(consultantStats)
                .lostReasons(lostReasons)
                .build();
    }

    private String emptyToNull(String str) {
        return (str == null || str.trim().isEmpty()) ? null : str.trim();
    }

    /**
     * Tự động quét kiểm tra định kỳ: Chỉ khi Lead nằm trong hàng đợi quá 24h chưa có TVV nhận,
     * mới gửi thông báo cho Manager Consultant (hoặc Admin) để can thiệp điều phối/phân công.
     */
    @Scheduled(fixedRate = 300_000)
    @Transactional
    public void alertOverdueUnassignedLeadsToManager() {
        LocalDateTime threshold = LocalDateTime.now().minusHours(24);
        List<Lead> overdueLeads = leadRepository.findUnassignedLeadsOlderThan(threshold);
        if (overdueLeads == null || overdueLeads.isEmpty()) return;

        // Ưu tiên gửi cho CONSULTANT_MANAGER, nếu chưa có role này thì gửi cho ADMIN
        List<Account> managers = accountRepository.findByRoleCode("CONSULTANT_MANAGER");
        if (managers.isEmpty()) {
            managers = accountRepository.findByRoleCode("ADMIN");
        }
        List<Long> receiverIds = managers.stream()
                .filter(a -> Boolean.TRUE.equals(a.getIsActive()) && a.getDeletedAt() == null)
                .map(Account::getId)
                .toList();

        if (receiverIds.isEmpty()) return;

        for (Lead lead : overdueLeads) {
            boolean alreadyAlerted = notificationRecipientRepository.existsOverdueNotificationForLead(lead.getId());
            if (alreadyAlerted) continue;

            String courseTitle = "Khóa học #" + lead.getCourseId();
            if (lead.getCourseId() != null) {
                var cOpt = courseRepository.findById(lead.getCourseId());
                if (cOpt.isPresent() && cOpt.get().getTitle() != null) {
                    courseTitle = cOpt.get().getTitle();
                }
            }

            String content = String.format("Khách hàng %s (SĐT: %s) quan tâm %s đã đăng ký quá 24h nhưng chưa có tư vấn viên tiếp nhận. Vui lòng can thiệp phân công!",
                    lead.getFullName(), lead.getPhone() != null ? lead.getPhone() : "", courseTitle);

            NotificationRequest notiRequest = NotificationRequest.builder()
                    .notificationType("LEAD_OVERDUE")
                    .title("⚠️ Khách hàng chờ quá 24h chưa được nhận")
                    .content(content)
                    .referenceType("LEAD")
                    .referenceId(lead.getId())
                    .priority("URGENT")
                    .receiverAccountIds(receiverIds)
                    .extraData(Map.of(
                            "leadId", lead.getId(),
                            "fullName", lead.getFullName(),
                            "phone", lead.getPhone() != null ? lead.getPhone() : "",
                            "url", "/admin/leads?leadId=" + lead.getId()
                    ))
                    .build();

            try {
                notificationService.sendNotification(notiRequest);
                log.info("[LeadOverdueAlert] Đã gửi thông báo quá 24h cho leadId={} tới {} tài khoản quản lý", lead.getId(), receiverIds.size());
            } catch (Exception ex) {
                log.warn("[LeadOverdueAlert] Lỗi gửi thông báo cho leadId={}: {}", lead.getId(), ex.getMessage());
            }
        }
    }

    @Override
    @Transactional
    public LeadResponse reopenLead(Long id, String reason) {
        Lead lead = findLeadById(id);
        if (lead.getStudentId() != null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "Khách hàng đã chuyển đổi thành học viên, không thể mở lại chăm sóc Lead");
        }
        lead.setStatus("IN_PROGRESS");
        lead.setConsultedAt(null);
        lead.setLostReason(null);
        lead.setFollowUpNotifiedAt(null);
        if (lead.getInteractions() == null) {
            lead.setInteractions(new ArrayList<>());
        }
        LeadInteraction reopenNote = new LeadInteraction();
        reopenNote.setId((long) (lead.getInteractions().size() + 1));
        reopenNote.setLeadId(id);
        reopenNote.setInteractionType("OTHER");
        reopenNote.setResult("CONSIDERING");
        reopenNote.setNotes(emptyToNull(reason) != null ? reason.trim() : "Mở lại chăm sóc khách hàng (Re-nurture)");
        reopenNote.setPerformedBy(SecurityUtils.getCurrentAccountId());
        reopenNote.setCreatedAt(LocalDateTime.now());
        lead.getInteractions().add(reopenNote);

        Lead saved = leadRepository.save(lead);
        log.info("Đã mở lại chăm sóc Lead id={}", id);
        return toResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public List<LeadResponse> getDuplicateLeads(Long id) {
        Lead primary = findLeadById(id);
        Map<Long, Lead> unique = new LinkedHashMap<>();
        if (primary.getPhone() != null && !primary.getPhone().isBlank()) {
            leadRepository.findByPhoneAndIdNotOrderByCreatedAtDesc(primary.getPhone().trim(), id)
                    .forEach(l -> unique.put(l.getId(), l));
        }
        if (primary.getEmail() != null && !primary.getEmail().isBlank()) {
            leadRepository.findByEmailIgnoreCaseAndIdNotOrderByCreatedAtDesc(primary.getEmail().trim(), id)
                    .forEach(l -> unique.put(l.getId(), l));
        }
        Map<Long, ConsultantResponse> consultantMap = getConsultantMap();
        return unique.values().stream()
                .map(l -> toResponse(l, consultantMap))
                .toList();
    }

    @Override
    @Transactional
    public LeadResponse mergeLeads(Long primaryLeadId, List<Long> duplicateLeadIds) {
        if (duplicateLeadIds == null || duplicateLeadIds.isEmpty()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Vui lòng chọn ít nhất 1 Lead trùng để gộp");
        }
        Lead primary = findLeadById(primaryLeadId);
        if (primary.getInteractions() == null) {
            primary.setInteractions(new ArrayList<>());
        }
        int totalRegCount = primary.getRegistrationCount() != null ? primary.getRegistrationCount() : 1;

        for (Long dupId : duplicateLeadIds) {
            if (dupId == null || dupId.equals(primaryLeadId)) continue;
            Lead dup = findLeadById(dupId);
            if (dup.getStudentId() != null) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                        "Không thể gộp Lead #" + dupId + " vì đã chuyển đổi thành học viên");
            }
            if (dup.getInteractions() != null) {
                for (LeadInteraction inter : dup.getInteractions()) {
                    LeadInteraction copied = new LeadInteraction();
                    copied.setId((long) (primary.getInteractions().size() + 1));
                    copied.setLeadId(primaryLeadId);
                    copied.setInteractionType(inter.getInteractionType());
                    copied.setResult(inter.getResult());
                    copied.setRejectReason(inter.getRejectReason());
                    copied.setPerformedBy(inter.getPerformedBy());
                    copied.setCreatedAt(inter.getCreatedAt());
                    copied.setNextFollowUpAt(inter.getNextFollowUpAt());
                    copied.setNotes("[Gộp từ Lead #" + dupId + "] " + (inter.getNotes() != null ? inter.getNotes() : ""));
                    primary.getInteractions().add(copied);
                }
            }
            LeadInteraction mergeLog = new LeadInteraction();
            mergeLog.setId((long) (primary.getInteractions().size() + 1));
            mergeLog.setLeadId(primaryLeadId);
            mergeLog.setInteractionType("OTHER");
            mergeLog.setResult("CONSIDERING");
            mergeLog.setNotes("Đã gộp Lead #" + dupId + " (" + dup.getFullName() + ") vào hồ sơ chính");
            mergeLog.setPerformedBy(SecurityUtils.getCurrentAccountId());
            mergeLog.setCreatedAt(LocalDateTime.now());
            primary.getInteractions().add(mergeLog);

            totalRegCount += (dup.getRegistrationCount() != null ? dup.getRegistrationCount() : 1);

            List<LeadAssignmentLog> logs = assignmentLogRepository.findByLeadIdOrderByChangedAtDesc(dupId);
            if (!logs.isEmpty()) {
                assignmentLogRepository.deleteAll(logs);
            }
            leadRepository.delete(dup);
        }

        primary.setRegistrationCount(totalRegCount);
        Lead saved = leadRepository.save(primary);
        log.info("Đã gộp {} Lead vào Lead chính id={}", duplicateLeadIds.size(), primaryLeadId);
        return toResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public byte[] exportLeadsToExcel(String search, String status, Long courseId, Long consultantId,
            Boolean inQueue, Boolean hasOpenInvoice, String followUpFilter) {
        Page<LeadResponse> page = search(search, status, courseId, null, consultantId,
                inQueue, hasOpenInvoice, followUpFilter, PageRequest.of(0, 5000, Sort.by("createdAt").descending()));
        Map<Long, String> courseTitleMap = courseRepository.findAll().stream()
                .collect(Collectors.toMap(Course::getId, c -> c.getTitle() != null ? c.getTitle() : ("Khóa #" + c.getId()), (a, b) -> a));

        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");
        try (Workbook workbook = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet("Danh sach Lead");
            CellStyle headerStyle = workbook.createCellStyle();
            Font headerFont = workbook.createFont();
            headerFont.setBold(true);
            headerStyle.setFont(headerFont);
            headerStyle.setFillForegroundColor(IndexedColors.PALE_BLUE.getIndex());
            headerStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);

            String[] headers = {"Mã Lead", "Họ và tên", "SĐT", "Email", "Khóa học quan tâm", "Tư vấn viên", "Trạng thái", "Hẹn gọi lại", "Lý do từ chối", "Nguồn", "Ngày tạo", "Ghi chú"};
            Row headerRow = sheet.createRow(0);
            for (int i = 0; i < headers.length; i++) {
                Cell cell = headerRow.createCell(i);
                cell.setCellValue(headers[i]);
                cell.setCellStyle(headerStyle);
            }

            int rowIdx = 1;
            for (LeadResponse l : page.getContent()) {
                Row row = sheet.createRow(rowIdx++);
                row.createCell(0).setCellValue("#" + l.getId());
                row.createCell(1).setCellValue(l.getFullName() != null ? l.getFullName() : "");
                row.createCell(2).setCellValue(l.getPhone() != null ? l.getPhone() : "");
                row.createCell(3).setCellValue(l.getEmail() != null ? l.getEmail() : "");
                row.createCell(4).setCellValue(l.getCourseId() != null ? courseTitleMap.getOrDefault(l.getCourseId(), "Khóa #" + l.getCourseId()) : "");
                row.createCell(5).setCellValue(l.getAssignedConsultantName() != null ? l.getAssignedConsultantName() : "Chờ phân công");
                row.createCell(6).setCellValue(l.getStatus() != null ? l.getStatus() : "");
                row.createCell(7).setCellValue(l.getNextFollowUpAt() != null ? l.getNextFollowUpAt().format(fmt) : "");
                row.createCell(8).setCellValue(l.getLostReason() != null ? mapLostReasonLabel(l.getLostReason()) : "");
                row.createCell(9).setCellValue(l.getSourceName() != null ? l.getSourceName() : "");
                row.createCell(10).setCellValue(l.getCreatedAt() != null ? l.getCreatedAt().format(fmt) : "");
                row.createCell(11).setCellValue(l.getNote() != null ? l.getNote() : "");
            }

            for (int i = 0; i < headers.length; i++) {
                safeAutoSizeColumn(sheet, i);
            }
            workbook.write(out);
            return out.toByteArray();
        } catch (Exception e) {
            throw new ErrorHandler(HttpStatus.INTERNAL_SERVER_ERROR, "Không thể xuất file Excel Lead: " + e.getMessage());
        }
    }

    private void safeAutoSizeColumn(Sheet sheet, int columnIndex) {
        try {
            sheet.autoSizeColumn(columnIndex);
        } catch (Throwable ignored) {
            sheet.setColumnWidth(columnIndex, 22 * 256);
        }
    }

    @Override
    public byte[] getImportTemplateExcel() {
        try (Workbook workbook = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet("Mau Import Lead");
            CellStyle headerStyle = workbook.createCellStyle();
            Font headerFont = workbook.createFont();
            headerFont.setBold(true);
            headerStyle.setFont(headerFont);
            headerStyle.setFillForegroundColor(IndexedColors.LIGHT_YELLOW.getIndex());
            headerStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);

            String[] headers = {"Họ và tên (*)", "Email (*)", "Số điện thoại (*)", "ID Khóa học (*)", "Nguồn (VD: Facebook Ads)", "Kênh (ONLINE/OFFLINE)", "Ghi chú"};
            Row headerRow = sheet.createRow(0);
            for (int i = 0; i < headers.length; i++) {
                Cell cell = headerRow.createCell(i);
                cell.setCellValue(headers[i]);
                cell.setCellStyle(headerStyle);
            }

            Row sample = sheet.createRow(1);
            sample.createCell(0).setCellValue("Nguyễn Văn A");
            sample.createCell(1).setCellValue("nguyenvana@example.com");
            sample.createCell(2).setCellValue("0912345678");
            sample.createCell(3).setCellValue(1);
            sample.createCell(4).setCellValue("Facebook Ads");
            sample.createCell(5).setCellValue("ONLINE");
            sample.createCell(6).setCellValue("Quan tâm lớp buổi tối");

            for (int i = 0; i < headers.length; i++) {
                safeAutoSizeColumn(sheet, i);
            }
            workbook.write(out);
            return out.toByteArray();
        } catch (Exception e) {
            throw new ErrorHandler(HttpStatus.INTERNAL_SERVER_ERROR, "Không thể tạo file mẫu: " + e.getMessage());
        }
    }

    @Override
    @Transactional
    public Map<String, Object> importLeadsFromExcel(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Vui lòng chọn file Excel (.xlsx)");
        }
        int total = 0;
        int created = 0;
        int skippedDuplicates = 0;
        List<String> errors = new ArrayList<>();
        DataFormatter formatter = new DataFormatter();
        List<String> openStatuses = List.of("NEW", "IN_PROGRESS");

        try (InputStream is = file.getInputStream(); Workbook workbook = new XSSFWorkbook(is)) {
            Sheet sheet = workbook.getSheetAt(0);
            for (int i = 1; i <= sheet.getLastRowNum(); i++) {
                Row row = sheet.getRow(i);
                if (row == null) continue;
                String fullName = formatter.formatCellValue(row.getCell(0)).trim();
                String email = formatter.formatCellValue(row.getCell(1)).trim().toLowerCase();
                String phone = formatter.formatCellValue(row.getCell(2)).trim();
                String courseIdStr = formatter.formatCellValue(row.getCell(3)).trim();
                String sourceName = formatter.formatCellValue(row.getCell(4)).trim();
                String channelType = formatter.formatCellValue(row.getCell(5)).trim().toUpperCase();
                String note = formatter.formatCellValue(row.getCell(6)).trim();

                if (fullName.isEmpty() && email.isEmpty() && phone.isEmpty()) continue;
                total++;

                if (fullName.isEmpty() || email.isEmpty() || phone.isEmpty() || courseIdStr.isEmpty()) {
                    errors.add("Dòng " + (i + 1) + ": Thiếu thông tin bắt buộc (Họ tên, Email, SĐT hoặc ID Khóa học)");
                    continue;
                }
                Long courseId;
                try {
                    courseId = Long.parseLong(courseIdStr);
                } catch (NumberFormatException ex) {
                    errors.add("Dòng " + (i + 1) + ": ID Khóa học không hợp lệ (" + courseIdStr + ")");
                    continue;
                }
                if (!courseRepository.existsById(courseId)) {
                    errors.add("Dòng " + (i + 1) + ": Không tìm thấy khóa học ID=" + courseId);
                    continue;
                }

                boolean dupPhone = leadRepository.findFirstByPhoneAndCourseIdAndStatusInOrderByCreatedAtDesc(phone, courseId, openStatuses).isPresent();
                boolean dupEmail = leadRepository.findFirstByEmailIgnoreCaseAndCourseIdAndStatusInOrderByCreatedAtDesc(email, courseId, openStatuses).isPresent();
                if (dupPhone || dupEmail) {
                    skippedDuplicates++;
                    continue;
                }

                Lead lead = new Lead();
                lead.setFullName(fullName);
                lead.setEmail(email);
                lead.setPhone(phone);
                lead.setCourseId(courseId);
                lead.setSourceName(sourceName.isEmpty() ? "Import Excel" : sourceName);
                lead.setChannelType("OFFLINE".equals(channelType) ? "OFFLINE" : "ONLINE");
                lead.setStatus("NEW");
                lead.setNote(emptyToNull(note));
                lead.setInteractions(new ArrayList<>());
                Lead saved = leadRepository.save(lead);
                notifyNewLead(saved);
                created++;
            }
        } catch (ErrorHandler eh) {
            throw eh;
        } catch (Exception e) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Không thể đọc file Excel: " + e.getMessage());
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("total", total);
        result.put("created", created);
        result.put("skippedDuplicates", skippedDuplicates);
        result.put("errors", errors);
        return result;
    }

    /**
     * Nhắc lịch hẹn gọi lại: Quét định kỳ mỗi 5 phút, gửi thông báo cho TVV trước giờ hẹn 30 phút.
     */
    @Scheduled(fixedRate = 300_000)
    @Transactional
    public void remindUpcomingFollowUps() {
        LocalDateTime now = LocalDateTime.now();
        List<Lead> dueLeads = leadRepository.findLeadsDueForFollowUpReminder(now.plusMinutes(30));
        if (dueLeads == null || dueLeads.isEmpty()) return;

        for (Lead lead : dueLeads) {
            try {
                String timeText = lead.getNextFollowUpAt().format(DateTimeFormatter.ofPattern("HH:mm dd/MM"));
                notificationService.sendNotification(NotificationRequest.builder()
                        .notificationType("LEAD_FOLLOW_UP")
                        .title("⏰ Nhắc lịch hẹn gọi lại khách hàng")
                        .content(String.format("Đến lịch gọi lại cho %s (SĐT: %s) lúc %s.",
                                lead.getFullName(), lead.getPhone() != null ? lead.getPhone() : "", timeText))
                        .referenceType("LEAD")
                        .referenceId(lead.getId())
                        .priority("HIGH")
                        .receiverAccountIds(List.of(lead.getAssignedConsultantId()))
                        .extraData(Map.of("leadId", lead.getId(), "url", "/admin/leads?leadId=" + lead.getId()))
                        .build());
                lead.setFollowUpNotifiedAt(now);
                leadRepository.save(lead);
            } catch (Exception ex) {
                log.warn("[FollowUpReminder] Lỗi nhắc hẹn leadId={}: {}", lead.getId(), ex.getMessage());
            }
        }
    }

    /**
     * Tự động thu hồi Lead nếu TVV nhận khách quá SLA (mặc định 4 giờ) mà chưa có tương tác nào.
     */
    @Scheduled(fixedRate = 300_000)
    @Transactional
    public void reclaimNeglectedLeads() {
        LocalDateTime threshold = LocalDateTime.now().minusHours(Math.max(1, slaReclaimHours));
        List<Lead> candidates = leadRepository.findNeglectedAssignedLeads(threshold);
        if (candidates == null || candidates.isEmpty()) return;

        for (Lead lead : candidates) {
            if (lead.getInteractions() != null && !lead.getInteractions().isEmpty()) {
                continue;
            }
            Long oldConsultantId = lead.getAssignedConsultantId();
            lead.setAssignedConsultantId(null);
            lead.setClaimedAt(null);
            lead.setStatus("NEW");
            lead.setConsultedAt(null);
            Lead saved = leadRepository.save(lead);

            recordAssignmentLog(saved.getId(), oldConsultantId, null,
                    "Tự động thu hồi về hàng đợi do quá " + slaReclaimHours + "h chưa tương tác", null);

            if (oldConsultantId != null) {
                try {
                    notificationService.sendNotification(NotificationRequest.builder()
                            .notificationType("LEAD_RECLAIMED")
                            .title("↩️ Lead đã bị thu hồi do quá hạn chăm sóc")
                            .content(String.format("Khách hàng %s (#%d) đã được đưa lại hàng đợi chung vì quá %dh chưa có ghi nhận tương tác.",
                                    saved.getFullName(), saved.getId(), slaReclaimHours))
                            .referenceType("LEAD")
                            .referenceId(saved.getId())
                            .priority("MEDIUM")
                            .receiverAccountIds(List.of(oldConsultantId))
                            .extraData(Map.of("leadId", saved.getId(), "url", "/admin/leads"))
                            .build());
                } catch (Exception ignored) {}
            }
            notifyNewLead(saved);
            log.info("[AutoReclaimSLA] Đã thu hồi Lead id={} từ consultant={}", saved.getId(), oldConsultantId);
        }
    }

    private String mapLostReasonLabel(String code) {
        if (code == null) return "Khác";
        return switch (code.trim().toUpperCase(Locale.ROOT)) {
            case "TUITION_HIGH" -> "Học phí cao";
            case "SCHEDULE_MISMATCH" -> "Không hợp lịch học";
            case "CHOSE_ANOTHER_CENTER" -> "Chọn trung tâm khác";
            case "UNREACHABLE" -> "Không liên lạc được";
            case "OTHER" -> "Lý do khác";
            default -> code;
        };
    }
}
