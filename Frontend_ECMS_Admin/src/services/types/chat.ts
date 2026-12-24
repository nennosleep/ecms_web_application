// src/types/chat.types.ts

// ═══════════════════════════════════════════════════════════════
// ENUMS — đồng bộ với BE
// ═══════════════════════════════════════════════════════════════
export type ConversationType = 'PRIVATE' | 'GROUP';
export type MessageType =
  | 'TEXT'
  | 'IMAGE'
  | 'FILE'
  | 'VIDEO'
  | 'AUDIO'
  | 'SYSTEM';
export type MessagePermission = 'EVERYONE' | 'ADMIN_ONLY';
export type ParticipantRole = 'OWNER' | 'ADMIN' | 'MEMBER';
export type ChatStatus = 'ACTIVE' | 'MUTED' | 'BANNED' | 'LEFT';

// Legacy alias
export type ConversationRole = ParticipantRole;

// ═══════════════════════════════════════════════════════════════
// COMMON
// ═══════════════════════════════════════════════════════════════
/** Map trực tiếp ChatAccountSummary của BE */
export interface ChatAccountSummary {
  accountId: number;
  fullName?: string | null;
  email?: string | null;
  avatarUrl?: string | null;
}

// ═══════════════════════════════════════════════════════════════
// PERMISSIONS (Redis-cached snapshot từ GET /conversations/{id}/permissions)
// ═══════════════════════════════════════════════════════════════
export interface ChatAccessResponse {
  conversationId: number;
  accountId: number;
  conversationType: ConversationType;
  messagePermission: MessagePermission;
  roleInConversation: ParticipantRole;
  chatStatus: ChatStatus;
  mutedUntil?: string | null;
  systemAdmin: boolean;
  canRead: boolean;
  canSendMessage: boolean;
  canManageConversation: boolean;
  cannotSendReason?: string | null;
}

// ═══════════════════════════════════════════════════════════════
// CONVERSATION
// ═══════════════════════════════════════════════════════════════
/** Item trả về trong list (GET /conversations) */
export interface ChatConversationResponse {
  id: number;
  conversationType: ConversationType;
  name?: string | null;
  courseId?: number | null;
  courseTitle?: string | null;
  peer?: ChatAccountSummary | null;
  participantsCount?: number | null;
  lastMessagePreview?: string | null;
  lastMessageAt?: string | null;
  lastMessageId?: number | null;
  unreadCount?: number | null;
  isPinned?: boolean;
  isArchived?: boolean;
  isMutedByUser?: boolean;
  myRole?: ParticipantRole | null;
  messagePermission: MessagePermission;
  createdAt?: string;
  updatedAt?: string;
}

/** Chi tiết conversation (GET /conversations/{id}, POST /private, /groups, /courses/.../group) */
export interface ChatConversationDetailResponse {
  id: number;
  conversationType: ConversationType;
  name?: string | null;
  courseId?: number | null;
  courseTitle?: string | null;
  peer?: ChatAccountSummary | null;
  messagePermission: MessagePermission;
  lastMessageId?: number | null;
  lastMessageAt?: string | null;
  myRole?: ParticipantRole | null;
  isPinned?: boolean;
  isArchived?: boolean;
  isMutedByUser?: boolean;
  participants?: ChatParticipantResponse[];
  createdAt?: string;
  updatedAt?: string;
}

// ═══════════════════════════════════════════════════════════════
// PARTICIPANT
// ═══════════════════════════════════════════════════════════════
export interface ChatParticipantResponse {
  id: number;
  account?: ChatAccountSummary | null;
  roleInConversation: ParticipantRole;
  chatStatus: ChatStatus;
  isSystemAdmin?: boolean;
  mutedUntil?: string | null;
  mutedReason?: string | null;
  banReason?: string | null;
  lastReadMessageId?: number | null;
  unreadCount?: number | null;
  isPinned?: boolean;
  isArchived?: boolean;
  isMutedByUser?: boolean;
  joinedAt?: string;
  leftAt?: string | null;
}

