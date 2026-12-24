package com.ecms_web_application.OC01.service.impl;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import com.ecms_web_application.OC01.service.EmailService;

import java.time.LocalDateTime;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;

@Slf4j
@Service
@RequiredArgsConstructor
public class EmailServiceImpl implements EmailService {

    private final JavaMailSender mailSender;

    @Value("${app.mail.from:${spring.mail.username:noreply@ecms.vn}}")
    private String fromEmail;

    /** Tên hiển thị của người gửi (có thể ghi đè bằng biến môi trường MAIL_FROM_NAME). */
    @Value("${app.mail.from-name:ECMS}")
    private String fromName;

    /** Trang đăng nhập của cổng học viên, dùng trong email cấp tài khoản. */
    @Value("${APP_STUDYING_URL:http://localhost:5174}")
    private String studyingUrl;

    // ===== CRITICAL → gửi OTP =====
    @Override
    public void sendOtpEmail(String to, String otp) {
        log.info("==========================================================");
        log.info("[OTP XÁC MINH ĐẶT LẠI MẬT KHẨU] Email: {} | Mã OTP: {}", to, otp);
        log.info("==========================================================");
        String html = buildHtml("Đặt lại mật khẩu",
                "<p style='text-align:center'>Mã OTP của bạn là:</p>"
                        + "<div class='code'>" + otp + "</div>"
                        + "<p class='muted'>Mã hết hạn sau <strong>5 phút</strong>.</p>");
        doSend(to, "Mã OTP đặt lại mật khẩu", html, false);
    }

    // ===== Informational → swallow khi lỗi =====
    @Override
    public void sendPasswordChangedEmail(String to) {
        String html = buildHtml("Mật khẩu đã được thay đổi",
                "<p>Mật khẩu của bạn vừa được thay đổi thành công.</p>"
                        + "<p class='muted'>Nếu không phải bạn, hãy liên hệ hỗ trợ ngay.</p>");
        doSend(to, "Mật khẩu đã được thay đổi", html, false);
    }

    // ===== CORE =====
    private void doSend(String to, String subject, String html, boolean throwOnError) {
        try {
            String sender = (fromEmail != null && !fromEmail.isBlank()) ? fromEmail : "noreply@ecms.vn";
            String senderName = (fromName != null && !fromName.isBlank()) ? fromName.trim() : null;
            MimeMessage msg = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(msg, true, "UTF-8");
            if (senderName != null) {
                helper.setFrom(new InternetAddress(sender, senderName, "UTF-8"));
            } else {
                helper.setFrom(sender);
            }
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(html, true);
            mailSender.send(msg);
            log.info("[Email] Sent '{}' to {}", subject, to);
        } catch (Exception e) {
            log.warn("[Email] Không thể gửi email trực tiếp qua SMTP ('{}' tới {}): {}", subject, to, e.getMessage());
            if (throwOnError) throw new RuntimeException("Failed to send email", e);
        }
    }

    private String buildHtml(String title, String bodyHtml) {
        return "<div style='font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;"
                + "border:1px solid #eee;border-radius:8px'>"
                + "<h2 style='color:#333;text-align:center;margin-bottom:16px'>" + esc(title) + "</h2>"
                + bodyHtml
                + "<hr style='border:none;border-top:1px solid #eee;margin:24px 0'/>"
                + "<p style='color:#999;font-size:12px;text-align:center'>ECMS</p>"
                + "<style>"
                + ".code{background:#f5f5f5;padding:20px;border-radius:8px;text-align:center;"
                + "margin:20px 0;font-size:36px;letter-spacing:8px;color:#2196F3;font-weight:bold}"
                + ".muted{color:#999;font-size:14px}"
                + ".reason{background:#fff3e0;border-left:4px solid #ff9800;padding:12px;margin:16px 0}"
                + "</style></div>";
    }

    private String esc(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
                .replace("\"", "&quot;");
    }

