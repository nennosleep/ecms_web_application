package com.ecms_web_application.OC01.dto.response.chat;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatMessagePageResponse {

    private List<ChatMessageResponse> items;

    /** true nếu còn tin cũ hơn để load thêm */
    private boolean hasMore;

    /** Truyền vào request kế tiếp (beforeId=nextCursorId) để lấy trang cũ hơn */
    private Long nextCursorId;
}