// ═══════════════════════════════════════════════════════════════
// MESSAGE
// ═══════════════════════════════════════════════════════════════
export interface ChatMessageAttachmentResponse {
  id: number;
  fileUrl: string;
  fileName?: string | null;
  fileSize?: number | null;
  mimeType?: string | null;
  fileFormat?: string | null;
  width?: number | null;
  height?: number | null;
  duration?: number | null;
}

export interface ChatMessageResponse {
  id: number;
  conversationId: number;
  sender?: ChatAccountSummary | null;
  messageType: MessageType;
  content?: string | null;
  fileUrl?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
  mimeType?: string | null;
  fileFormat?: string | null;
  attachments?: ChatMessageAttachmentResponse[] | null;
  replyToMessageId?: number | null;
  replyToPreview?: string | null;
  isDeleted?: boolean;
  isEdited?: boolean;
  editedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
}

/** Cursor pagination cho messages */
export interface ChatMessagePageResponse {
  items: ChatMessageResponse[];
  hasMore: boolean;
  nextCursorId?: number | null;
}

// ═══════════════════════════════════════════════════════════════
// USER SEARCH
// ═══════════════════════════════════════════════════════════════
export interface ChatUserSearchResponse {
  accountId: number;
  fullName?: string | null;
  email?: string | null;
  phone?: string | null;
  avatarUrl?: string | null;
  roleCode?: string | null;
  isSystemAdmin?: boolean;
}

// ═══════════════════════════════════════════════════════════════
// REQUEST PAYLOADS (khớp @RequestBody của BE)
// ═══════════════════════════════════════════════════════════════
export interface CreateGroupChatRequest {
  name: string;
  memberAccountIds?: number[];
}

export interface UpdateConversationSettingsRequest {
  name?: string;
  messagePermission?: MessagePermission;
}

export interface InviteParticipantsRequest {
  accountIds: number[];
}

export interface UpdateParticipantRoleRequest {
  role: ParticipantRole;
}

export interface TransferOwnerRequest {
  newOwnerAccountId: number;
}

export interface MuteParticipantRequest {
  mutedUntil?: string | null;
  reason?: string | null;
}

export interface BanParticipantRequest {
  reason: string;
}

export interface MarkReadRequest {
  lastReadMessageId: number | null;
}

export interface SendMessageAttachmentInput {
  fileUrl: string;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  fileFormat?: string;
  width?: number;
  height?: number;
  duration?: number;
}

export interface SendMessageRequest {
  messageType?: MessageType;
  content?: string;
  fileUrl?: string;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  fileFormat?: string;
  attachments?: SendMessageAttachmentInput[];
  replyToMessageId?: number;
}

export interface UpdateMessageRequest {
  content: string;
}

// ═══════════════════════════════════════════════════════════════
// WS EVENT PAYLOADS (theo ChatRealtimePublisher BE)
// ═══════════════════════════════════════════════════════════════
export interface WsMessageEvent {
  type: 'MESSAGE_CREATED' | 'MESSAGE_UPDATED';
  data: ChatMessageResponse;
}

export interface WsMessageDeletedEvent {
  type: 'MESSAGE_DELETED';
  data: { id: number };
}

export interface WsParticipantEvent {
  type: 'PARTICIPANT_ADDED' | 'PARTICIPANT_UPDATED' | 'ROLE_CHANGED' | 'OWNER_TRANSFERRED';
  data: ChatParticipantResponse;
}

export interface WsParticipantRemovedEvent {
  type: 'PARTICIPANT_REMOVED';
  data: { accountId: number };
}

export interface WsSettingsUpdatedEvent {
  type: 'SETTINGS_UPDATED';
  data: ChatConversationDetailResponse;
}

export interface WsUnreadChangedEvent {
  type: 'UNREAD_CHANGED';
  data: {
    conversationId: number;
    unreadCount: number;
    preview?: string | null;
  };
}

export type WsConversationEvent =
  | WsMessageEvent
  | WsMessageDeletedEvent
  | WsParticipantEvent
  | WsParticipantRemovedEvent
  | WsSettingsUpdatedEvent;