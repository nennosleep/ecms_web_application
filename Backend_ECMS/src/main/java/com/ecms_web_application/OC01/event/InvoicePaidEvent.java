package com.ecms_web_application.OC01.event;

/**
 * @param sendDefaultNotification false khi thông báo đã được phát riêng bởi luồng tạo hóa đơn từ lead.
 *                                Vẫn giữ event để tạo ghi danh / gửi email xác nhận thanh toán.
 */
public record InvoicePaidEvent(Long invoiceId, boolean sendDefaultNotification) {

    public InvoicePaidEvent(Long invoiceId) {
        this(invoiceId, true);
    }
}
