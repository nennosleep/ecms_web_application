package com.ecms_web_application.OC01.dto.response.tuition;

/**
 * Kết quả tạo hóa đơn từ lead.
 * paymentLink chỉ có khi tạo hóa đơn chuyển khoản cho khách hàng mới; link được tạo ngay,
 * email gửi nền sau khi commit để API không phải chờ SMTP. Học viên cũ thanh toán từ mục Hóa đơn.
 */
public record CreateInvoiceFromLeadResponse(
        InvoiceResponse invoice,
        PaymentLinkResponse paymentLink
) {
}
