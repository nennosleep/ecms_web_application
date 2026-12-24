// src/service/chatService.ts
import api from '../api/axiosConfig';
import type {
  BanParticipantRequest,
  ChatAccessResponse,
  ChatConversationDetailResponse,
  ChatConversationResponse,
  ChatMessagePageResponse,
  ChatMessageResponse,
  ChatParticipantResponse,
  ChatUserSearchResponse,
  CreateGroupChatRequest,
  InviteParticipantsRequest,
  MarkReadRequest,
  MuteParticipantRequest,
  ParticipantRole,
  SendMessageRequest,
  TransferOwnerRequest,
  UpdateConversationSettingsRequest,
  UpdateMessageRequest,
  UpdateParticipantRoleRequest,
} from '../types/chat';

/**
 * RequestResponse BE: { data, message } | { message }
 * → unwrap lấy data (nếu có), còn không trả body (void).
 */
type RequestResponse<T> = { data?: T; message?: string };

const BASE = '/api/chat';

const unwrap = <T>(res: { data?: RequestResponse<T> | T }): T => {
  const body = res?.data as any;
  if (body && typeof body === 'object' && 'data' in body) {
    return body.data as T;
  }
  return body as T;
};

// =====================================================================
// 1. CONVERSATIONS — mở / tạo / list / detail / permissions / settings
// =====================================================================

/** Mở hoặc tạo chat đơn 1-1 với 1 account khác */
export const openPrivateConversation = async (
  targetAccountId: number,
): Promise<ChatConversationDetailResponse> => {
  const res = await api.post<RequestResponse<ChatConversationDetailResponse>>(
    `${BASE}/private/${targetAccountId}`,
  );
  return unwrap(res);
};

/** Tạo nhóm chat thường (không gắn khóa học) */
export const createGroupConversation = async (
  payload: CreateGroupChatRequest,
): Promise<ChatConversationDetailResponse> => {
  const res = await api.post<RequestResponse<ChatConversationDetailResponse>>(
    `${BASE}/groups`,
    payload,
  );
  return unwrap(res);
};

/** Tạo / lấy nhóm chat của khóa học (auto add GV + học viên) */
export const openCourseGroup = async (
  courseId: number,
): Promise<ChatConversationDetailResponse> => {
  const res = await api.post<RequestResponse<ChatConversationDetailResponse>>(
    `${BASE}/courses/${courseId}/group`,
  );
  return unwrap(res);
};

/** Danh sách hội thoại của tôi (paged) */
export const getMyConversations = async (
  params?: { archived?: boolean; page?: number; size?: number },
): Promise<{ content: ChatConversationResponse[]; totalElements?: number }> => {
  const res = await api.get<RequestResponse<any>>(`${BASE}/conversations`, {
    params: {
      archived: params?.archived ?? false,
      page: params?.page ?? 0,
      size: params?.size ?? 20,
    },
  });
  const data = unwrap<any>(res);
  if (Array.isArray(data)) {
    return { content: data };
  }
  return {
    content: data?.content ?? [],
    totalElements: data?.totalElements,
  };
};

export const getConversationDetail = async (
  id: number,
): Promise<ChatConversationDetailResponse> => {
  const res = await api.get<RequestResponse<ChatConversationDetailResponse>>(
    `${BASE}/conversations/${id}`,
  );
  return unwrap(res);
};

/** Lấy quyền hiện tại của user trong hội thoại & làm ấm Redis cache trên BE */
export const getConversationPermissions = async (
  id: number,
): Promise<ChatAccessResponse> => {
  const res = await api.get<RequestResponse<ChatAccessResponse>>(
    `${BASE}/conversations/${id}/permissions`,
  );
  return unwrap(res);
};

