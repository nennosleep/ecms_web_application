package com.ecms_web_application.OC01.repository.chat;

import com.ecms_web_application.OC01.entity.chat.ChatMessageAttachment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;

@Repository
public interface ChatMessageAttachmentRepository extends JpaRepository<ChatMessageAttachment, Long> {

    List<ChatMessageAttachment> findByMessageId(Long messageId);

    /** Batch load — tránh N+1 khi map danh sách tin nhắn */
    List<ChatMessageAttachment> findByMessageIdIn(Collection<Long> messageIds);

    void deleteByMessageId(Long messageId);
}