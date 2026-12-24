package com.ecms_web_application.OC01.event;

/** Phát sau khi request được lưu thành công, dùng cho chuông theo loại request. */
public record RequestCreatedEvent(Long requestId) { }
