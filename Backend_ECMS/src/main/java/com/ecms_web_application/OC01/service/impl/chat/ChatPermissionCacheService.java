package com.ecms_web_application.OC01.service.impl.chat;

import com.ecms_web_application.OC01.dto.response.chat.ChatAccessResponse;
import com.ecms_web_application.OC01.entity.chat.ChatConversation;
import com.ecms_web_application.OC01.entity.chat.ChatParticipant;
import com.ecms_web_application.OC01.entity.enums.ChatStatus;
import com.ecms_web_application.OC01.entity.enums.ConversationType;
import com.ecms_web_application.OC01.entity.enums.MessagePermission;
import com.ecms_web_application.OC01.entity.enums.ParticipantRole;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import com.ecms_web_application.OC01.repository.chat.ChatParticipantRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.Cursor;
import org.springframework.data.redis.core.ScanOptions;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
public class ChatPermissionCacheService {

    private static final String KEY_PREFIX = "chat:access:";
    private static final Duration CACHE_TTL = Duration.ofMinutes(30);

    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;
    private final ChatParticipantRepository participantRepo;

    private String buildKey(Long conversationId, Long accountId) {
        return KEY_PREFIX + conversationId + ":" + accountId;
    }

    /**
     * Lấy quyền của user trong hội thoại (Ưu tiên Redis -> Cache miss mới query DB 1 lần).
     */
    @Transactional(readOnly = true)
    public ChatAccessResponse getAccess(Long conversationId, Long accountId) {
        String key = buildKey(conversationId, accountId);

        // 1. Đọc từ Redis (< 1ms)
        try {
            String cached = redisTemplate.opsForValue().get(key);
            if (cached != null) {
                ChatAccessResponse access = objectMapper.readValue(cached, ChatAccessResponse.class);
                return evaluateDynamicFlags(access);
            }
        } catch (Exception e) {
            log.warn("[ChatCache] Lỗi đọc Redis key={}: {}", key, e.getMessage());
        }

        // 2. Cache miss -> Query DB 1 lần duy nhất
        ChatParticipant p = participantRepo
                .findWithConversationByConversationIdAndAccountId(conversationId, accountId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.FORBIDDEN, "Bạn không thuộc hội thoại này"));

        ChatAccessResponse built = buildFromEntity(p);

        // 3. Lưu lại vào Redis
        try {
            redisTemplate.opsForValue().set(key, objectMapper.writeValueAsString(built), CACHE_TTL);
        } catch (Exception e) {
            log.warn("[ChatCache] Lỗi ghi Redis key={}: {}", key, e.getMessage());
        }

        return built;
    }

    /**
     * Kiểm tra tức thì trước khi gửi tin nhắn (0 query DB nếu đã có trong Redis).
     */
    public ChatAccessResponse assertCanSendMessage(Long conversationId, Long accountId) {
        ChatAccessResponse access = getAccess(conversationId, accountId);
        if (!access.isCanSendMessage()) {
            throw new ErrorHandler(
                    HttpStatus.FORBIDDEN,
                    access.getCannotSendReason() != null
                            ? access.getCannotSendReason()
                            : "Bạn không có quyền gửi tin nhắn trong hội thoại này"
            );
        }
        return access;
    }

    /**
     * Kiểm tra tức thì quyền đọc hội thoại / subscribe WebSocket.
     */
    public ChatAccessResponse assertCanRead(Long conversationId, Long accountId) {
        ChatAccessResponse access = getAccess(conversationId, accountId);
        if (!access.isCanRead()) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, "Bạn không còn quyền truy cập hội thoại này");
        }
        return access;
    }

    /**
     * Xóa cache của 1 user khi đổi role / mute / unmute / ban / kick / leave.
     */
    public void evict(Long conversationId, Long accountId) {
        if (conversationId == null || accountId == null) return;
        try {
            redisTemplate.delete(buildKey(conversationId, accountId));
        } catch (Exception e) {
            log.warn("[ChatCache] Lỗi xóa cache convId={}, accId={}: {}", conversationId, accountId, e.getMessage());
        }
    }

    /**
     * Xóa cache toàn bộ thành viên trong hội thoại khi đổi cài đặt chung (messagePermission).
     */
    public void evictAllInConversation(Long conversationId) {
        if (conversationId == null) return;
        String pattern = KEY_PREFIX + conversationId + ":*";
        try {
            Set<String> keys = new HashSet<>();
            ScanOptions options = ScanOptions.scanOptions().match(pattern).count(100).build();
            try (Cursor<String> cursor = redisTemplate.scan(options)) {
                while (cursor.hasNext()) {
                    keys.add(cursor.next());
                }
            }
            if (!keys.isEmpty()) {
                redisTemplate.delete(keys);
            }
        } catch (Exception e) {
            log.warn("[ChatCache] Lỗi xóa cache hội thoại convId={}: {}", conversationId, e.getMessage());
        }
    }

    private ChatAccessResponse buildFromEntity(ChatParticipant p) {
        ChatConversation c = p.getConversation();
        ChatAccessResponse dto = ChatAccessResponse.builder()
                .conversationId(c.getId())
                .accountId(p.getAccount().getId())
                .conversationType(c.getConversationType())
                .messagePermission(c.getMessagePermission())
                .roleInConversation(p.getRoleInConversation())
                .chatStatus(p.getChatStatus())
                .mutedUntil(p.getMutedUntil()) // Bỏ dòng này nếu entity ChatParticipant chưa có field mutedUntil
                .systemAdmin(Boolean.TRUE.equals(p.getIsAdmin()))
                .build();
        return evaluateDynamicFlags(dto);
    }

    private ChatAccessResponse evaluateDynamicFlags(ChatAccessResponse dto) {
        ChatStatus status = dto.getChatStatus();
        ParticipantRole role = dto.getRoleInConversation();
        MessagePermission perm = dto.getMessagePermission();

        // Tự động mở khóa trong RAM nếu thời hạn mute đã trôi qua
        if (status == ChatStatus.MUTED
                && dto.getMutedUntil() != null
                && dto.getMutedUntil().isBefore(LocalDateTime.now())) {
            status = ChatStatus.ACTIVE;
            dto.setChatStatus(ChatStatus.ACTIVE);
        }

        boolean canRead = (status == ChatStatus.ACTIVE || status == ChatStatus.MUTED);
        boolean isGroupManager = (role == ParticipantRole.OWNER || role == ParticipantRole.ADMIN);
        boolean canManage = dto.getConversationType() == ConversationType.GROUP && isGroupManager;

        boolean canSend = false;
        String reason = null;

        if (status == ChatStatus.BANNED) {
            reason = "Bạn đã bị chặn khỏi cuộc trò chuyện này";
        } else if (status == ChatStatus.LEFT) {
            reason = "Bạn đã rời khỏi cuộc trò chuyện này";
        } else if (status == ChatStatus.MUTED) {
            reason = "Bạn đang bị tắt quyền gửi tin nhắn";
        } else if (perm == MessagePermission.ADMIN_ONLY && !isGroupManager) {
            reason = "Chỉ trưởng nhóm hoặc quản trị viên mới được gửi tin nhắn";
        } else {
            canSend = true;
        }

        dto.setCanRead(canRead);
        dto.setCanSendMessage(canSend);
        dto.setCanManageConversation(canManage);
        dto.setCannotSendReason(reason);
        return dto;
    }
}