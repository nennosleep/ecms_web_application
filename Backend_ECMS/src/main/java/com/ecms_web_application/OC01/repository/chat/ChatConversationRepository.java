package com.ecms_web_application.OC01.repository.chat;

import com.ecms_web_application.OC01.entity.chat.ChatConversation;
import com.ecms_web_application.OC01.entity.enums.ConversationType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface ChatConversationRepository extends JpaRepository<ChatConversation, Long> {

    Optional<ChatConversation> findByPrivateChatKey(String privateChatKey);

    List<ChatConversation> findByCourseIdAndConversationType(
            Long courseId, ConversationType conversationType);

    Optional<ChatConversation> findFirstByCourseIdAndConversationType(
            Long courseId, ConversationType conversationType);

    boolean existsByCourseIdAndConversationType(
            Long courseId, ConversationType conversationType);

    /** Cập nhật con trỏ tin nhắn cuối — gọi sau khi insert chat_message */
    @Modifying
    @Query("""
        UPDATE ChatConversation c
        SET c.lastMessageId = :messageId,
            c.lastMessageAt = :sentAt,
            c.updatedAt = :sentAt
        WHERE c.id = :conversationId
        """)
    int updateLastMessage(
            @Param("conversationId") Long conversationId,
            @Param("messageId") Long messageId,
            @Param("sentAt") LocalDateTime sentAt
    );
}