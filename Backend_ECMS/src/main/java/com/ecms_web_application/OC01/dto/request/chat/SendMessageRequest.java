package com.ecms_web_application.OC01.dto.request.chat;

import com.ecms_web_application.OC01.entity.enums.MessageType;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;

@Data
public class SendMessageRequest {

    private MessageType messageType = MessageType.TEXT;

    @Size(max = 10_000, message = "Nội dung tối đa 10000 ký tự")
    private String content;

    /** Dùng khi messageType là file/image/video/audio (upload trước qua fileApi) */
    private String fileUrl;
    @Size(max = 255) private String fileName;
    private Long fileSize;
    @Size(max = 100) private String mimeType;
    @Size(max = 50)  private String fileFormat;

    /** Danh sách attachment (nếu tin nhắn gửi kèm nhiều file) */
    private List<AttachmentInput> attachments;

    private Long replyToMessageId;

    @Data
    public static class AttachmentInput {
        private String fileUrl;
        private String fileName;
        private Long fileSize;
        private String mimeType;
        private String fileFormat;
        private Integer width;
        private Integer height;
        private Integer duration;
    }
}