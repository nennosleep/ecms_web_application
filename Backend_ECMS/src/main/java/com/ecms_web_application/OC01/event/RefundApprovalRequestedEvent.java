package com.ecms_web_application.OC01.event;

/** Phát sau khi kế toán gửi yêu cầu hoàn tiền để Admin phê duyệt. */
public record RefundApprovalRequestedEvent(Long requestId, Long invoiceId, Long requesterId) { }
