package com.ecms_web_application.OC01.service;

import java.time.LocalDateTime;
import java.time.LocalDate;

/**
 * Service gửi email giao dịch.
 */
public interface EmailService {
    void sendOtpEmail(String to, String otp);
    void sendPasswordChangedEmail(String to);
    void sendAccountLockedEmail(String to, String fullName, String reason, LocalDateTime lockedUntil);
    /** Gửi link thanh toán học phí (chuyển khoản/VNPAY) cho người nộp. */
    void sendTuitionPaymentLinkEmail(String to, String fullName, String invoiceCode, String courseTitle,
                                     java.math.BigDecimal amount, LocalDateTime dueAt, String paymentLink);

    /** Nhắc hạn thanh toán học phí (trước khi hết hạn). */
    void sendTuitionPaymentDueReminderEmail(String to, String fullName, String invoiceCode, String courseTitle,
                                            java.math.BigDecimal amount, LocalDateTime dueAt, String paymentLink);

    /** Gửi thông báo gia hạn hóa đơn học phí cho khách và kèm link thanh toán mới. */
    void sendTuitionInvoiceExtendedEmail(String to, String fullName, String invoiceCode, String courseTitle,
                                         java.math.BigDecimal amount, LocalDateTime dueAt, String paymentLink);

    /** Gửi thông báo hóa đơn học phí đã bị hủy cho người nộp. */
    void sendTuitionInvoiceCancelledEmail(String to, String fullName, String invoiceCode, String courseTitle,
                                          java.math.BigDecimal amount, String reason);

    /** Gửi email thông báo khóa học bị hủy cho học viên đã ghi danh. */
    void sendCourseCancellationEmail(String to, String fullName, String courseTitle,
                                     String courseCode, String reason);

    /** Gửi hóa đơn và, nếu đã tạo ghi danh, xác nhận ghi danh trong cùng email.
     *  @param temporaryPassword mật khẩu tạm của tài khoản vừa được cấp (null nếu khách đã có tài khoản). */
    void sendTuitionPaidInvoiceEmail(String to, String fullName, String phone, String invoiceCode,
                                     LocalDateTime invoiceCreatedAt, String courseCode, String courseTitle,
                                     LocalDateTime paidAt, java.math.BigDecimal amount, String paymentMethod,
                                     String transactionReference, String loginEmail, String temporaryPassword,
                                     String studentCode, boolean enrollmentConfirmed);

    /** Gửi xác nhận hoàn tiền cho người nhận sau khi chứng từ hoàn tiền được ghi nhận. */
    void sendTuitionRefundEmail(String to, String fullName, String refundInvoiceCode,
                                String originalInvoiceCode, String courseTitle, LocalDateTime refundedAt,
                                java.math.BigDecimal amount, String paymentMethod,
                                String transactionReference, String reason);

    void sendStudentAccountCredentialsEmail(String to, String fullName, String studentCode, String password, String courseName, String loginUrl);
    void sendEnrollmentNotificationEmail(String to, String fullName, String studentCode, String courseName, String loginUrl);
    void sendGuardianReportEmail(String to, String guardianName, String studentName, String studentCode, String subject, String bodyHtml);

    /** Gửi nhắc học viên khi thời hạn bảo lưu đã kết thúc. */
    void sendEnrollmentHoldExpiredEmail(String to, String fullName, String courseName, LocalDate holdEndDate);

    /** Xác nhận hồ sơ bảo lưu khóa học được Admin/Academic Admin ghi nhận thành công. */
    void sendEnrollmentReservedEmail(String to, String fullName, String courseName,
                                     LocalDate holdStartDate, LocalDate holdEndDate, String reason);
}
