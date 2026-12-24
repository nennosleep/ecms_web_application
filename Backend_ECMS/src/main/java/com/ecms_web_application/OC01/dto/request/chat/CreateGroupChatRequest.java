package com.ecms_web_application.OC01.dto.request.chat;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;

@Data
public class CreateGroupChatRequest {

    @NotBlank(message = "Tên nhóm không được để trống")
    @Size(max = 255, message = "Tên nhóm tối đa 255 ký tự")
    private String name;

    /** Danh sách accountId thành viên ban đầu (không bắt buộc) */
    private List<Long> memberAccountIds;
}