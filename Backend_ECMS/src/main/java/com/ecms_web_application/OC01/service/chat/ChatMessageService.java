package com.ecms_web_application.OC01.service.chat;

import com.ecms_web_application.OC01.dto.request.chat.SendMessageRequest;
import com.ecms_web_application.OC01.dto.request.chat.UpdateMessageRequest;
import com.ecms_web_application.OC01.dto.response.chat.ChatMessagePageResponse;
import com.ecms_web_application.OC01.dto.response.chat.ChatMessageResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface ChatMessageService {

    ChatMessageResponse sendMessage(Long conversationId, Long senderAccountId, SendMessageRequest req);

    ChatMessagePageResponse listMessages(Long conversationId, Long currentAccountId, Long beforeId, int limit);

    Page<ChatMessageResponse> searchMessages(Long conversationId, Long currentAccountId, String keyword, Pageable pageable);

    ChatMessageResponse editMessage(Long messageId, Long currentAccountId, UpdateMessageRequest req);

    void deleteMessage(Long messageId, Long currentAccountId);
}