/** Cập nhật tên / quyền gửi tin (gộp cả hai vào 1 request) */
export const updateConversationSettings = async (
  id: number,
  payload: UpdateConversationSettingsRequest,
): Promise<ChatConversationDetailResponse> => {
  const res = await api.patch<RequestResponse<ChatConversationDetailResponse>>(
    `${BASE}/conversations/${id}/settings`,
    payload,
  );
  return unwrap(res);
};

// =====================================================================
// 2. PREFERENCES CÁ NHÂN
// =====================================================================

export const markRead = async (
  id: number,
  lastReadMessageId: number | null,
): Promise<void> => {
  const payload: MarkReadRequest = { lastReadMessageId };
  await api.post(`${BASE}/conversations/${id}/read`, payload);
};

export const pinConversation = async (
  id: number,
  pinned: boolean,
): Promise<void> => {
  await api.patch(`${BASE}/conversations/${id}/pin`, null, {
    params: { pinned },
  });
};

export const archiveConversation = async (
  id: number,
  archived: boolean,
): Promise<void> => {
  await api.patch(`${BASE}/conversations/${id}/archive`, null, {
    params: { archived },
  });
};

/** Đổi endpoint BE: /mute-notification (thay vì /mute-by-user cũ) */
export const muteConversationNotification = async (
  id: number,
  muted: boolean,
): Promise<void> => {
  await api.patch(`${BASE}/conversations/${id}/mute-notification`, null, {
    params: { muted },
  });
};

// =====================================================================
// 3. PARTICIPANTS
// =====================================================================

export const getParticipants = async (
  id: number,
): Promise<ChatParticipantResponse[]> => {
  const res = await api.get<RequestResponse<ChatParticipantResponse[]>>(
    `${BASE}/conversations/${id}/participants`,
  );
  return unwrap(res) ?? [];
};

export const inviteParticipants = async (
  id: number,
  accountIds: number[],
): Promise<ChatParticipantResponse[]> => {
  const payload: InviteParticipantsRequest = { accountIds };
  const res = await api.post<RequestResponse<ChatParticipantResponse[]>>(
    `${BASE}/conversations/${id}/participants`,
    payload,
  );
  return unwrap(res) ?? [];
};

/** Rời nhóm nếu accountId == currentAccountId; ngược lại là kick */
export const removeParticipant = async (
  id: number,
  accountId: number,
): Promise<void> => {
  await api.delete(`${BASE}/conversations/${id}/participants/${accountId}`);
};

export const updateParticipantRole = async (
  id: number,
  accountId: number,
  role: ParticipantRole,
): Promise<ChatParticipantResponse> => {
  const payload: UpdateParticipantRoleRequest = { role };
  const res = await api.patch<RequestResponse<ChatParticipantResponse>>(
    `${BASE}/conversations/${id}/participants/${accountId}/role`,
    payload,
  );
  return unwrap(res);
};

export const transferOwner = async (
  id: number,
  newOwnerAccountId: number,
): Promise<ChatConversationDetailResponse> => {
  const payload: TransferOwnerRequest = { newOwnerAccountId };
  const res = await api.post<RequestResponse<ChatConversationDetailResponse>>(
    `${BASE}/conversations/${id}/transfer-owner`,
    payload,
  );
  return unwrap(res);
};

export const muteParticipant = async (
  id: number,
  accountId: number,
  payload: MuteParticipantRequest,
): Promise<ChatParticipantResponse> => {
  const res = await api.patch<RequestResponse<ChatParticipantResponse>>(
    `${BASE}/conversations/${id}/participants/${accountId}/mute`,
    payload,
  );
  return unwrap(res);
};

export const unmuteParticipant = async (
  id: number,
  accountId: number,
): Promise<ChatParticipantResponse> => {
  const res = await api.patch<RequestResponse<ChatParticipantResponse>>(
    `${BASE}/conversations/${id}/participants/${accountId}/unmute`,
  );
  return unwrap(res);
};

