package com.ecms_web_application.OC01.dto.response.chat;

import com.ecms_web_application.OC01.entity.enums.MessageType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatMessageResponse {

    private Long id;
    private Long conversationId;

    private ChatAccountSummary sender;

    private MessageType messageType;
    private String content;

    private String fileUrl;
    private String fileName;
    private Long fileSize;
    private String mimeType;
    private String fileFormat;

    private List<ChatMessageAttachmentResponse> attachments;

    private Long replyToMessageId;
    /** Preview ngắn của tin được reply (nếu có) */
    private String replyToPreview;

    private Boolean isDeleted;
    private Boolean isEdited;
    private LocalDateTime editedAt;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}