package com.ecms_web_application.OC01.controller;

import com.ecms_web_application.OC01.config.SecurityUtils;
import com.ecms_web_application.OC01.dto.request.chat.*;
import com.ecms_web_application.OC01.dto.response.RequestResponse;
import com.ecms_web_application.OC01.dto.response.chat.*;
import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.entity.UserProfile;
import com.ecms_web_application.OC01.repository.AccountRepository;
import com.ecms_web_application.OC01.service.chat.ChatConversationService;
import com.ecms_web_application.OC01.service.chat.ChatMemberService;
import com.ecms_web_application.OC01.service.chat.ChatMessageService;
import com.ecms_web_application.OC01.service.impl.chat.ChatPermissionCacheService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/chat")
@RequiredArgsConstructor
public class ChatController {

    private final ChatConversationService conversationService;
    private final ChatMessageService messageService;
    private final ChatMemberService memberService;
    private final ChatPermissionCacheService permissionCacheService;
    private final AccountRepository accountRepository;

    // =====================================================================
    // MỞ / TẠO HỘI THOẠI
    // =====================================================================

    /** Mở hoặc tạo chat đơn 1-1 với 1 account khác */
    @PostMapping("/private/{targetAccountId}")
    public ResponseEntity<RequestResponse> openPrivate(@PathVariable Long targetAccountId) {
        Long me = SecurityUtils.requireCurrentAccountId();
        ChatConversationDetailResponse data =
                conversationService.getOrCreatePrivateConversation(me, targetAccountId);
        return ResponseEntity.ok(new RequestResponse(data, "Mở chat riêng thành công"));
    }