export const banParticipant = async (
  id: number,
  accountId: number,
  reason: string,
): Promise<ChatParticipantResponse> => {
  const payload: BanParticipantRequest = { reason };
  const res = await api.patch<RequestResponse<ChatParticipantResponse>>(
    `${BASE}/conversations/${id}/participants/${accountId}/ban`,
    payload,
  );
  return unwrap(res);
};

export const unbanParticipant = async (
  id: number,
  accountId: number,
): Promise<ChatParticipantResponse> => {
  const res = await api.patch<RequestResponse<ChatParticipantResponse>>(
    `${BASE}/conversations/${id}/participants/${accountId}/unban`,
  );
  return unwrap(res);
};

// =====================================================================
// 4. MESSAGES
// =====================================================================

/** Gửi tin nhắn (text hoặc kèm file/attachments) */
export const sendMessage = async (
  conversationId: number,
  payload: SendMessageRequest,
): Promise<ChatMessageResponse> => {
  const res = await api.post<RequestResponse<ChatMessageResponse>>(
    `${BASE}/conversations/${conversationId}/messages`,
    payload,
  );
  return unwrap(res);
};

/** Lấy tin nhắn theo cursor — cuộn lên lấy cũ hơn bằng beforeId */
export const getMessages = async (
  conversationId: number,
  beforeId?: number | null,
  limit = 30,
): Promise<ChatMessagePageResponse> => {
  const res = await api.get<RequestResponse<ChatMessagePageResponse>>(
    `${BASE}/conversations/${conversationId}/messages`,
    {
      params: {
        beforeId: beforeId ?? undefined,
        limit,
      },
    },
  );
  const data = unwrap<ChatMessagePageResponse>(res);
  return (
    data ?? { items: [], hasMore: false, nextCursorId: null }
  );
};

export const searchMessages = async (
  conversationId: number,
  keyword: string,
  page = 0,
  size = 20,
): Promise<{ content: ChatMessageResponse[]; totalElements?: number }> => {
  const res = await api.get<RequestResponse<any>>(
    `${BASE}/conversations/${conversationId}/messages/search`,
    { params: { keyword, page, size } },
  );
  const data = unwrap<any>(res);
  if (Array.isArray(data)) return { content: data };
  return {
    content: data?.content ?? [],
    totalElements: data?.totalElements,
  };
};

export const editMessage = async (
  messageId: number,
  content: string,
): Promise<ChatMessageResponse> => {
  const payload: UpdateMessageRequest = { content };
  const res = await api.put<RequestResponse<ChatMessageResponse>>(
    `${BASE}/messages/${messageId}`,
    payload,
  );
  return unwrap(res);
};

export const deleteMessage = async (messageId: number): Promise<void> => {
  await api.delete(`${BASE}/messages/${messageId}`);
};

// =====================================================================
// 5. SEARCH USERS
// =====================================================================

export const searchUsers = async (
  keyword: string,
  limit = 20,
): Promise<ChatUserSearchResponse[]> => {
  if (!keyword || !keyword.trim()) return [];
  const res = await api.get<RequestResponse<ChatUserSearchResponse[]>>(
    `${BASE}/users/search`,
    { params: { keyword: keyword.trim(), limit } },
  );
  return unwrap(res) ?? [];
};

// =====================================================================
// 6. ALIAS OBJECT
// =====================================================================
export const chatApi = {
  // conversations
  openPrivateConversation,
  createGroupConversation,
  openCourseGroup,
  getMyConversations,
  getConversationDetail,
  getConversationPermissions,
  updateConversationSettings,
  // preferences
  markRead,
  pinConversation,
  archiveConversation,
  muteConversationNotification,
  // participants
  getParticipants,
  inviteParticipants,
  removeParticipant,
  updateParticipantRole,
  transferOwner,
  muteParticipant,
  unmuteParticipant,
  banParticipant,
  unbanParticipant,
  // messages
  sendMessage,
  getMessages,
  searchMessages,
  editMessage,
  deleteMessage,
  // users
  searchUsers,
};