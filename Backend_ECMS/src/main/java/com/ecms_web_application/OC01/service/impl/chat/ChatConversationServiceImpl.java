package com.ecms_web_application.OC01.service.impl.chat;

import com.ecms_web_application.OC01.dto.request.chat.CreateGroupChatRequest;
import com.ecms_web_application.OC01.dto.request.chat.MarkReadRequest;
import com.ecms_web_application.OC01.dto.request.chat.UpdateConversationSettingsRequest;
import com.ecms_web_application.OC01.dto.response.chat.*;
import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.entity.chat.ChatConversation;
import com.ecms_web_application.OC01.entity.chat.ChatParticipant;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.enums.*;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import com.ecms_web_application.OC01.generic.mapper.ChatMapper;
import com.ecms_web_application.OC01.repository.AccountRepository;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.EnrollmentRepository;
import com.ecms_web_application.OC01.repository.chat.ChatConversationRepository;
import com.ecms_web_application.OC01.repository.chat.ChatMessageRepository;
import com.ecms_web_application.OC01.repository.chat.ChatParticipantRepository;
import com.ecms_web_application.OC01.service.chat.ChatConversationService;
import com.ecms_web_application.OC01.service.chat.ChatPermissions;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class ChatConversationServiceImpl implements ChatConversationService {

    private final ChatConversationRepository conversationRepo;
    private final ChatParticipantRepository participantRepo;
    private final ChatMessageRepository messageRepo;
    private final CourseRepository courseRepo;
    private final EnrollmentRepository enrollmentRepo;
    private final AccountRepository accountRepo;
    private final ChatMapper mapper;
    private final ChatPermissionCacheService permissionCacheService;

    private static final List<EnrollmentStatus> COURSE_CHAT_STATUSES = List.of(
            EnrollmentStatus.PENDING,
            EnrollmentStatus.ACTIVE,
            EnrollmentStatus.RESERVED
    );

    // =====================================================================
    // 1. PRIVATE
    // =====================================================================
    @Override
    @Transactional
    public ChatConversationDetailResponse getOrCreatePrivateConversation(
            Long currentAccountId, Long targetAccountId) {
        if (targetAccountId == null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Thiếu targetAccountId");
        }
        if (Objects.equals(currentAccountId, targetAccountId)) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Không thể chat với chính mình");
        }
        if (!accountRepo.existsById(targetAccountId)) {
            throw new ErrorHandler(HttpStatus.NOT_FOUND, "Tài khoản không tồn tại");
        }

        long minId = Math.min(currentAccountId, targetAccountId);
        long maxId = Math.max(currentAccountId, targetAccountId);
        String key = minId + "_" + maxId;

        ChatConversation conv = conversationRepo.findByPrivateChatKey(key).orElseGet(() -> {
            ChatConversation c = new ChatConversation();
            c.setConversationType(ConversationType.PRIVATE);
            c.setPrivateChatKey(key);
            c.setCreatedBy(accountRepo.getReferenceById(currentAccountId));
            c.setMessagePermission(MessagePermission.EVERYONE);
            ChatConversation saved = conversationRepo.save(c);

            addParticipantsBatch(saved.getId(), List.of(currentAccountId, targetAccountId), ParticipantRole.MEMBER);
            return saved;
        });

        participantRepo.findByConversationIdAndAccountId(conv.getId(), currentAccountId)
                .ifPresent(this::reactivateIfLeft);

        return getConversationDetail(conv.getId(), currentAccountId);
    }

    // =====================================================================
    // 2. GROUP THƯỜNG
    // =====================================================================
    @Override
    @Transactional
    public ChatConversationDetailResponse createGroupConversation(
            Long creatorAccountId, CreateGroupChatRequest req) {
        if (req.getName() == null || req.getName().isBlank()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Tên nhóm là bắt buộc");
        }

        ChatConversation conv = new ChatConversation();
        conv.setConversationType(ConversationType.GROUP);
        conv.setName(req.getName().trim());
        conv.setCreatedBy(accountRepo.getReferenceById(creatorAccountId));
        conv.setMessagePermission(MessagePermission.EVERYONE);
        conv = conversationRepo.save(conv);

        createParticipantIfAbsent(conv.getId(), creatorAccountId, ParticipantRole.OWNER);

        if (req.getMemberAccountIds() != null && !req.getMemberAccountIds().isEmpty()) {
            List<Long> memberIds = req.getMemberAccountIds().stream()
                    .filter(id -> id != null && !id.equals(creatorAccountId))
                    .distinct()
                    .toList();
            addParticipantsBatch(conv.getId(), memberIds, ParticipantRole.MEMBER);
        }

        log.info("[Chat] Tạo GROUP id={}, name='{}', by={}", conv.getId(), conv.getName(), creatorAccountId);
        return getConversationDetail(conv.getId(), creatorAccountId);
    }

    // =====================================================================
    // 3. GROUP CỦA COURSE (tự động add thành viên)
    // =====================================================================
    @Override
    @Transactional
    public ChatConversationDetailResponse getOrCreateCourseConversation(Long courseId, Long actorAccountId) {
        Course course = courseRepo.findById(courseId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));

        ChatConversation conv = conversationRepo
                .findFirstByCourseIdAndConversationType(courseId, ConversationType.GROUP)
                .orElseGet(() -> {
                    ChatConversation c = new ChatConversation();
                    c.setConversationType(ConversationType.GROUP);
                    c.setCourse(course);
                    c.setName(buildCourseGroupName(course));
                    Long creatorId = actorAccountId != null
                            ? actorAccountId
                            : (course.getCreatedBy() != null ? course.getCreatedBy().getId() : null);
                    if (creatorId == null) {
                        throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Không xác định được người tạo nhóm");
                    }
                    c.setCreatedBy(accountRepo.getReferenceById(creatorId));
                    c.setMessagePermission(MessagePermission.EVERYONE);
                    ChatConversation saved = conversationRepo.save(c);
                    log.info("[Chat] Tạo nhóm chat cho courseId={}, convId={}", courseId, saved.getId());
                    return saved;
                });

        syncCourseMembers(conv, course);
        return getConversationDetail(conv.getId(),
                actorAccountId != null ? actorAccountId : conv.getCreatedBy().getId());
    }

    @Override
    @Transactional
    public void addAccountToCourseChat(Long courseId, Long accountId) {
        if (accountId == null) return;
        conversationRepo.findFirstByCourseIdAndConversationType(courseId, ConversationType.GROUP)
                .ifPresent(conv -> {
                    createParticipantIfAbsent(conv.getId(), accountId, ParticipantRole.MEMBER);
                    log.info("[Chat] addAccountToCourseChat courseId={}, accountId={}, convId={}",
                            courseId, accountId, conv.getId());
                });
    }

    @Transactional
    protected void syncCourseMembers(ChatConversation conv, Course course) {
        Long convId = conv.getId();

        if (course.getTeacher() != null && course.getTeacher().getId() != null) {
            createParticipantIfAbsent(convId, course.getTeacher().getId(), ParticipantRole.OWNER);
        }

        if (course.getCreatedBy() != null && course.getCreatedBy().getId() != null) {
            Long creatorId = course.getCreatedBy().getId();
            if (course.getTeacher() == null
                    || !Objects.equals(creatorId, course.getTeacher().getId())) {
                createParticipantIfAbsent(convId, creatorId, ParticipantRole.ADMIN);
            }
        }

        List<Long> accountIds = enrollmentRepo.findAccountIdsByCourseIdAndStatuses(
                course.getId(), COURSE_CHAT_STATUSES);
        addParticipantsBatch(convId, accountIds, ParticipantRole.MEMBER);
    }

    // =====================================================================
    // 4. LIST / DETAIL
    // =====================================================================
    @Override
    @Transactional(readOnly = true)
    public Page<ChatConversationResponse> getMyConversations(
            Long accountId, boolean archived, Pageable pageable) {

        Page<ChatParticipant> page = participantRepo.findMyConversations(
                accountId, ChatStatus.LEFT, archived, pageable);

        if (page.isEmpty()) {
            return Page.empty(pageable);
        }

        List<ChatParticipant> myParts = page.getContent();
        List<Long> convIds = myParts.stream()
                .map(p -> p.getConversation().getId())
                .distinct()
                .toList();

        // 1. Đếm số thành viên active theo từng conversation trực tiếp bằng GROUP BY
        Map<Long, Integer> memberCountByConv = new HashMap<>();
        for (Object[] row : participantRepo.countActiveMembersByConversationIds(convIds, ChatStatus.LEFT)) {
            memberCountByConv.put((Long) row[0], ((Number) row[1]).intValue());
        }

        // 2. Chỉ tìm peerAccountId cho các hội thoại PRIVATE
        List<Long> privateConvIds = myParts.stream()
                .map(ChatParticipant::getConversation)
                .filter(c -> c.getConversationType() == ConversationType.PRIVATE)
                .map(ChatConversation::getId)
                .distinct()
                .toList();

        Map<Long, Long> peerIdByConv = new HashMap<>();
        if (!privateConvIds.isEmpty()) {
            for (Object[] row : participantRepo.findPrivatePeerAccountIds(privateConvIds, accountId)) {
                peerIdByConv.putIfAbsent((Long) row[0], (Long) row[1]);
            }
        }

        // 3. Batch load toàn bộ Account peer kèm profile trong 1 query
        Set<Long> peerIds = new HashSet<>(peerIdByConv.values());
        Map<Long, Account> peerAccounts = peerIds.isEmpty()
                ? Collections.emptyMap()
                : accountRepo.findAllWithProfileByIds(peerIds).stream()
                .collect(Collectors.toMap(Account::getId, Function.identity()));

        return page.map(my -> {
            ChatConversation c = my.getConversation();
            int count = memberCountByConv.getOrDefault(c.getId(), 0);

            ChatAccountSummary peer = null;
            if (c.getConversationType() == ConversationType.PRIVATE) {
                Long peerId = peerIdByConv.get(c.getId());
                if (peerId != null && peerAccounts.containsKey(peerId)) {
                    peer = mapper.toAccountSummary(peerAccounts.get(peerId));
                }
            }
            return mapper.toConversationResponse(c, my, peer, count);
        });
    }

    @Override
    @Transactional(readOnly = true)
    public ChatConversationDetailResponse getConversationDetail(
            Long conversationId, Long currentAccountId) {
        ChatConversation conv = conversationRepo.findById(conversationId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Hội thoại không tồn tại"));

        ChatParticipant my = participantRepo
                .findByConversationIdAndAccountId(conversationId, currentAccountId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.FORBIDDEN, "Bạn không thuộc hội thoại này"));

        if (!ChatPermissions.canRead(my)) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, "Bạn không còn quyền truy cập hội thoại này");
        }

        List<ChatParticipant> participants = participantRepo.findByConversationId(conversationId);
        Map<Long, Account> accMap = loadAccountsWithProfile(participants);

        // Gán Account đã fetch đủ profile vào participant TRƯỚC khi map để tránh N+1
        List<ChatParticipantResponse> partRes = participants.stream()
                .map(p -> {
                    Account hydrated = accMap.get(p.getAccount().getId());
                    if (hydrated != null) {
                        p.setAccount(hydrated);
                    }
                    return mapper.toParticipantResponse(p);
                })
                .toList();

        ChatAccountSummary peer = null;
        if (conv.getConversationType() == ConversationType.PRIVATE) {
            Long peerId = participants.stream()
                    .map(p -> p.getAccount().getId())
                    .filter(id -> !id.equals(currentAccountId))
                    .findFirst().orElse(null);
            if (peerId != null && accMap.containsKey(peerId)) {
                peer = mapper.toAccountSummary(accMap.get(peerId));
            }
        }

        return mapper.toConversationDetailResponse(conv, my, peer, partRes);
    }

    // =====================================================================
    // 5. SETTINGS / MARK READ / TOGGLE CÁ NHÂN
    // =====================================================================
    @Override
    @Transactional
    public ChatConversationDetailResponse updateSettings(
            Long conversationId, Long currentAccountId, UpdateConversationSettingsRequest req) {
        ChatConversation conv = conversationRepo.findById(conversationId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Hội thoại không tồn tại"));

        ChatParticipant my = participantRepo
                .findByConversationIdAndAccountId(conversationId, currentAccountId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.FORBIDDEN, "Bạn không thuộc hội thoại này"));

        if (!ChatPermissions.canManageConversation(conv, my)) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, "Bạn không có quyền đổi cài đặt nhóm");
        }

        boolean permissionChanged = false;
        if (req.getName() != null) {
            if (req.getName().isBlank()) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Tên nhóm không được để trống");
            }
            conv.setName(req.getName().trim());
        }
        if (req.getMessagePermission() != null && req.getMessagePermission() != conv.getMessagePermission()) {
            conv.setMessagePermission(req.getMessagePermission());
            permissionChanged = true;
        }

        conversationRepo.save(conv);

        // Xóa cache quyền toàn hội thoại nếu đổi chế độ gửi tin (EVERYONE <-> ADMIN_ONLY)
        if (permissionChanged) {
            permissionCacheService.evictAllInConversation(conversationId);
        }

        return getConversationDetail(conversationId, currentAccountId);
    }

    @Override
    @Transactional
    public void markRead(Long conversationId, Long currentAccountId, MarkReadRequest req) {
        // Dùng JOIN FETCH để lấy cả ChatConversation trong 1 query duy nhất
        ChatParticipant my = participantRepo
                .findWithConversationByConversationIdAndAccountId(conversationId, currentAccountId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.FORBIDDEN, "Bạn không thuộc hội thoại này"));

        ChatConversation conv = my.getConversation();
        Long lastMsgId = conv.getLastMessageId();
        Long targetId = req.getLastReadMessageId();
        if (lastMsgId != null && targetId != null && targetId > lastMsgId) {
            targetId = lastMsgId;
        }
        participantRepo.markRead(conversationId, currentAccountId, targetId);
    }

    @Override
    @Transactional
    public void togglePin(Long conversationId, Long currentAccountId, Boolean value) {
        toggleParticipantFlag(conversationId, currentAccountId,
                p -> p.setIsPinned(Boolean.TRUE.equals(value)));
    }

    @Override
    @Transactional
    public void toggleArchive(Long conversationId, Long currentAccountId, Boolean value) {
        toggleParticipantFlag(conversationId, currentAccountId,
                p -> p.setIsArchived(Boolean.TRUE.equals(value)));
    }

    @Override
    @Transactional
    public void toggleMuteNotification(Long conversationId, Long currentAccountId, Boolean value) {
        toggleParticipantFlag(conversationId, currentAccountId,
                p -> p.setIsMutedByUser(Boolean.TRUE.equals(value)));
    }

    // =====================================================================
    // HELPERS
    // =====================================================================
    private Map<Long, Account> loadAccountsWithProfile(List<ChatParticipant> participants) {
        Set<Long> accIds = participants.stream()
                .map(p -> p.getAccount().getId())
                .collect(Collectors.toSet());
        if (accIds.isEmpty()) {
            return Collections.emptyMap();
        }
        return accountRepo.findAllWithProfileByIds(accIds).stream()
                .collect(Collectors.toMap(Account::getId, Function.identity()));
    }

    private void toggleParticipantFlag(Long convId, Long accountId,
                                       java.util.function.Consumer<ChatParticipant> updater) {
        ChatParticipant p = participantRepo
                .findByConversationIdAndAccountId(convId, accountId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.FORBIDDEN, "Bạn không thuộc hội thoại này"));
        updater.accept(p);
        participantRepo.save(p);
    }

    private void createParticipantIfAbsent(Long convId, Long accountId, ParticipantRole role) {
        if (accountId == null) return;
        addParticipantsBatch(convId, List.of(accountId), role);
    }

    private void addParticipantsBatch(Long convId, Collection<Long> accountIds, ParticipantRole role) {
        if (accountIds == null || accountIds.isEmpty()) return;

        Set<Long> uniqueIds = accountIds.stream()
                .filter(Objects::nonNull)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        if (uniqueIds.isEmpty()) return;

        Set<Long> existingIds = new HashSet<>(participantRepo.findAccountIdsByConversationId(convId));
        List<Long> missingIds = uniqueIds.stream()
                .filter(id -> !existingIds.contains(id))
                .toList();
        if (missingIds.isEmpty()) return;

        List<Account> accounts = accountRepo.findAllWithProfileByIds(missingIds);
        ChatConversation convRef = conversationRepo.getReferenceById(convId);

        List<ChatParticipant> toSave = new ArrayList<>(accounts.size());
        for (Account acc : accounts) {
            ChatParticipant p = new ChatParticipant();
            p.setConversation(convRef);
            p.setAccount(acc);
            p.setRoleInConversation(role);
            p.setChatStatus(ChatStatus.ACTIVE);
            p.setIsAdmin(isSystemAdmin(acc));
            toSave.add(p);
        }
        if (!toSave.isEmpty()) {
            participantRepo.saveAll(toSave);
            for (Account acc : accounts) {
                permissionCacheService.evict(convId, acc.getId());
            }
        }
    }

    private void reactivateIfLeft(ChatParticipant p) {
        if (p.getChatStatus() == ChatStatus.LEFT) {
            p.setChatStatus(ChatStatus.ACTIVE);
            p.setLeftAt(null);
            participantRepo.save(p);
            permissionCacheService.evict(p.getConversation().getId(), p.getAccount().getId());
        }
    }

    private boolean isSystemAdmin(Account acc) {
        if (acc == null) return false;
        try {
            return acc.getRole() != null
                    && "ADMIN".equalsIgnoreCase(acc.getRole().getCode());
        } catch (Exception e) {
            return false;
        }
    }

    private String buildCourseGroupName(Course course) {
        String title = course.getTitle() != null ? course.getTitle() : ("Khóa #" + course.getId());
        String name = title + " - Thảo luận lớp";
        return name.length() > 255 ? name.substring(0, 255) : name;
    }

    // =====================================================================
    // LIST PARTICIPANTS
    // =====================================================================
    @Override
    @Transactional(readOnly = true)
    public List<ChatParticipantResponse> listParticipants(Long conversationId, Long currentAccountId) {
        // Kiểm tra quyền đọc tức thì từ Redis cache (0 query DB nếu đã cache)
        permissionCacheService.assertCanRead(conversationId, currentAccountId);

        List<ChatParticipant> participants = participantRepo.findByConversationId(conversationId);
        Map<Long, Account> accMap = loadAccountsWithProfile(participants);

        return participants.stream()
                .map(p -> {
                    Account hydrated = accMap.get(p.getAccount().getId());
                    if (hydrated != null) {
                        p.setAccount(hydrated);
                    }
                    return mapper.toParticipantResponse(p);
                })
                .toList();
    }

    // =====================================================================
    // SEARCH USERS FOR CHAT
    // =====================================================================
    @Override
    @Transactional(readOnly = true)
    public List<ChatUserSearchResponse> searchUsersForChat(
            Long currentAccountId, String keyword, int limit) {

        String kw = keyword == null ? "" : keyword.trim();
        if (kw.isEmpty()) return Collections.emptyList();

        int safeLimit = Math.max(1, Math.min(limit <= 0 ? 20 : limit, 50));
        Pageable pageable = PageRequest.of(0, safeLimit);

        List<Account> accounts = accountRepo.searchForChat(kw, pageable).getContent();

        return accounts.stream()
                .filter(a -> !Objects.equals(a.getId(), currentAccountId))
                .map(a -> {
                    String fullName = a.getUserProfile() != null
                            ? a.getUserProfile().getFullName()
                            : a.getEmail();
                    String phone = a.getUserProfile() != null
                            ? a.getUserProfile().getPhone()
                            : null;
                    String avatar = a.getUserProfile() != null
                            ? a.getUserProfile().getAvatarUrl()
                            : null;
                    String roleCode = null;
                    try {
                        roleCode = a.getRole() != null ? a.getRole().getCode() : null;
                    } catch (Exception ignored) {}

                    return ChatUserSearchResponse.builder()
                            .accountId(a.getId())
                            .fullName(fullName)
                            .email(a.getEmail())
                            .phone(phone)
                            .avatarUrl(avatar)
                            .roleCode(roleCode)
                            .isSystemAdmin("ADMIN".equalsIgnoreCase(roleCode))
                            .build();
                })
                .toList();
    }
}