package com.ecms_web_application.OC01.dto.response.chat;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatUserSearchResponse {

    private Long accountId;
    private String fullName;
    private String email;
    private String phone;
    private String avatarUrl;
    private String roleCode;
    private Boolean isSystemAdmin;
}