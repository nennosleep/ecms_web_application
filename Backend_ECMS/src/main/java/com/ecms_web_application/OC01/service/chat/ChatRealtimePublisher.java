package com.ecms_web_application.OC01.service.chat;

import com.ecms_web_application.OC01.dto.response.chat.ChatConversationDetailResponse;
import com.ecms_web_application.OC01.dto.response.chat.ChatMessageResponse;
import com.ecms_web_application.OC01.dto.response.chat.ChatParticipantResponse;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.Map;

@Slf4j
@Component
@RequiredArgsConstructor
public class ChatRealtimePublisher {

    private final SimpMessagingTemplate messagingTemplate;

    private static String convTopic(Long conversationId) {
        return "/topic/conversation/" + conversationId;
    }

    private static String userTopic(Long accountId) {
        return "/topic/user/" + accountId;
    }

    @Data
    @AllArgsConstructor
    public static class WsEventPayload<T> {
        private String type;
        private T data;
    }

    // =====================================================================
    // 1. MESSAGE EVENTS -> /topic/conversation/{convId}
    // =====================================================================

    public void publishMessageCreated(Long conversationId, ChatMessageResponse message) {
        sendAfterCommit(convTopic(conversationId),
                new WsEventPayload<>("MESSAGE_CREATED", message));
    }

    public void publishMessageUpdated(Long conversationId, ChatMessageResponse message) {
        sendAfterCommit(convTopic(conversationId),
                new WsEventPayload<>("MESSAGE_UPDATED", message));
    }

    public void publishMessageDeleted(Long conversationId, Long messageId) {
        sendAfterCommit(convTopic(conversationId),
                new WsEventPayload<>("MESSAGE_DELETED", Map.of("id", messageId)));
    }

    // =====================================================================
    // 2. PARTICIPANT & SETTINGS EVENTS -> /topic/conversation/{convId}
    // =====================================================================

    public void publishParticipantAdded(Long conversationId, ChatParticipantResponse participant) {
        sendAfterCommit(convTopic(conversationId),
                new WsEventPayload<>("PARTICIPANT_ADDED", participant));
    }

    public void publishParticipantUpdated(Long conversationId, ChatParticipantResponse participant) {
        sendAfterCommit(convTopic(conversationId),
                new WsEventPayload<>("PARTICIPANT_UPDATED", participant));
    }

    public void publishRoleChanged(Long conversationId, ChatParticipantResponse participant) {
        sendAfterCommit(convTopic(conversationId),
                new WsEventPayload<>("ROLE_CHANGED", participant));
    }

    public void publishOwnerTransferred(Long conversationId, ChatParticipantResponse newOwnerParticipant) {
        sendAfterCommit(convTopic(conversationId),
                new WsEventPayload<>("OWNER_TRANSFERRED", newOwnerParticipant));
    }

    public void publishParticipantRemoved(Long conversationId, Long removedAccountId) {
        sendAfterCommit(convTopic(conversationId),
                new WsEventPayload<>("PARTICIPANT_REMOVED", Map.of("accountId", removedAccountId)));
    }

    public void publishSettingsUpdated(Long conversationId, ChatConversationDetailResponse detail) {
        sendAfterCommit(convTopic(conversationId),
                new WsEventPayload<>("SETTINGS_UPDATED", detail));
    }

    // =====================================================================
    // 3. USER-LEVEL UNREAD / INBOX SYNC -> /topic/user/{accountId}
    // =====================================================================

    public void publishUnreadChanged(Long targetAccountId,
                                     Long conversationId,
                                     int unreadCount,
                                     String preview) {
        Map<String, Object> payload = new java.util.HashMap<>();
        payload.put("conversationId", conversationId);
        payload.put("unreadCount", unreadCount);
        payload.put("preview", preview);

        sendAfterCommit(userTopic(targetAccountId),
                new WsEventPayload<>("UNREAD_CHANGED", payload));
    }

    // =====================================================================
    // INTERNAL: Đảm bảo chỉ bắn WS sau khi DB transaction đã commit
    // =====================================================================

    private void sendAfterCommit(String destination, Object payload) {
        Runnable task = () -> {
            try {
                messagingTemplate.convertAndSend(destination, payload);
            } catch (Exception e) {
                log.warn("[WS] Failed to publish to {}: {}", destination, e.getMessage());
            }
        };

        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    task.run();
                }
            });
        } else {
            task.run();
        }
    }
}