package com.ecms_web_application.OC01.entity.chat;

import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.enums.ConversationType;
import com.ecms_web_application.OC01.entity.enums.MessagePermission;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.Type;

import java.time.LocalDateTime;

@Setter
@Getter
@Entity
@Table(name = "chat_conversation",
        uniqueConstraints = {
                @UniqueConstraint(name = "chat_conversation_private_chat_key_key", columnNames = "private_chat_key")
        })
public class ChatConversation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Type(ChatPgEnumTypes.ConversationTypePg.class)
    @Column(name = "conversation_type", nullable = false, columnDefinition = "conversation_type_enum")
    private ConversationType conversationType = ConversationType.PRIVATE;

    @Column(name = "name", length = 255)
    private String name;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "course_id")
    private Course course;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "created_by", nullable = false)
    private Account createdBy;

    @Column(name = "last_message_id")
    private Long lastMessageId;

    @Column(name = "last_message_at")
    private LocalDateTime lastMessageAt;

    @Type(ChatPgEnumTypes.MessagePermissionPg.class)
    @Column(name = "message_permission", nullable = false, columnDefinition = "message_permission_enum")
    private MessagePermission messagePermission = MessagePermission.EVERYONE;

    @Column(name = "private_chat_key", length = 50)
    private String privateChatKey;

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        if (createdAt == null) createdAt = now;
        if (updatedAt == null) updatedAt = now;
        if (conversationType == null) conversationType = ConversationType.PRIVATE;
        if (messagePermission == null) messagePermission = MessagePermission.EVERYONE;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}