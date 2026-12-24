package com.ecms_web_application.OC01.dto.response.chat;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatMessageAttachmentResponse {

    private Long id;
    private String fileUrl;
    private String fileName;
    private Long fileSize;
    private String mimeType;
    private String fileFormat;
    private Integer width;
    private Integer height;
    private Integer duration;
}