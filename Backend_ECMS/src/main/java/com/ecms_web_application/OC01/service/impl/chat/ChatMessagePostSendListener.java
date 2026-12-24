package com.ecms_web_application.OC01.service.impl.chat;

import com.ecms_web_application.OC01.entity.chat.ChatParticipant;
import com.ecms_web_application.OC01.entity.enums.ChatStatus;
import com.ecms_web_application.OC01.repository.chat.ChatConversationRepository;
import com.ecms_web_application.OC01.repository.chat.ChatParticipantRepository;
import com.ecms_web_application.OC01.service.chat.ChatRealtimePublisher;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class ChatMessagePostSendListener {

    private final ChatConversationRepository conversationRepo;
    private final ChatParticipantRepository participantRepo;
    private final ChatRealtimePublisher realtimePublisher;

    @Async("chatTaskExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onMessageSent(ChatMessageSentEvent event) {
        try {
            // 1. Cập nhật tin nhắn cuối của hội thoại
            conversationRepo.updateLastMessage(
                    event.conversationId(), event.messageId(), event.sentAt());

            // 2. Tăng unreadCount + cập nhật preview cho thành viên khác
            participantRepo.incrementUnreadForOthers(
                    event.conversationId(), event.senderAccountId(), event.preview(), ChatStatus.ACTIVE);

            // 3. Cập nhật preview & đánh dấu đã đọc tới tin vừa gửi cho chính người gửi
            participantRepo.updatePreviewForAccount(
                    event.conversationId(), event.senderAccountId(), event.preview());
            participantRepo.markRead(
                    event.conversationId(), event.senderAccountId(), event.messageId());

            // 4. Đồng bộ badge unread qua /topic/user/{accountId} cho danh sách hội thoại bên trái
            List<ChatParticipant> activeMembers = participantRepo
                    .findByConversationIdAndChatStatus(event.conversationId(), ChatStatus.ACTIVE);
            for (ChatParticipant p : activeMembers) {
                Long accId = p.getAccount().getId();
                if (!accId.equals(event.senderAccountId()) && !Boolean.TRUE.equals(p.getIsMutedByUser())) {
                    realtimePublisher.publishUnreadChanged(
                            accId, event.conversationId(), p.getUnreadCount(), event.preview());
                }
            }
        } catch (Exception e) {
            log.error("[ChatAsync] Lỗi cập nhật metadata sau khi gửi tin msgId={}: {}",
                    event.messageId(), e.getMessage(), e);
        }
    }
}