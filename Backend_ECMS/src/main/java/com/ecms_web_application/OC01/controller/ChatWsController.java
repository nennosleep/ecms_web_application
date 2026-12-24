package com.ecms_web_application.OC01.controller;

import com.ecms_web_application.OC01.dto.request.chat.SendMessageRequest;
import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import com.ecms_web_application.OC01.service.chat.ChatMessageService;
import com.ecms_web_application.OC01.service.chat.ChatRealtimePublisher;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.MessagingException;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageExceptionHandler;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Controller;

import java.security.Principal;
import java.util.Map;

@Slf4j
@Controller
@RequiredArgsConstructor
public class ChatWsController {

    private final ChatMessageService messageService;
    private final SimpMessagingTemplate messagingTemplate;

    @MessageMapping("/chat.send/{conversationId}")
    public void sendMessageViaWs(
            @DestinationVariable Long conversationId,
            @Payload @Valid SendMessageRequest req,
            SimpMessageHeaderAccessor headerAccessor) {

        Long senderAccountId = resolveAccountId(headerAccessor);
        if (senderAccountId == null) {
            throw new MessagingException("Phiên WebSocket chưa xác thực");
        }

        // Gọi chung service: tự động INSERT + broadcast MESSAGE_CREATED + chạy @Async metadata
        messageService.sendMessage(conversationId, senderAccountId, req);
    }

    @MessageExceptionHandler
    public void handleWsException(Exception ex, SimpMessageHeaderAccessor headerAccessor) {
        Long accountId = resolveAccountId(headerAccessor);
        String errorMsg = (ex instanceof ErrorHandler eh) ? eh.getMessage() : "Gửi tin nhắn thất bại";
        log.warn("[WS] Error for accountId={}: {}", accountId, ex.getMessage());

        if (accountId != null) {
            messagingTemplate.convertAndSend(
                    "/topic/user/" + accountId,
                    new ChatRealtimePublisher.WsEventPayload<>("MESSAGE_ERROR", Map.of("message", errorMsg))
            );
        }
    }

    private Long resolveAccountId(SimpMessageHeaderAccessor accessor) {
        if (accessor.getSessionAttributes() != null) {
            Object id = accessor.getSessionAttributes().get("chatAccountId");
            if (id instanceof Number n) return n.longValue();
        }
        Principal principal = accessor.getUser();
        if (principal instanceof UsernamePasswordAuthenticationToken auth
                && auth.getPrincipal() instanceof Account acc) {
            return acc.getId();
        }
        return null;
    }
}