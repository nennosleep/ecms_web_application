package com.ecms_web_application.OC01.service.chat;

import com.ecms_web_application.OC01.dto.request.chat.*;
import com.ecms_web_application.OC01.dto.response.chat.ChatConversationDetailResponse;
import com.ecms_web_application.OC01.dto.response.chat.ChatParticipantResponse;

import java.util.List;

public interface ChatMemberService {

    List<ChatParticipantResponse> inviteParticipants(Long conversationId, Long actorAccountId, InviteParticipantsRequest req);

    void removeOrLeaveParticipant(Long conversationId, Long actorAccountId, Long targetAccountId);

    ChatParticipantResponse updateRole(Long conversationId, Long actorAccountId, Long targetAccountId, UpdateParticipantRoleRequest req);

    ChatConversationDetailResponse transferOwner(Long conversationId, Long actorAccountId, TransferOwnerRequest req);

    ChatParticipantResponse muteParticipant(Long conversationId, Long actorAccountId, Long targetAccountId, MuteParticipantRequest req);

    ChatParticipantResponse unmuteParticipant(Long conversationId, Long actorAccountId, Long targetAccountId);

    ChatParticipantResponse banParticipant(Long conversationId, Long actorAccountId, Long targetAccountId, BanParticipantRequest req);

    ChatParticipantResponse unbanParticipant(Long conversationId, Long actorAccountId, Long targetAccountId);
}