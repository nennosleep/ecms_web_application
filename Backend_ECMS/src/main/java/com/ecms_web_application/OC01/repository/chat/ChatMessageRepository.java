package com.ecms_web_application.OC01.repository.chat;

import com.ecms_web_application.OC01.entity.chat.ChatMessage;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {

    /** Cursor trang đầu: lấy N+1 tin mới nhất kèm sender + profile trong 1 query, KHÔNG chạy COUNT(*) */
    @Query("""
        SELECT m FROM ChatMessage m
        JOIN FETCH m.sender s
        LEFT JOIN FETCH s.userProfile
        WHERE m.conversation.id = :conversationId
        ORDER BY m.id DESC
        """)
    List<ChatMessage> findLatestWithSender(
            @Param("conversationId") Long conversationId,
            Pageable pageable);

    /** Cursor trang tiếp: lấy N+1 tin cũ hơn beforeId kèm sender + profile, KHÔNG chạy COUNT(*) */
    @Query("""
        SELECT m FROM ChatMessage m
        JOIN FETCH m.sender s
        LEFT JOIN FETCH s.userProfile
        WHERE m.conversation.id = :conversationId
          AND m.id < :beforeId
        ORDER BY m.id DESC
        """)
    List<ChatMessage> findBeforeWithSender(
            @Param("conversationId") Long conversationId,
            @Param("beforeId") Long beforeId,
            Pageable pageable);

    Optional<ChatMessage> findByIdAndIsDeletedFalse(Long id);

    List<ChatMessage> findByIdIn(Collection<Long> ids);

    @Query(value = """
        SELECT m FROM ChatMessage m
        JOIN FETCH m.sender s
        LEFT JOIN FETCH s.userProfile
        WHERE m.conversation.id = :conversationId
          AND m.isDeleted = false
          AND LOWER(COALESCE(m.content, '')) LIKE LOWER(CONCAT('%', :keyword, '%'))
        ORDER BY m.id DESC
        """,
            countQuery = """
        SELECT COUNT(m) FROM ChatMessage m
        WHERE m.conversation.id = :conversationId
          AND m.isDeleted = false
          AND LOWER(COALESCE(m.content, '')) LIKE LOWER(CONCAT('%', :keyword, '%'))
        """)
    Page<ChatMessage> searchInConversation(
            @Param("conversationId") Long conversationId,
            @Param("keyword") String keyword,
            Pageable pageable
    );

    @Modifying
    @Query("""
        UPDATE ChatMessage m
        SET m.isDeleted = true,
            m.deletedAt = :now
        WHERE m.id = :id
        """)
    int softDelete(@Param("id") Long id, @Param("now") LocalDateTime now);

    long countByConversationIdAndIsDeletedFalse(Long conversationId);
}