    /** Tạo nhóm chat thường (không gắn khóa học) */
    @PostMapping("/groups")
    public ResponseEntity<RequestResponse> createGroup(
            @Valid @RequestBody CreateGroupChatRequest req) {
        Long me = SecurityUtils.requireCurrentAccountId();
        ChatConversationDetailResponse data =
                conversationService.createGroupConversation(me, req);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new RequestResponse(data, "Tạo nhóm chat thành công"));
    }

    /** Tạo / lấy nhóm chat của khóa học (tự động add GV + học viên) */
    @PostMapping("/courses/{courseId}/group")
    public ResponseEntity<RequestResponse> openCourseGroup(@PathVariable Long courseId) {
        Long me = SecurityUtils.requireCurrentAccountId();
        ChatConversationDetailResponse data =
                conversationService.getOrCreateCourseConversation(courseId, me);
        return ResponseEntity.ok(new RequestResponse(data, "Nhóm chat khóa học đã sẵn sàng"));
    }

    // =====================================================================
    // DANH SÁCH / CHI TIẾT / QUYỀN (REDIS CACHE)
    // =====================================================================

    @GetMapping("/conversations")
    public ResponseEntity<RequestResponse> listConversations(
            @RequestParam(defaultValue = "false") boolean archived,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {

        Long me = SecurityUtils.requireCurrentAccountId();
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), 100));
        Page<ChatConversationResponse> data =
                conversationService.getMyConversations(me, archived, pageable);
        return ResponseEntity.ok(new RequestResponse(data, "OK"));
    }

    @GetMapping("/conversations/{id}")
    public ResponseEntity<RequestResponse> getConversation(@PathVariable Long id) {
        Long me = SecurityUtils.requireCurrentAccountId();
        ChatConversationDetailResponse data =
                conversationService.getConversationDetail(id, me);
        return ResponseEntity.ok(new RequestResponse(data, "OK"));
    }

    /** Lấy quyền hiện tại của user trong hội thoại & nạp sẵn vào Redis cache */
    @GetMapping("/conversations/{id}/permissions")
    public ResponseEntity<RequestResponse> getConversationPermissions(@PathVariable Long id) {
        Long me = SecurityUtils.requireCurrentAccountId();
        ChatAccessResponse data = permissionCacheService.getAccess(id, me);
        return ResponseEntity.ok(new RequestResponse(data, "OK"));
    }

    @PatchMapping("/conversations/{id}/settings")
    public ResponseEntity<RequestResponse> updateSettings(
            @PathVariable Long id,
            @Valid @RequestBody UpdateConversationSettingsRequest req) {
        Long me = SecurityUtils.requireCurrentAccountId();
        ChatConversationDetailResponse data =
                conversationService.updateSettings(id, me, req);
        return ResponseEntity.ok(new RequestResponse(data, "Đã cập nhật cài đặt nhóm"));
    }

    // =====================================================================
    // ĐÁNH DẤU ĐÃ ĐỌC / GHIM / LƯU TRỮ / TẮT THÔNG BÁO (CÁ NHÂN)
    // =====================================================================

    @PostMapping("/conversations/{id}/read")
    public ResponseEntity<RequestResponse> markRead(
            @PathVariable Long id,
            @Valid @RequestBody MarkReadRequest req) {
        Long me = SecurityUtils.requireCurrentAccountId();
        conversationService.markRead(id, me, req);
        return ResponseEntity.ok(new RequestResponse("OK"));
    }

    @PatchMapping("/conversations/{id}/pin")
    public ResponseEntity<RequestResponse> pin(
            @PathVariable Long id,
            @RequestParam boolean pinned) {
        Long me = SecurityUtils.requireCurrentAccountId();
        conversationService.togglePin(id, me, pinned);
        return ResponseEntity.ok(new RequestResponse("OK"));
    }

    @PatchMapping("/conversations/{id}/archive")
    public ResponseEntity<RequestResponse> archive(
            @PathVariable Long id,
            @RequestParam boolean archived) {
        Long me = SecurityUtils.requireCurrentAccountId();
        conversationService.toggleArchive(id, me, archived);
        return ResponseEntity.ok(new RequestResponse("OK"));
    }

    @PatchMapping("/conversations/{id}/mute-notification")
    public ResponseEntity<RequestResponse> muteNotification(
            @PathVariable Long id,
            @RequestParam boolean muted) {
        Long me = SecurityUtils.requireCurrentAccountId();
        conversationService.toggleMuteNotification(id, me, muted);
        return ResponseEntity.ok(new RequestResponse("OK"));
    }

    // =====================================================================
    // THÀNH VIÊN
    // =====================================================================

    @GetMapping("/conversations/{id}/participants")
    public ResponseEntity<RequestResponse> listParticipants(@PathVariable Long id) {
        Long me = SecurityUtils.requireCurrentAccountId();
        List<ChatParticipantResponse> data =
                conversationService.listParticipants(id, me);
        return ResponseEntity.ok(new RequestResponse(data, "OK"));
    }

    @PostMapping("/conversations/{id}/participants")
    public ResponseEntity<RequestResponse> inviteParticipants(
            @PathVariable Long id,
            @Valid @RequestBody InviteParticipantsRequest req) {
        Long me = SecurityUtils.requireCurrentAccountId();
        List<ChatParticipantResponse> data =
                memberService.inviteParticipants(id, me, req);
        return ResponseEntity.ok(new RequestResponse(data, "Đã thêm thành viên"));
    }

    @DeleteMapping("/conversations/{id}/participants/{accountId}")
    public ResponseEntity<RequestResponse> removeParticipant(
            @PathVariable Long id,
            @PathVariable Long accountId) {
        Long me = SecurityUtils.requireCurrentAccountId();
        memberService.removeOrLeaveParticipant(id, me, accountId);
        return ResponseEntity.ok(new RequestResponse("OK"));
    }

    @PatchMapping("/conversations/{id}/participants/{accountId}/role")
    public ResponseEntity<RequestResponse> updateRole(
            @PathVariable Long id,
            @PathVariable Long accountId,
            @Valid @RequestBody UpdateParticipantRoleRequest req) {
        Long me = SecurityUtils.requireCurrentAccountId();
        ChatParticipantResponse data =
                memberService.updateRole(id, me, accountId, req);
        return ResponseEntity.ok(new RequestResponse(data, "Đã cập nhật vai trò"));
    }

    @PostMapping("/conversations/{id}/transfer-owner")
    public ResponseEntity<RequestResponse> transferOwner(
            @PathVariable Long id,
            @Valid @RequestBody TransferOwnerRequest req) {
        Long me = SecurityUtils.requireCurrentAccountId();
        ChatConversationDetailResponse data =
                memberService.transferOwner(id, me, req);
        return ResponseEntity.ok(new RequestResponse(data, "Đã chuyển quyền chủ nhóm"));
    }

    @PatchMapping("/conversations/{id}/participants/{accountId}/mute")
    public ResponseEntity<RequestResponse> muteParticipant(
            @PathVariable Long id,
            @PathVariable Long accountId,
            @Valid @RequestBody MuteParticipantRequest req) {
        Long me = SecurityUtils.requireCurrentAccountId();
        ChatParticipantResponse data =
                memberService.muteParticipant(id, me, accountId, req);
        return ResponseEntity.ok(new RequestResponse(data, "Đã mute thành viên"));
    }

    @PatchMapping("/conversations/{id}/participants/{accountId}/unmute")
    public ResponseEntity<RequestResponse> unmuteParticipant(
            @PathVariable Long id,
            @PathVariable Long accountId) {
        Long me = SecurityUtils.requireCurrentAccountId();
        ChatParticipantResponse data =
                memberService.unmuteParticipant(id, me, accountId);
        return ResponseEntity.ok(new RequestResponse(data, "Đã unmute thành viên"));
    }

    @PatchMapping("/conversations/{id}/participants/{accountId}/ban")
    public ResponseEntity<RequestResponse> banParticipant(
            @PathVariable Long id,
            @PathVariable Long accountId,
            @Valid @RequestBody BanParticipantRequest req) {
        Long me = SecurityUtils.requireCurrentAccountId();
        ChatParticipantResponse data =
                memberService.banParticipant(id, me, accountId, req);
        return ResponseEntity.ok(new RequestResponse(data, "Đã ban thành viên"));
    }

    @PatchMapping("/conversations/{id}/participants/{accountId}/unban")
    public ResponseEntity<RequestResponse> unbanParticipant(
            @PathVariable Long id,
            @PathVariable Long accountId) {
        Long me = SecurityUtils.requireCurrentAccountId();
        ChatParticipantResponse data =
                memberService.unbanParticipant(id, me, accountId);
        return ResponseEntity.ok(new RequestResponse(data, "Đã unban thành viên"));
    }

    // =====================================================================
    // TIN NHẮN
    // =====================================================================

    @PostMapping("/conversations/{id}/messages")
    public ResponseEntity<RequestResponse> sendMessage(
            @PathVariable Long id,
            @Valid @RequestBody SendMessageRequest req) {
        Long me = SecurityUtils.requireCurrentAccountId();
        ChatMessageResponse data = messageService.sendMessage(id, me, req);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new RequestResponse(data, "Đã gửi tin nhắn"));
    }

    @GetMapping("/conversations/{id}/messages")
    public ResponseEntity<RequestResponse> listMessages(
            @PathVariable Long id,
            @RequestParam(required = false) Long beforeId,
            @RequestParam(defaultValue = "30") int limit) {
        Long me = SecurityUtils.requireCurrentAccountId();
        ChatMessagePageResponse data =
                messageService.listMessages(id, me, beforeId, limit);
        return ResponseEntity.ok(new RequestResponse(data, "OK"));
    }
    @GetMapping("/users/search")
    public ResponseEntity<RequestResponse> searchUsers(
            @RequestParam(defaultValue = "") String keyword,
            @RequestParam(defaultValue = "20") int limit) {
        Long me = SecurityUtils.requireCurrentAccountId();

        // Truyền "" nếu rỗng để khớp điều kiện (:kw = '') trong AccountRepository.searchForChat
        String kw = keyword == null ? "" : keyword.trim();
        if (kw.isEmpty()) {
            return ResponseEntity.ok(new RequestResponse(List.of(), "OK"));
        }

        int safeLimit = Math.max(1, Math.min(limit, 50));
        Page<Account> page = accountRepository.searchForChat(
                kw, PageRequest.of(0, safeLimit + 1));

        List<ChatAccountSummary> data = page.getContent().stream()
                .filter(acc -> !acc.getId().equals(me))
                .limit(safeLimit)
                .map(this::toAccountSummary)
                .toList();

        return ResponseEntity.ok(new RequestResponse(data, "OK"));
    }

    private ChatAccountSummary toAccountSummary(Account acc) {
        UserProfile profile = acc.getUserProfile();
        return ChatAccountSummary.builder()
                .accountId(acc.getId())
                .email(acc.getEmail())
                .fullName(profile != null ? profile.getFullName() : null)
                .avatarUrl(profile != null ? profile.getAvatarUrl() : null)

                .build();
    }
}
