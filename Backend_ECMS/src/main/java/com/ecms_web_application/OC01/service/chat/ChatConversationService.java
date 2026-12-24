package com.ecms_web_application.OC01.service.chat;

import com.ecms_web_application.OC01.dto.request.chat.CreateGroupChatRequest;
import com.ecms_web_application.OC01.dto.request.chat.MarkReadRequest;
import com.ecms_web_application.OC01.dto.request.chat.UpdateConversationSettingsRequest;
import com.ecms_web_application.OC01.dto.response.chat.ChatConversationDetailResponse;
import com.ecms_web_application.OC01.dto.response.chat.ChatConversationResponse;
import com.ecms_web_application.OC01.dto.response.chat.ChatParticipantResponse;
import com.ecms_web_application.OC01.dto.response.chat.ChatUserSearchResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface ChatConversationService {

    ChatConversationDetailResponse getOrCreatePrivateConversation(Long currentAccountId, Long targetAccountId);

    ChatConversationDetailResponse createGroupConversation(Long creatorAccountId, CreateGroupChatRequest req);

    ChatConversationDetailResponse getOrCreateCourseConversation(Long courseId, Long actorAccountId);

    void addAccountToCourseChat(Long courseId, Long accountId);

    Page<ChatConversationResponse> getMyConversations(
            Long accountId, boolean archived, Pageable pageable);

    ChatConversationDetailResponse getConversationDetail(Long conversationId, Long currentAccountId);

    ChatConversationDetailResponse updateSettings(
            Long conversationId, Long currentAccountId, UpdateConversationSettingsRequest req);

    void markRead(Long conversationId, Long currentAccountId, MarkReadRequest req);

    void togglePin(Long conversationId, Long currentAccountId, Boolean value);

    void toggleArchive(Long conversationId, Long currentAccountId, Boolean value);

    void toggleMuteNotification(Long conversationId, Long currentAccountId, Boolean value);
    List<ChatParticipantResponse> listParticipants(Long conversationId, Long currentAccountId);

    List<ChatUserSearchResponse> searchUsersForChat(Long currentAccountId, String keyword, int limit);
}