    @Override
    public void sendAccountLockedEmail(String to, String fullName,
                                       String reason, LocalDateTime lockedUntil) {
        String body = "<p>Xin chào <strong>" + esc(fullName) + "</strong>,</p>"
                + "<p>Tài khoản ECMS của bạn đã bị <strong style='color:#d32f2f'>khóa</strong>.</p>"
                + (reason != null && !reason.isBlank()
                ? "<div class='reason'><b>Lý do:</b> " + esc(reason) + "</div>" : "")
                + (lockedUntil != null
                ? "<p><b>Tự động mở khóa lúc:</b> " + lockedUntil + "</p>"
                : "<p>Tài khoản sẽ bị khóa cho đến khi quản trị viên mở lại.</p>")
                + "<p class='muted'>Nếu bạn không thực hiện hành động này, hãy liên hệ hỗ trợ ngay.</p>";

        doSend(to, "Tài khoản của bạn đã bị khóa",
                buildHtml("Tài khoản đã bị khóa", body), false);
    }

    @Override
    public void sendTuitionPaymentLinkEmail(String to, String fullName, String invoiceCode, String courseTitle,
                                            java.math.BigDecimal amount, LocalDateTime dueAt, String paymentLink) {
        String amountText = String.format("%,.0f đ", amount).replace(',', '.');
        String dueText = dueAt != null
                ? dueAt.format(java.time.format.DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy"))
                : null;
        String body = "<p>Xin chào <strong>" + esc(fullName) + "</strong>,</p>"
                + "<p>Trung tâm gửi bạn thông tin học phí khóa học <strong>" + esc(courseTitle) + "</strong>.</p>"
                + "<table style='width:100%;border-collapse:collapse;margin:16px 0'>"
                + row("Mã hóa đơn", esc(invoiceCode))
                + row("Số tiền", "<strong>" + esc(amountText) + "</strong>")
                + (dueText != null ? row("Hạn thanh toán", esc(dueText)) : "")
                + "</table>"
                + "<p style='text-align:center;margin:24px 0'>"
                + "<a href='" + esc(paymentLink) + "' target='_blank' rel='noopener noreferrer' style='background:#2196F3;color:#fff;padding:12px 28px;"
                + "border-radius:6px;text-decoration:none;font-weight:bold'>Thanh toán qua VNPAY</a></p>"
                + "<p class='muted'>Nếu nút không bấm được, mở liên kết sau: <br/>"
                + "<a href='" + esc(paymentLink) + "'>" + esc(paymentLink) + "</a></p>"
                + "<p class='muted'>Sau khi thanh toán thành công, bạn sẽ nhận được email xác nhận.</p>";
        doSend(to, "Thanh toán học phí " + invoiceCode, buildHtml("Thanh toán học phí", body), true);
    }

    @Override
    public void sendTuitionPaymentDueReminderEmail(String to, String fullName, String invoiceCode, String courseTitle,
                                                   java.math.BigDecimal amount, LocalDateTime dueAt, String paymentLink) {
        String amountText = String.format("%,.0f đ", amount).replace(',', '.');
        String dueText = dueAt != null
                ? dueAt.format(java.time.format.DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy"))
                : null;
        String body = "<p>Xin chào <strong>" + esc(fullName) + "</strong>,</p>"
                + "<p>Hóa đơn học phí <strong>" + esc(invoiceCode) + "</strong> cho khóa học <strong>"
                + esc(courseTitle) + "</strong> sẽ hết hạn thanh toán sau khoảng <strong>3 giờ</strong>.</p>"
                + "<table style='width:100%;border-collapse:collapse;margin:16px 0'>"
                + row("Mã hóa đơn", esc(invoiceCode))
                + row("Số tiền", "<strong>" + esc(amountText) + "</strong>")
                + (dueText != null ? row("Hạn thanh toán", esc(dueText)) : "")
                + "</table>"
                + "<p>Vui lòng thanh toán trước hạn để tránh hóa đơn bị quá hạn.</p>"
                + "<p style='text-align:center;margin:24px 0'>"
                + "<a href='" + esc(paymentLink) + "' target='_blank' rel='noopener noreferrer' style='background:#2196F3;color:#fff;padding:12px 28px;"
                + "border-radius:6px;text-decoration:none;font-weight:bold'>Thanh toán ngay</a></p>"
                + "<p class='muted'>Nếu nút không bấm được, mở liên kết sau: <br/>"
                + "<a href='" + esc(paymentLink) + "'>" + esc(paymentLink) + "</a></p>";
        doSend(to, "Nhắc thanh toán hóa đơn " + invoiceCode, buildHtml("Nhắc hạn thanh toán học phí", body), true);
    }

    @Override
    public void sendTuitionInvoiceExtendedEmail(String to, String fullName, String invoiceCode, String courseTitle,
                                                java.math.BigDecimal amount, LocalDateTime dueAt, String paymentLink) {
        String amountText = String.format("%,.0f đ", amount).replace(',', '.');
        String dueText = dueAt != null
                ? dueAt.format(java.time.format.DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy"))
                : "";
        String body = "<p>Xin chào <strong>" + esc(fullName) + "</strong>,</p>"
                + "<p>Hóa đơn học phí <strong>" + esc(invoiceCode) + "</strong> cho khóa học <strong>"
                + esc(courseTitle) + "</strong> đã được gia hạn.</p>"
                + "<table style='width:100%;border-collapse:collapse;margin:16px 0'>"
                + row("Mã hóa đơn", esc(invoiceCode))
                + row("Số tiền", "<strong>" + esc(amountText) + "</strong>")
                + (dueAt != null ? row("Hạn thanh toán mới", esc(dueText)) : "")
                + "</table>"
                + "<p>Vui lòng tranh thủ thanh toán trước hạn mới để giữ chỗ trong khóa học.</p>"
                + "<p style='text-align:center;margin:24px 0'>"
                + "<a href='" + esc(paymentLink) + "' target='_blank' rel='noopener noreferrer' style='background:#2196F3;color:#fff;padding:12px 28px;"
                + "border-radius:6px;text-decoration:none;font-weight:bold'>Thanh toán ngay</a></p>"
                + "<p class='muted'>Nếu nút không bấm được, mở liên kết sau: <br/>"
                + "<a href='" + esc(paymentLink) + "'>" + esc(paymentLink) + "</a></p>";
        doSend(to, "Hóa đơn " + invoiceCode + " đã được gia hạn", buildHtml("Hóa đơn đã được gia hạn", body), true);
    }

    @Override
    public void sendTuitionInvoiceCancelledEmail(String to, String fullName, String invoiceCode, String courseTitle,
                                                  java.math.BigDecimal amount, String reason) {
        String amountText = String.format("%,.0f đ", amount).replace(',', '.');
        String reasonText = reason != null && !reason.isBlank() ? reason.trim() : "Không có thông tin";
        String body = "<p>Xin chào <strong>" + esc(fullName) + "</strong>,</p>"
                + "<p>Hóa đơn học phí <strong>" + esc(invoiceCode) + "</strong> cho khóa học <strong>"
                + esc(courseTitle) + "</strong> đã được hủy.</p>"
                + "<table style='width:100%;border-collapse:collapse;margin:16px 0'>"
                + row("Mã hóa đơn", esc(invoiceCode))
                + row("Khóa học", esc(courseTitle))
                + row("Số tiền", "<strong>" + esc(amountText) + "</strong>")
                + row("Lý do hủy", esc(reasonText))
                + "</table>"
                + "<p>Link thanh toán của hóa đơn này không còn hiệu lực. Nếu bạn đã chuyển tiền hoặc cần được hỗ trợ, vui lòng liên hệ trung tâm.</p>";
        doSend(to, "Hóa đơn " + invoiceCode + " đã được hủy",
                buildHtml("Thông báo hủy hóa đơn", body), true);
    }

    @Override
    public void sendTuitionPaidInvoiceEmail(String to, String fullName, String phone, String invoiceCode,
                                            LocalDateTime invoiceCreatedAt, String courseCode, String courseTitle,
                                            LocalDateTime paidAt, java.math.BigDecimal amount, String paymentMethod,
                                            String transactionReference, String loginEmail, String temporaryPassword,
                                            String studentCode, boolean enrollmentConfirmed) {
        String amountText = String.format("%,.0f ₫", amount).replace(',', '.');
        String paidText = paidAt != null
                ? formatInvoiceDate(paidAt)
                : "Đã thanh toán";
        String credentialsBlock = temporaryPassword == null || temporaryPassword.isBlank()
                ? ""
                : buildCredentialsBlock(loginEmail != null && !loginEmail.isBlank() ? loginEmail : to,
                        temporaryPassword);
        String body = "<p style='margin:0 0 16px'>Xin chào <strong>" + esc(fullName) + "</strong>,</p>"
                + "<div style='padding:14px 16px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;margin:16px 0'>"
                + "<strong style='color:#15803d'>" + (enrollmentConfirmed
                        ? "Thanh toán thành công · Đã tạo hồ sơ học viên · Ghi danh thành công"
                        : "Thanh toán học phí thành công") + "</strong></div>"
                + (enrollmentConfirmed
                    ? "<p style='margin:0 0 16px;color:#334155'>Hồ sơ học viên của bạn đã được tạo và bạn đã được ghi danh vào khóa học:</p>"
                        + "<div style='padding:14px 16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;margin-bottom:18px'>"
                        + (courseCode != null && !courseCode.isBlank()
                            ? "<div style='font-size:12px;color:#64748b;margin-bottom:4px'>" + esc(courseCode) + "</div>" : "")
                        + "<strong style='font-size:17px;color:#0f172a'>" + esc(courseTitle) + "</strong>"
                        + (studentCode != null && !studentCode.isBlank()
                            ? "<div style='margin-top:8px;color:#475569'>Mã học viên: <strong>" + esc(studentCode) + "</strong></div>" : "")
                        + "</div>"
                    : "<p style='margin:0 0 16px;color:#475569'>ECMS đã nhận được khoản thanh toán học phí của bạn.</p>")
                + "<div style='font-weight:bold;color:#0f172a;margin:18px 0 8px'>Thông tin hóa đơn</div>"
                + "<table role='presentation' style='width:100%;border-collapse:collapse'>"
                + invoiceRow("Mã hóa đơn", "<strong>" + esc(invoiceCode) + "</strong>")
                + invoiceRow("Khóa học", esc(courseTitle))
                + invoiceRow("Số tiền", "<strong style='color:#0b67c2'>" + esc(amountText) + "</strong>")
                + invoiceRow("Thanh toán lúc", esc(paidText))
                + invoiceRow("Phương thức", esc(paymentMethod != null && !paymentMethod.isBlank()
                        ? paymentMethod : "Không có thông tin"))
                + (transactionReference != null && !transactionReference.isBlank()
                    ? invoiceRow("Mã giao dịch", esc(transactionReference)) : "")
                + (phone != null && !phone.isBlank() ? invoiceRow("Số điện thoại", esc(phone)) : "")
                + "</table>"
                + credentialsBlock
                + "<p style='margin:20px 0 0;color:#64748b;font-size:12px'>Vui lòng lưu email này để tra cứu hóa đơn khi cần.</p>";
        String subject = enrollmentConfirmed
                ? "[ECMS] Ghi danh thành công & thanh toán học phí - " + courseTitle
                : "[ECMS] Thanh toán học phí thành công - " + invoiceCode;
        doSend(to, subject, buildHtml("Xác nhận ghi danh & thanh toán", body), false);
    }

    @Override
    public void sendTuitionRefundEmail(String to, String fullName, String refundInvoiceCode,
                                       String originalInvoiceCode, String courseTitle, LocalDateTime refundedAt,
                                       java.math.BigDecimal amount, String paymentMethod,
                                       String transactionReference, String reason) {
        String amountText = String.format("%,.0f ₫", amount).replace(',', '.');
        String refundedText = formatInvoiceDate(refundedAt);
        String body = "<p style='margin:0 0 16px'>Xin chào <strong>" + esc(fullName) + "</strong>,</p>"
                + "<p style='margin:0 0 20px;color:#475569'>ECMS xác nhận trung tâm đã hoàn tiền cho bạn. "
                + "Thông tin chứng từ hoàn tiền được ghi dưới đây.</p>"
                + "<div style='padding:14px 16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;margin-bottom:18px'>"
                + "<div style='font-size:12px;color:#64748b;margin-bottom:5px'>MÃ CHỨNG TỪ HOÀN TIỀN</div>"
                + "<strong style='font-size:18px;letter-spacing:.3px;color:#0f172a'>" + esc(refundInvoiceCode) + "</strong>"
                + "<span style='float:right;padding:5px 10px;background:#dcfce7;color:#15803d;"
                + "border-radius:20px;font-size:12px;font-weight:bold'>ĐÃ HOÀN TIỀN</span></div>"
                + "<div style='font-weight:bold;color:#0f172a;margin:18px 0 8px'>Thông tin người nhận</div>"
                + "<table role='presentation' style='width:100%;border-collapse:collapse;margin-bottom:18px'>"
                + invoiceRow("Họ và tên", esc(fullName))
                + invoiceRow("Email", esc(to))
                + "</table>"
                + "<div style='font-weight:bold;color:#0f172a;margin:18px 0 8px'>Chi tiết hoàn tiền</div>"
                + "<table role='presentation' style='width:100%;border-collapse:collapse;margin-bottom:12px'>"
                + invoiceRow("Hóa đơn gốc", esc(originalInvoiceCode != null && !originalInvoiceCode.isBlank()
                        ? originalInvoiceCode : "Không có thông tin"))
                + invoiceRow("Khóa học", esc(courseTitle != null && !courseTitle.isBlank()
                        ? courseTitle : "Không có thông tin"))
                + invoiceRow("Ngày hoàn tiền", esc(refundedText))
                + invoiceRow("Phương thức", esc(paymentMethod != null && !paymentMethod.isBlank()
                        ? paymentMethod : "Không có thông tin"))
                + (transactionReference != null && !transactionReference.isBlank()
                        ? invoiceRow("Mã giao dịch", esc(transactionReference)) : "")
                + "</table>"
                + "<table role='presentation' style='width:100%;border-collapse:collapse;margin-top:12px'>"
                + "<tr><td style='padding:12px 8px;text-align:right;color:#475569'>Số tiền hoàn</td>"
                + "<td style='padding:12px 8px;text-align:right;font-size:20px;font-weight:bold;color:#0b67c2;width:38%'>"
                + esc(amountText) + "</td></tr></table>"
                + (reason != null && !reason.isBlank()
                        ? "<div class='reason'><b>Lý do hoàn tiền:</b> " + esc(reason) + "</div>" : "")
                + "<p style='margin:20px 0 0;color:#64748b;font-size:12px'>Email này được tạo tự động từ hệ thống ECMS. "
                + "Vui lòng lưu lại để tra cứu hoặc đối chiếu khi cần hỗ trợ.</p>";
        doSend(to, "Xác nhận hoàn tiền " + refundInvoiceCode,
                buildHtml("Xác nhận hoàn tiền", body), false);
    }

    /** Shows credentials only when this payment created a new student account. */
    private String buildCredentialsBlock(String email, String temporaryPassword) {
        String baseUrl = (studyingUrl != null && !studyingUrl.isBlank())
                ? studyingUrl.trim()
                : "http://localhost:5174";
        String loginUrl = baseUrl.endsWith("/") ? baseUrl + "login" : baseUrl + "/login";
        return "<div style='margin-top:22px;padding:18px 16px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px'>"
                + "<div style='font-size:12px;letter-spacing:.4px;color:#1d4ed8;font-weight:bold;margin-bottom:8px'>"
                + "TÀI KHOẢN HỌC VIÊN CỦA BẠN</div>"
                + "<p style='margin:0 0 12px;color:#334155'>Trung tâm đã tạo tài khoản học viên cho bạn. "
                + "Dùng thông tin dưới đây để đăng nhập cổng học viên.</p>"
                + "<table role='presentation' style='width:100%;border-collapse:collapse'>"
                + invoiceRow("Email đăng nhập", esc(email))
                + invoiceRow("Mật khẩu tạm", "<code style='background:#fff;padding:3px 8px;border-radius:4px;"
                + "border:1px solid #cbd5e1;font-size:14px'>" + esc(temporaryPassword) + "</code>")
                + "</table>"
                + "<p style='text-align:center;margin:18px 0 8px'>"
                + "<a href='" + esc(loginUrl) + "' style='background:#2563eb;color:#fff;padding:11px 26px;"
                + "border-radius:6px;text-decoration:none;font-weight:bold'>Đăng nhập ngay</a></p>"
                + "<p style='margin:0;color:#64748b;font-size:12px'>Vì lý do bảo mật, hãy đổi mật khẩu sau lần "
                + "đăng nhập đầu tiên. Nếu cần hỗ trợ, vui lòng liên hệ trung tâm.</p>"
                + "</div>";
    }

    private String formatInvoiceDate(LocalDateTime dateTime) {
        return dateTime != null
                ? dateTime.format(java.time.format.DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy"))
                : "—";
    }

    private String invoiceRow(String label, String valueHtml) {
        return "<tr><td style='padding:8px;border-bottom:1px solid #edf2f7;color:#64748b;width:38%'>"
                + esc(label) + "</td><td style='padding:8px;border-bottom:1px solid #edf2f7;color:#0f172a'>"
                + valueHtml + "</td></tr>";
    }

    private String invoiceCell(String valueHtml, boolean header) {
        String style = header
                ? "padding:10px 8px;text-align:left;color:#475569;border-bottom:1px solid #e2e8f0;font-size:12px"
                : "padding:12px 8px;vertical-align:top;color:#0f172a;border-bottom:1px solid #edf2f7";
        return "<td style='" + style + "'>" + valueHtml + "</td>";
    }

    private String row(String label, String valueHtml) {
        return "<tr>"
                + "<td style='padding:8px 0;color:#666;width:40%'>" + esc(label) + "</td>"
                + "<td style='padding:8px 0'>" + valueHtml + "</td>"
                + "</tr>";
    }

    @Override
    public void sendStudentAccountCredentialsEmail(String to, String fullName, String studentCode,
                                                  String password, String courseName, String loginUrl) {
        log.info("==========================================================");
        log.info("[CẤP TÀI KHOẢN HỌC VIÊN KHI GHI DANH]");
        log.info("Họ tên: {}", fullName);
        log.info("Mã học viên: {}", studentCode);
        log.info("Email đăng nhập: {}", to);
        log.info("Mật khẩu khởi tạo: {}", password);
        log.info("Khóa học: {}", courseName);
        log.info("Link đăng nhập: {}", loginUrl);
        log.info("==========================================================");

        String effectiveLoginUrl = (loginUrl != null && !loginUrl.isBlank()) ? loginUrl : "http://localhost:5174/login";
        String body = "<p>Xin chào <strong>" + esc(fullName) + "</strong>,</p>"
                + "<p>Chúc mừng bạn đã được <strong>ghi danh thành công</strong> vào khóa học <strong>" + esc(courseName) + "</strong> tại Trung tâm ECMS!</p>"
                + "<p>Dưới đây là thông tin tài khoản học tập trực tuyến của bạn:</p>"
                + "<div style='background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px;margin:16px 0;line-height:1.8'>"
                + "  <div>• <b>Mã học viên:</b> <span style='color:#1677ff;font-weight:bold'>" + esc(studentCode) + "</span></div>"
                + "  <div>• <b>Tên đăng nhập (Email):</b> <b>" + esc(to) + "</b></div>"
                + "  <div>• <b>Mật khẩu đăng nhập:</b> <span style='background:#e0f2fe;color:#0369a1;padding:2px 8px;border-radius:4px;font-family:monospace;font-size:15px;font-weight:bold'>" + esc(password) + "</span></div>"
                + "</div>"
                + "<div style='text-align:center;margin:24px 0'>"
                + "  <a href='" + esc(effectiveLoginUrl) + "' style='background:#1677ff;color:#ffffff;text-decoration:none;padding:12px 28px;border-radius:6px;font-weight:bold;display:inline-block'>"
                + "    Đăng nhập vào hệ thống học tập"
                + "  </a>"
                + "</div>"
                + "<p class='muted' style='font-size:13px'>* <i>Lưu ý:</i> Vì lý do bảo mật, vui lòng đăng nhập và đổi mật khẩu sau lần đăng nhập đầu tiên.</p>";

        doSend(to, "[ECMS] Chúc mừng bạn đã ghi danh - Thông tin tài khoản học tập",
                buildHtml("Thông Tin Tài Khoản Học Tập ECMS", body), false);
    }

    @Override
    public void sendEnrollmentNotificationEmail(String to, String fullName, String studentCode,
                                               String courseName, String loginUrl) {
        log.info("==========================================================");
        log.info("[THÔNG BÁO GHI DANH KHÓA HỌC MỚI] Email: {} | Khóa: {}", to, courseName);
        log.info("==========================================================");

        String effectiveLoginUrl = (loginUrl != null && !loginUrl.isBlank()) ? loginUrl : "http://localhost:5174/login";
        String body = "<p>Xin chào <strong>" + esc(fullName) + "</strong> (Mã HV: <b>" + esc(studentCode) + "</b>),</p>"
                + "<p>Bạn đã được <strong>ghi danh thành công</strong> vào khóa học mới: <strong>" + esc(courseName) + "</strong> tại Trung tâm ECMS!</p>"
                + "<p>Bạn có thể sử dụng tài khoản học viên hiện có để đăng nhập và bắt đầu lộ trình học tập ngay hôm nay.</p>"
                + "<div style='text-align:center;margin:24px 0'>"
                + "  <a href='" + esc(effectiveLoginUrl) + "' style='background:#10b981;color:#ffffff;text-decoration:none;padding:12px 28px;border-radius:6px;font-weight:bold;display:inline-block'>"
                + "    Vào học ngay"
                + "  </a>"
                + "</div>";

        doSend(to, "[ECMS] Xác nhận ghi danh thành công khóa học " + courseName,
                buildHtml("Xác Nhận Ghi Danh Khóa Học", body), false);
    }

    @Override
    public void sendGuardianReportEmail(String to, String guardianName, String studentName,
                                        String studentCode, String subject, String bodyHtml) {
        String greeting = "<p>Kính gửi Quý phụ huynh <strong>" + esc(guardianName) + "</strong>,</p>"
                + "<p>Trung tâm ECMS xin gửi thông báo cập nhật tình hình của học viên <strong>"
                + esc(studentName) + "</strong> (Mã HV: <b>" + esc(studentCode) + "</b>):</p>";
        doSend(to, subject, buildHtml(subject, greeting + bodyHtml), false);
    }

    @Override
    public void sendEnrollmentHoldExpiredEmail(String to, String fullName, String courseName,
                                               LocalDate holdEndDate) {
        String effectiveName = fullName != null && !fullName.isBlank() ? fullName : "bạn";
        String endDate = holdEndDate != null
                ? holdEndDate.format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy"))
                : "vừa qua";
        String baseUrl = (studyingUrl != null && !studyingUrl.isBlank())
                ? studyingUrl.trim() : "http://localhost:5174";
        String coursesUrl = baseUrl.endsWith("/")
                ? baseUrl + "student/my-courses" : baseUrl + "/student/my-courses";
        String body = "<p>Xin chào <strong>" + esc(effectiveName) + "</strong>,</p>"
                + "<p>Thời hạn bảo lưu khóa học <strong>" + esc(courseName)
                + "</strong> của bạn đã kết thúc ngày <strong>" + esc(endDate) + "</strong>.</p>"
                + "<p>Vui lòng liên hệ trung tâm để được tư vấn và sắp xếp khóa học tiếp theo phù hợp.</p>"
                + "<div style='text-align:center;margin:24px 0'>"
                + "<a href='" + esc(coursesUrl) + "' style='background:#2563eb;color:#fff;padding:12px 24px;"
                + "border-radius:6px;text-decoration:none;font-weight:bold'>Xem khóa học của tôi</a></div>";
        doSend(to, "[ECMS] Thời hạn bảo lưu khóa học đã kết thúc",
                buildHtml("Thông báo hết thời hạn bảo lưu", body), false);
    }

    @Override
    public void sendEnrollmentReservedEmail(String to, String fullName, String courseName,
                                            LocalDate holdStartDate, LocalDate holdEndDate, String reason) {
        String effectiveName = fullName != null && !fullName.isBlank() ? fullName : "bạn";
        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("dd/MM/yyyy");
        String startDate = holdStartDate != null ? holdStartDate.format(formatter) : "...";
        String endDate = holdEndDate != null ? holdEndDate.format(formatter) : "...";
        String reasonLine = reason != null && !reason.isBlank()
                ? "<p>Lý do bảo lưu: <strong>" + esc(reason) + "</strong>.</p>" : "";

        String body = "<p>Xin chào <strong>" + esc(effectiveName) + "</strong>,</p>"
                + "<p>Hồ sơ bảo lưu khóa học <strong>" + esc(courseName)
                + "</strong> của bạn đã được ghi nhận thành công.</p>"
                + "<p>Thời gian bảo lưu: <strong>" + startDate + " → " + endDate + "</strong>.</p>"
                + reasonLine
                + "<p>Vui lòng theo dõi lịch học và liên hệ trung tâm nếu cần hỗ trợ thêm.</p>";

        doSend(to, "[ECMS] Xác nhận hồ sơ bảo lưu khóa học " + courseName,
                buildHtml("Xác Nhận Bảo Lưu Khóa Học", body), false);
    }

    @Override
    public void sendCourseCancellationEmail(String to, String fullName, String courseTitle,
                                            String courseCode, String reason) {
        String effectiveName = fullName != null && !fullName.isBlank() ? fullName : "bạn";
        String effectiveTitle = courseTitle != null && !courseTitle.isBlank()
                ? courseTitle : "khóa học";
        String codeLine = courseCode != null && !courseCode.isBlank()
                ? " <span style='color:#64748b'>(" + esc(courseCode) + ")</span>" : "";
        String reasonLine = reason != null && !reason.isBlank()
                ? "<div class='reason'><b>Lý do hủy:</b> " + esc(reason.trim()) + "</div>" : "";
        String baseUrl = studyingUrl != null && !studyingUrl.isBlank()
                ? studyingUrl.trim() : "http://localhost:5174";
        String coursesUrl = baseUrl.endsWith("/")
                ? baseUrl + "student/my-courses" : baseUrl + "/student/my-courses";
        String body = "<p>Xin chào <strong>" + esc(effectiveName) + "</strong>,</p>"
                + "<p>Khóa học <strong>" + esc(effectiveTitle) + "</strong>" + codeLine
                + " đã bị hủy. Ghi danh của bạn vào khóa học này đã được chấm dứt.</p>"
                + reasonLine
                + "<p>Vui lòng liên hệ trung tâm để được hỗ trợ về phương án học tập hoặc học phí.</p>"
                + "<div style='text-align:center;margin:24px 0'>"
                + "<a href='" + esc(coursesUrl) + "' style='background:#2563eb;color:#fff;padding:12px 24px;"
                + "border-radius:6px;text-decoration:none;font-weight:bold'>Xem khóa học của tôi</a></div>";
        doSend(to, "[ECMS] Thông báo hủy khóa học " + effectiveTitle,
                buildHtml("Thông báo hủy khóa học", body), false);
    }
}
