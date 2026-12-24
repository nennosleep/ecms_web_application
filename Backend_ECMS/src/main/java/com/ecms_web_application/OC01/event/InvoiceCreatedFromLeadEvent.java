package com.ecms_web_application.OC01.event;

import java.util.Objects;

/**
 * Hóa đơn học phí vừa được TVV/Admin tạo thủ công từ Lead.
 * <p>
 * Cờ {@code hadStudentAtCreation} được chốt ngay tại thời điểm tạo hóa đơn. Luồng ghi danh
 * OFFLINE chạy sau commit có thể gán {@code studentId} vào hóa đơn, nên listener thông báo
 * không được đọc lại {@code invoice.studentId} để quyết định người nhận — nếu không, khách
 * hàng mới (chưa có hồ sơ học viên lúc tạo) sẽ nhận nhầm thông báo dành cho học viên.
 *
 * @param hadStudentAtCreation true khi Lead đã khớp hồ sơ học viên ngay lúc tạo hóa đơn
 * @param studentIdAtCreation  hồ sơ học viên đó (null khi là khách hàng mới)
 */
public record InvoiceCreatedFromLeadEvent(Long invoiceId, boolean hadStudentAtCreation, Long studentIdAtCreation) {

    public InvoiceCreatedFromLeadEvent {
        Objects.requireNonNull(invoiceId, "invoiceId");
        if (hadStudentAtCreation && studentIdAtCreation == null) {
            throw new IllegalArgumentException(
                    "studentIdAtCreation phải có giá trị khi hadStudentAtCreation = true");
        }
        if (!hadStudentAtCreation && studentIdAtCreation != null) {
            throw new IllegalArgumentException(
                    "studentIdAtCreation phải là null khi hadStudentAtCreation = false");
        }
    }
}
