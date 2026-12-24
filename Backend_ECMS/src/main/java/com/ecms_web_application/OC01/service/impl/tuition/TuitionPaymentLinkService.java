package com.ecms_web_application.OC01.service.impl.tuition;

import com.ecms_web_application.OC01.config.JwtService;
import com.ecms_web_application.OC01.config.SecurityUtils;
import com.ecms_web_application.OC01.dto.response.tuition.InvoiceResponse;
import com.ecms_web_application.OC01.dto.response.tuition.PaymentLinkResponse;
import com.ecms_web_application.OC01.dto.response.tuition.PublicInvoiceResponse;
import com.ecms_web_application.OC01.entity.Invoice;
import com.ecms_web_application.OC01.entity.Lead;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.enums.InvoiceStatus;
import com.ecms_web_application.OC01.entity.enums.InvoiceType;
import com.ecms_web_application.OC01.event.TuitionPaymentLinkEmailEvent;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.InvoiceRepository;
import com.ecms_web_application.OC01.repository.LeadRepository;
import com.ecms_web_application.OC01.repository.StudentRepository;
import com.ecms_web_application.OC01.service.AuditLogService;
import io.jsonwebtoken.Claims;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Map;

/**
 * Link thanh toán học phí gửi qua email cho người chưa có tài khoản (Lead) hoặc học viên.
 * Link mang một token có chữ ký (không lưu DB) và đi qua BE để chuyển hướng thẳng sang VNPAY.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class TuitionPaymentLinkService {
    private static final String TOKEN_TYPE = "payment_link";
    private static final Duration DEFAULT_LINK_TTL = Duration.ofDays(7);
    private static final Duration STATUS_PAGE_GRACE = Duration.ofDays(7);

    private final InvoiceRepository invoiceRepository;
    private final CourseRepository courseRepository;
    private final LeadRepository leadRepository;
    private final StudentRepository studentRepository;
    private final JwtService jwtService;
    private final VnpayGatewayService vnpayGatewayService;
    private final AuditLogService auditLogService;
    private final ApplicationEventPublisher eventPublisher;

    @Value("${app.api-url:http://localhost:8080}")
    private String apiUrl;

    @Value("${APP_STUDYING_URL:http://localhost:5174}")
    private String studyingAppUrl;

    public String buildInvoiceStatusPageUrl(String token) {
        return trimTrailingSlash(studyingAppUrl) + "/pay?token="
                + URLEncoder.encode(token, StandardCharsets.UTF_8);
    }

    /**
     * Tạo link thanh toán và xếp email vào hàng đợi gửi nền (sau khi transaction commit).
     * Dùng cho cả luồng tạo hóa đơn và gửi lại link: API trả về ngay, không chờ SMTP 3–4 giây.
     */
    @Transactional
    public PaymentLinkResponse queuePaymentLink(Long invoiceId, String emailOverride) {
        return queuePaymentLink(invoiceId, emailOverride, false);
    }

    /** Queue the initial payment link as part of an authorized lead-to-invoice operation. */
    @Transactional
    public PaymentLinkResponse queuePaymentLinkFromLead(Long invoiceId, String emailOverride) {
        return queuePaymentLink(invoiceId, emailOverride, true);
    }

    private PaymentLinkResponse queuePaymentLink(Long invoiceId, String emailOverride, boolean allowConsultant) {
        if (!SecurityUtils.hasRole("ADMIN") && !SecurityUtils.hasRole("ACCOUNTANT")
                && !(allowConsultant && (SecurityUtils.hasRole("CONSULTANT")
                        || SecurityUtils.hasRole("CONSULTANT_MANAGER")))) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, "Thao tác này chỉ dành cho nhân viên quản lý học phí");
        }
        PreparedPaymentLink prepared = preparePaymentLink(invoiceId, emailOverride);
        eventPublisher.publishEvent(new TuitionPaymentLinkEmailEvent(
                prepared.invoice().getId(),
                prepared.recipient(),
                prepared.payerName(),
                prepared.invoice().getInvoiceCode(),
                prepared.courseTitle(),
                prepared.invoice().getAmount(),
                prepared.invoice().getDueAt(),
                prepared.link()));
        logAudit(prepared, "Xếp hàng gửi link thanh toán ");
        return new PaymentLinkResponse(prepared.link(), prepared.recipient(), prepared.expiresAt(), true, null);
    }

    private void logAudit(PreparedPaymentLink prepared, String prefix) {
        try {
            auditLogService.log("SEND_PAYMENT_LINK", "Invoice", prepared.invoice().getId(),
                    prefix + prepared.invoice().getInvoiceCode() + " tới " + prepared.recipient());
        } catch (Exception e) {
            log.warn("[PaymentLink] Ghi audit log thất bại: {}", e.getMessage());
        }
    }

    /** Validate hóa đơn + dựng link (JWT nội bộ, không gọi mạng) dùng chung cho gửi ngay và gửi nền. */
    private PreparedPaymentLink preparePaymentLink(Long invoiceId, String emailOverride) {
        Invoice invoice = invoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Hóa đơn không tồn tại"));
        if (invoice.getType() != InvoiceType.TUITION_PAYMENT || invoice.getStatus() != InvoiceStatus.PENDING) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ gửi link cho hóa đơn học phí PENDING (hóa đơn quá hạn cần gia hạn trước)");
        }
        if (belongsToExistingStudent(invoice)) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Học viên cũ thanh toán hóa đơn trong mục Hóa đơn; hệ thống không gửi link qua email");
        }

        LocalDateTime now = LocalDateTime.now();
        LocalDateTime expiresAt = invoice.getDueAt() != null ? invoice.getDueAt() : now.plus(DEFAULT_LINK_TTL);
        if (!expiresAt.isAfter(now)) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Hóa đơn đã quá hạn thanh toán, cần gia hạn trước khi gửi link");
        }

        Payer payer = resolvePayer(invoice);
        String recipient = emailOverride != null && !emailOverride.isBlank()
                ? emailOverride.trim().toLowerCase()
                : payer.email();
        if (recipient == null || recipient.isBlank()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Hóa đơn chưa có email người nộp, hãy nhập email nhận link");
        }

        // Keep a read-only window after the payment deadline so an old email link can
        // show PAID/OVERDUE/CANCELLED instead of a raw expired-token error. The actual
        // payment URL is still blocked at dueAt by VnpayGatewayService.
        LocalDateTime tokenExpiresAt = invoice.getDueAt() != null
                ? expiresAt.plus(STATUS_PAGE_GRACE)
                : expiresAt;
        String token = generatePaymentToken(invoice.getId(), now, tokenExpiresAt);
        String link = trimTrailingSlash(apiUrl)
                + "/api/public/tuition/payment-links/redirect?token="
                + URLEncoder.encode(token, StandardCharsets.UTF_8);

        Course course = courseRepository.findById(invoice.getCourseId()).orElse(null);
        String courseTitle = course != null ? course.getTitle() : "Khóa học #" + invoice.getCourseId();
        return new PreparedPaymentLink(invoice, recipient, payer.name(), courseTitle, link, expiresAt);
    }

    private boolean belongsToExistingStudent(Invoice invoice) {
        if (invoice.getStudentId() != null) return true;
        if (invoice.getLeadId() == null) return false;

        Lead lead = leadRepository.findById(invoice.getLeadId()).orElse(null);
        if (lead == null) return false;
        if (lead.getStudentId() != null) return true;
        if (lead.getEmail() != null && !lead.getEmail().isBlank()
                && studentRepository.findByEmailIgnoreCase(lead.getEmail().trim()).isPresent()) {
            return true;
        }
        return lead.getPhone() != null && !lead.getPhone().isBlank()
                && studentRepository.findByPhone(lead.getPhone().trim()).isPresent();
    }

    /** Tạo link ổn định cho hóa đơn checkout; phiên VNPAY riêng vẫn chỉ sống 15 phút. */
    @Transactional(readOnly = true)
    public String createPaymentToken(Long invoiceId) {
        Invoice invoice = invoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Hóa đơn không tồn tại"));
        if (invoice.getType() != InvoiceType.TUITION_PAYMENT || invoice.getStatus() != InvoiceStatus.PENDING) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Hóa đơn không ở trạng thái có thể thanh toán");
        }
        if (invoice.getDueAt() != null) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Link checkout không áp dụng cho hóa đơn có hạn thanh toán cố định");
        }
        return generateNonExpiringPaymentToken(invoice.getId());
    }

    /** Tạo URL thanh toán mới cho hóa đơn vừa được gia hạn. */
    @Transactional(readOnly = true)
    public String createPaymentRedirectUrl(Long invoiceId) {
        Invoice invoice = invoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Hóa đơn không tồn tại"));
        if (invoice.getType() != InvoiceType.TUITION_PAYMENT || invoice.getStatus() != InvoiceStatus.PENDING) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ tạo link cho hóa đơn học phí đang chờ thanh toán");
        }
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime expiresAt = invoice.getDueAt() != null ? invoice.getDueAt() : now.plus(DEFAULT_LINK_TTL);
        LocalDateTime tokenExpiresAt = invoice.getDueAt() != null
                ? expiresAt.plus(STATUS_PAGE_GRACE)
                : expiresAt;
        String token = generatePaymentToken(invoice.getId(), now, tokenExpiresAt);
        return trimTrailingSlash(apiUrl)
                + "/api/public/tuition/payment-links/redirect?token="
                + URLEncoder.encode(token, StandardCharsets.UTF_8);
    }

    private String generatePaymentToken(Long invoiceId, LocalDateTime now, LocalDateTime expiresAt) {
        return jwtService.generateLinkToken(
                Map.of("tokenType", TOKEN_TYPE, "invoiceId", invoiceId),
                "invoice:" + invoiceId,
                Duration.between(now, expiresAt).toMillis());
    }

    private String generateNonExpiringPaymentToken(Long invoiceId) {
        return jwtService.generateNonExpiringLinkToken(
                Map.of("tokenType", TOKEN_TYPE, "invoiceId", invoiceId),
                "invoice:" + invoiceId);
    }

    /** Trang /pay (công khai) đọc thông tin hoá đơn từ token. */
    @Transactional(readOnly = true)
    public PublicInvoiceResponse getByToken(String token) {
        Invoice invoice = resolveToken(token);
        Course course = courseRepository.findById(invoice.getCourseId()).orElse(null);
        Payer payer = resolvePayer(invoice);
        return new PublicInvoiceResponse(
                invoice.getInvoiceCode(),
                course != null ? course.getTitle() : null,
                course != null ? course.getStartDate() : null,
                invoice.getAmount(),
                invoice.getDueAt(),
                // Cùng quy tắc hiển thị với danh sách hóa đơn: PENDING đã qua hạn → OVERDUE.
                InvoiceResponse.effectiveStatus(invoice),
                payer.name(),
                maskEmail(payer.email()));
    }

    /** Trang /pay (công khai) bấm "Thanh toán" → URL VNPAY mới, hạn 15 phút. */
    @Transactional(readOnly = true)
    public String createVnpayUrlByToken(String token, String clientIp) {
        return vnpayGatewayService.buildPaymentUrl(resolveToken(token), clientIp);
    }

    private Invoice resolveToken(String token) {
        Claims claims;
        try {
            claims = jwtService.extractAllClaimsFromLinkToken(token);
        } catch (Exception e) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Liên kết thanh toán không hợp lệ hoặc đã hết hạn");
        }
        Number invoiceId = claims.get("invoiceId", Number.class);
        if (!TOKEN_TYPE.equals(claims.get("tokenType", String.class)) || invoiceId == null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Liên kết thanh toán không hợp lệ hoặc đã hết hạn");
        }
        Invoice invoice = invoiceRepository.findById(invoiceId.longValue())
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Hóa đơn không tồn tại"));
        // Keep legacy lead-payment links bounded by their invoice due date, while allowing
        // older checkout links (dueAt = null) to work until course status blocks payment.
        if (claims.getExpiration() != null
                && claims.getExpiration().before(new java.util.Date())
                && invoice.getDueAt() != null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Liên kết thanh toán không hợp lệ hoặc đã hết hạn");
        }
        return invoice;
    }

    private record Payer(String name, String email) { }

    private record PreparedPaymentLink(Invoice invoice, String recipient, String payerName,
                                       String courseTitle, String link, LocalDateTime expiresAt) { }

    private Payer resolvePayer(Invoice invoice) {
        if (invoice.getStudentId() != null) {
            return studentRepository.findById(invoice.getStudentId())
                    .map(s -> new Payer(s.getFullName(), s.getEmail()))
                    .orElse(new Payer(null, null));
        }
        if (invoice.getLeadId() != null) {
            return leadRepository.findById(invoice.getLeadId())
                    .map(l -> new Payer(l.getFullName(), l.getEmail()))
                    .orElse(new Payer(null, null));
        }
        return new Payer(invoice.getPayerName(), invoice.getPayerEmail());
    }

    private String maskEmail(String email) {
        if (email == null) return null;
        int at = email.indexOf('@');
        if (at <= 1) return email;
        return email.charAt(0) + "***" + email.substring(at);
    }

    private String trimTrailingSlash(String url) {
        return url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
    }
}
