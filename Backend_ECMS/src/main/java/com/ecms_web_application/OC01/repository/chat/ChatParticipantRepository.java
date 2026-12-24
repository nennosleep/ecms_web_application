package com.ecms_web_application.OC01.repository.chat;

import com.ecms_web_application.OC01.entity.chat.ChatParticipant;
import com.ecms_web_application.OC01.entity.enums.ChatStatus;
import com.ecms_web_application.OC01.entity.enums.ParticipantRole;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface ChatParticipantRepository extends JpaRepository<ChatParticipant, Long> {

    Optional<ChatParticipant> findByConversationIdAndAccountId(Long conversationId, Long accountId);

    boolean existsByConversationIdAndAccountId(Long conversationId, Long accountId);

    @Query("""
        SELECT p FROM ChatParticipant p
        JOIN FETCH p.account a
        WHERE p.conversation.id = :conversationId
        """)
    List<ChatParticipant> findByConversationId(@Param("conversationId") Long conversationId);

    @Query("""
        SELECT p FROM ChatParticipant p
        JOIN FETCH p.account a
        WHERE p.conversation.id IN :conversationIds
        """)
    List<ChatParticipant> findByConversationIdIn(@Param("conversationIds") Collection<Long> conversationIds);

    /** Đếm số thành viên chưa rời nhóm theo từng conversation (tránh load toàn bộ entity) */
    @Query("""
        SELECT p.conversation.id, COUNT(p)
        FROM ChatParticipant p
        WHERE p.conversation.id IN :conversationIds
          AND p.chatStatus <> :leftStatus
        GROUP BY p.conversation.id
        """)
    List<Object[]> countActiveMembersByConversationIds(
            @Param("conversationIds") Collection<Long> conversationIds,
            @Param("leftStatus") ChatStatus leftStatus
    );

    /** Lấy cặp (conversationId, peerAccountId) chỉ cho các hội thoại PRIVATE */
    @Query("""
        SELECT p.conversation.id, p.account.id
        FROM ChatParticipant p
        WHERE p.conversation.id IN :privateConversationIds
          AND p.account.id <> :currentAccountId
        """)
    List<Object[]> findPrivatePeerAccountIds(
            @Param("privateConversationIds") Collection<Long> privateConversationIds,
            @Param("currentAccountId") Long currentAccountId
    );

    List<ChatParticipant> findByConversationIdAndChatStatus(Long conversationId, ChatStatus chatStatus);

    long countByConversationIdAndChatStatusNot(Long conversationId, ChatStatus status);

    Optional<ChatParticipant> findFirstByConversationIdAndRoleInConversation(
            Long conversationId, ParticipantRole role);

    @Query(value = """
        SELECT p FROM ChatParticipant p
        JOIN FETCH p.conversation c
        LEFT JOIN FETCH c.course
        WHERE p.account.id = :accountId
          AND p.chatStatus <> :leftStatus
          AND p.isArchived = :archived
        ORDER BY
            p.isPinned DESC,
            CASE WHEN c.lastMessageAt IS NULL THEN 1 ELSE 0 END,
            c.lastMessageAt DESC,
            c.id DESC
        """,
            countQuery = """
        SELECT COUNT(p) FROM ChatParticipant p
        WHERE p.account.id = :accountId
          AND p.chatStatus <> :leftStatus
          AND p.isArchived = :archived
        """)
    Page<ChatParticipant> findMyConversations(
            @Param("accountId") Long accountId,
            @Param("leftStatus") ChatStatus leftStatus,
            @Param("archived") boolean archived,
            Pageable pageable
    );

    @Modifying
    @Query("""
        UPDATE ChatParticipant p
        SET p.unreadCount = p.unreadCount + 1,
            p.lastMessagePreview = :preview
        WHERE p.conversation.id = :conversationId
          AND p.account.id <> :senderAccountId
          AND p.chatStatus = com.ecms_web_application.OC01.entity.enums.ChatStatus.ACTIVE
        """)
    int incrementUnreadForOthers(
            @Param("conversationId") Long conversationId,
            @Param("senderAccountId") Long senderAccountId,
            @Param("preview") String preview,
            ChatStatus active);

    @Modifying
    @Query("""
        UPDATE ChatParticipant p
        SET p.lastMessagePreview = :preview
        WHERE p.conversation.id = :conversationId
          AND p.account.id = :accountId
        """)
    int updatePreviewForAccount(
            @Param("conversationId") Long conversationId,
            @Param("accountId") Long accountId,
            @Param("preview") String preview
    );

    @Modifying
    @Query("""
        UPDATE ChatParticipant p
        SET p.lastReadMessageId = :lastReadId,
            p.unreadCount = 0
        WHERE p.conversation.id = :conversationId
          AND p.account.id = :accountId
        """)
    int markRead(
            @Param("conversationId") Long conversationId,
            @Param("accountId") Long accountId,
            @Param("lastReadId") Long lastReadId
    );

    @Query("SELECT p.account.id FROM ChatParticipant p WHERE p.conversation.id = :conversationId")
    List<Long> findAccountIdsByConversationId(@Param("conversationId") Long conversationId);

    @Query("""
        SELECT CASE WHEN COUNT(p) > 0 THEN TRUE ELSE FALSE END
        FROM ChatParticipant p
        WHERE p.conversation.id = :conversationId
          AND p.account.id = :accountId
          AND p.chatStatus IN (
                com.ecms_web_application.OC01.entity.enums.ChatStatus.ACTIVE,
                com.ecms_web_application.OC01.entity.enums.ChatStatus.MUTED
          )
        """)
    boolean existsActiveParticipant(@Param("conversationId") Long conversationId,
                                    @Param("accountId") Long accountId);
    @Query("""
    SELECT p FROM ChatParticipant p
    JOIN FETCH p.conversation c
    WHERE p.conversation.id = :conversationId
      AND p.account.id = :accountId
    """)
    Optional<ChatParticipant> findWithConversationByConversationIdAndAccountId(
            @Param("conversationId") Long conversationId,
            @Param("accountId") Long accountId
    );
}