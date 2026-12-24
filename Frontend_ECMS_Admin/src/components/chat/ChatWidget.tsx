// src/components/chat/ChatWidget.tsx
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FaArchive,
  FaCheckCircle,
  FaComments,
  FaExclamationCircle,
  FaTimes,
  FaUsers,
} from 'react-icons/fa';

import { useAuth } from '@/hooks/useAuth';
import { useChat } from '@/hooks/useChat';
import { useWebSocket } from '@/hooks/useWebSocket';
import * as chatService from '../../services/api/chat';
import type {
  ChatConversationResponse,
  ChatMessageResponse,
  ChatUserSearchResponse,
  MessagePermission,
  ParticipantRole,
  SendMessageRequest,
} from '../../services/types/chat';

import ChatWindowHeader from './ChatWindowHeader';
import ConversationList from './ConversationList';
import ChatMessageList from './ChatMessageList';
import ChatMessageInput from './ChatMessageInput';
import MembersView from './MembersView';
import type { MuteDuration } from './MembersView';
import CreateGroupView from './CreateGroupView';
import AddMembersView from './AddMembersView';
import {
  type AnyConversation,
  CHAT_OPEN_CONVERSATION_EVENT,
  getConvIcon,
  getConversationAvatar,
  getConversationTitle,
} from './chatHelpers';

type ViewMode = 'list' | 'chat' | 'members' | 'addMembers' | 'createGroup';
type ListTab = 'conversations' | 'archived';

interface ChatNotice {
  id: number;
  text: string;
  type: 'error' | 'success';
}

const pad = (n: number) => String(n).padStart(2, '0');

/** BE dùng LocalDateTime → gửi chuỗi ISO không có timezone */
const toLocalIso = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

const muteUntilFor = (duration: MuteDuration): string | null => {
  if (duration === 'forever') return null;
  const ms = duration === '1h' ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  return toLocalIso(new Date(Date.now() + ms));
};

const MUTE_REASON: Record<MuteDuration, string> = {
  '1h': 'Mute 1 giờ',
  '24h': 'Mute 24 giờ',
  forever: 'Mute vĩnh viễn',
};

const ChatWidget = () => {
  const { isAuthenticated, isInstructor } = useAuth();
  const { connected } = useWebSocket();

  const [open, setOpen] = useState(false);
  const [view, setView] = useState<ViewMode>('list');
  const [tab, setTab] = useState<ListTab>('conversations');
  const [searchTerm, setSearchTerm] = useState('');
  const [userResults, setUserResults] = useState<ChatUserSearchResponse[]>([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [replyingTo, setReplyingTo] = useState<ChatMessageResponse | null>(null);
  const [startingId, setStartingId] = useState<number | null>(null);
  const [offline, setOffline] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [notice, setNotice] = useState<ChatNotice | null>(null);

  const showNotice = useCallback(
    (text: string, type: 'error' | 'success' = 'error') => {
      setNotice({ id: Date.now(), text, type });
    },
    [],
  );

  const notifyError = useCallback(
    (msg: string) => {
      showNotice(msg, 'error');
    },
    [showNotice],
  );

  const {
    conversations,
    activeConversation,
    messages,
    participants,
    currentParticipant,
    readReceipts,
    loading,
    loadingMessages,
    loadingMore,
    hasMoreMessages,
    totalUnread,
    currentUserId,
    selectConversation,
    closeConversation,
    fetchConversations,
    loadOlderMessages,
    sendMessage,
    editMessage,
    deleteMessage,
    createGroupConversation,
    startPrivateConversation,
    openCourseGroupConversation,
    handleUpdateName,
    handleUpdateMessagePermission,
    handleAddParticipants,
    handleRemoveMember,
    handleGrantRole,
    handleRevokeRole,
    handleMuteMember,
    handleUnmuteMember,
    handleBanMember,
    handleUnbanMember,
    handleTransferOwnership,
    handlePinConversation,
    handleMuteConversationByUser,
    handleArchiveConversation,
  } = useChat(notifyError);

  const conversationsRef = useRef(conversations);
  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  // Tự ẩn thông báo nội bộ sau 4 giây
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  // ═══════════════════════════════════════════════════════════════
  // LOAD & SYNC
  // ═══════════════════════════════════════════════════════════════
  useEffect(() => {
    if (!open || !isAuthenticated) return;
    void fetchConversations();
  }, [open, isAuthenticated, fetchConversations]);

  // Mở thẳng khung chat khi nhận sự kiện từ trang quản lý khóa học
  useEffect(() => {
    if (!isAuthenticated) return;

    const handleExternalOpen = (event: Event) => {
      const customEvent = event as CustomEvent<AnyConversation>;
      const conv = customEvent.detail;
      if (!conv?.id) return;

      setOpen(true);
      setTab('conversations');
      setView('chat');
      setReplyingTo(null);
      setNotice(null);
      void selectConversation(conv);
      void fetchConversations();
    };

    window.addEventListener(CHAT_OPEN_CONVERSATION_EVENT, handleExternalOpen);
    return () => {
      window.removeEventListener(
        CHAT_OPEN_CONVERSATION_EVENT,
        handleExternalOpen,
      );
    };
  }, [isAuthenticated, selectConversation, fetchConversations]);

  // Đồng bộ dự phòng mỗi 60s (ngoài luồng realtime /topic/user/{id})
  useEffect(() => {
    if (!isAuthenticated) return;
    const timer = setInterval(() => {
      void fetchConversations();
    }, 60_000);
    return () => clearInterval(timer);
  }, [isAuthenticated, fetchConversations]);

  // Chỉ báo "mất kết nối" khi WebSocket rớt quá 2.5s và tự ẩn khi kết nối lại
  useEffect(() => {
    if (connected) {
      setOffline(false);
      return;
    }
    const timer = setTimeout(() => setOffline(true), 2500);
    return () => clearTimeout(timer);
  }, [connected]);

  // Tự mở khoá ô nhập khi hết thời hạn mute tạm thời
  useEffect(() => {
    if (
      currentParticipant?.chatStatus !== 'MUTED' ||
      !currentParticipant.mutedUntil
    ) {
      return;
    }
    const remaining =
      new Date(currentParticipant.mutedUntil).getTime() - Date.now();
    if (remaining <= 0) return;

    const timer = setTimeout(() => setNowTick(Date.now()), remaining + 500);
    return () => clearTimeout(timer);
  }, [currentParticipant]);

  // Tìm kiếm người dùng trực tiếp ngay tại tab "Đoạn chat"
  useEffect(() => {
    const kw = searchTerm.trim();
    if (!open || view !== 'list' || tab !== 'conversations' || !kw) {
      setUserResults([]);
      setSearchingUsers(false);
      return;
    }

    let cancelled = false;
    setSearchingUsers(true);
    const timer = setTimeout(async () => {
      try {
        const list = await chatService.searchUsers(kw, 15);
        if (cancelled) return;

        const existingPeerIds = new Set<number>();
        for (const c of conversationsRef.current) {
          if (c.conversationType === 'PRIVATE' && c.peer?.accountId != null) {
            existingPeerIds.add(c.peer.accountId);
          }
        }

        setUserResults(
          list.filter(
            (u) =>
              u.accountId !== currentUserId && !existingPeerIds.has(u.accountId),
          ),
        );
      } catch {
        if (!cancelled) setUserResults([]);
      } finally {
        if (!cancelled) setSearchingUsers(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, view, tab, searchTerm, currentUserId]);

  // ═══════════════════════════════════════════════════════════════
  // COMPUTE
  // ═══════════════════════════════════════════════════════════════
  const myRole =
    currentParticipant?.roleInConversation ??
    activeConversation?.myRole ??
    null;
  const isOwner = myRole === 'OWNER';
  const canManage = myRole === 'OWNER' || myRole === 'ADMIN';
  const isGroup = activeConversation
    ? activeConversation.conversationType === 'GROUP'
    : false;
  const isCourseGroup = isGroup && activeConversation?.courseId != null;

  const filterByTab = useCallback(
    (archived: boolean) => {
      const kw = searchTerm.trim().toLowerCase();
      return conversations
        .filter((c) => Boolean(c.isArchived) === archived)
        .filter((c) => {
          if (!kw) return true;
          const title = getConversationTitle(c, currentUserId).toLowerCase();
          const courseTitle = (c.courseTitle || '').toLowerCase();
          const preview = (c.lastMessagePreview || '').toLowerCase();
          const peerEmail = (c.peer?.email || '').toLowerCase();
          return (
            title.includes(kw) ||
            courseTitle.includes(kw) ||
            preview.includes(kw) ||
            peerEmail.includes(kw)
          );
        })
        .sort((a, b) => Number(!!b.isPinned) - Number(!!a.isPinned));
    },
    [conversations, searchTerm, currentUserId],
  );

  const activeList = useMemo(() => filterByTab(false), [filterByTab]);
  const archivedList = useMemo(() => filterByTab(true), [filterByTab]);

  const inputDisabled = useMemo(() => {
    if (!activeConversation) return false;
    if (currentParticipant?.chatStatus === 'LEFT') return true;
    if (currentParticipant?.chatStatus === 'BANNED') return true;
    if (currentParticipant?.chatStatus === 'MUTED') {
      const until = currentParticipant.mutedUntil;
      if (!until) return true;
      if (new Date(until).getTime() > nowTick) return true;
    }
    if (activeConversation.messagePermission === 'READ_ONLY') {
      return true;
    }
    if (activeConversation.messagePermission === 'ADMIN_ONLY' && !canManage) {
      return true;
    }
    return false;
  }, [activeConversation, currentParticipant, canManage, nowTick]);

  const inputDisabledReason = useMemo(() => {
    if (!inputDisabled || !activeConversation) return undefined;
    if (currentParticipant?.chatStatus === 'LEFT') {
      return 'Bạn không còn là thành viên của nhóm này';
    }
    if (currentParticipant?.chatStatus === 'BANNED') {
      return `Bạn đã bị cấm chat${
        currentParticipant.banReason ? `: ${currentParticipant.banReason}` : ''
      }`;
    }
    if (currentParticipant?.chatStatus === 'MUTED') {
      const until = currentParticipant.mutedUntil
        ? new Date(currentParticipant.mutedUntil).toLocaleString('vi-VN')
        : 'vĩnh viễn';
      return `Bạn đang bị mute đến ${until}`;
    }
    if (activeConversation.messagePermission === 'READ_ONLY') {
      return 'Nhóm đang ở chế độ chỉ đọc';
    }
    if (activeConversation.messagePermission === 'ADMIN_ONLY') {
      return 'Chỉ quản trị viên nhóm mới được gửi tin nhắn';
    }
    return undefined;
  }, [inputDisabled, currentParticipant, activeConversation]);

  // ═══════════════════════════════════════════════════════════════
  // NAVIGATION
  // ═══════════════════════════════════════════════════════════════
  const openConversation = (conv: ChatConversationResponse) => {
    setView('chat');
    setReplyingTo(null);
    setNotice(null);
    void selectConversation(conv);
  };

  const backToList = () => {
    closeConversation();
    setReplyingTo(null);
    setNotice(null);
    setView('list');
  };

  const handleClose = () => {
    setOpen(false);
    setView('list');
    setTab('conversations');
    setSearchTerm('');
    setUserResults([]);
    setReplyingTo(null);
    setNotice(null);
    closeConversation();
  };

  const handleStartChat = async (u: ChatUserSearchResponse) => {
    if (startingId) return;
    setStartingId(u.accountId);
    try {
      await startPrivateConversation(u.accountId);
      setSearchTerm('');
      setUserResults([]);
      setTab('conversations');
      setView('chat');
      setReplyingTo(null);
      setNotice(null);
    } catch {
      /* đã báo trong khung chat */
    } finally {
      setStartingId(null);
    }
  };

  // ═══════════════════════════════════════════════════════════════
  // MESSAGES
  // ═══════════════════════════════════════════════════════════════
  const handleSend = async (payload: SendMessageRequest) => {
    await sendMessage({
      ...payload,
      replyToMessageId: payload.replyToMessageId ?? replyingTo?.id,
    });
    setReplyingTo(null);
  };

  const handleEditMessage = async (id: number, content: string) => {
    try {
      await editMessage(id, content);
    } catch {
      /* đã báo trong khung chat */
    }
  };

  const handleDeleteMessage = async (id: number) => {
    if (!window.confirm('Xoá tin nhắn này?')) return;
    try {
      await deleteMessage(id);
    } catch {
      /* đã báo trong khung chat */
    }
  };

  // ═══════════════════════════════════════════════════════════════
  // CONVERSATION PREFERENCES
  // ═══════════════════════════════════════════════════════════════
  const handlePin = async (conv: ChatConversationResponse) => {
    try {
      await handlePinConversation(conv.id, !conv.isPinned);
    } catch {
      /* đã báo trong khung chat */
    }
  };

  const handleToggleMute = async (conv: ChatConversationResponse) => {
    try {
      await handleMuteConversationByUser(conv.id, !conv.isMutedByUser);
    } catch {
      /* đã báo trong khung chat */
    }
  };

  const handleToggleArchive = async (conv: ChatConversationResponse) => {
    try {
      await handleArchiveConversation(conv.id, !conv.isArchived);
    } catch {
      /* đã báo trong khung chat */
    }
  };

  // ═══════════════════════════════════════════════════════════════
  // MEMBERS
  // ═══════════════════════════════════════════════════════════════
  const handleGrant = async (accountId: number, role: ParticipantRole) => {
    try {
      await handleGrantRole(accountId, role);
      showNotice('Đã cấp quyền ADMIN', 'success');
    } catch {
      /* đã báo trong khung chat */
    }
  };

  const handleRevoke = async (accountId: number) => {
    try {
      await handleRevokeRole(accountId);
      showNotice('Đã hạ xuống thành viên thường', 'success');
    } catch {
      /* đã báo trong khung chat */
    }
  };

  const handleMute = async (accountId: number, duration: MuteDuration) => {
    try {
      await handleMuteMember(
        accountId,
        muteUntilFor(duration),
        MUTE_REASON[duration],
      );
      showNotice(
        duration === 'forever' ? 'Đã mute vĩnh viễn' : `Đã mute ${duration}`,
        'success',
      );
    } catch {
      /* đã báo trong khung chat */
    }
  };

  const handleUnmute = async (accountId: number) => {
    try {
      await handleUnmuteMember(accountId);
      showNotice('Đã bỏ mute', 'success');
    } catch {
      /* đã báo trong khung chat */
    }
  };

  const handleBan = async (accountId: number) => {
    if (!window.confirm('Cấm thành viên này gửi tin nhắn?')) return;
    try {
      await handleBanMember(accountId, 'Vi phạm nội quy');
      showNotice('Đã cấm thành viên', 'success');
    } catch {
      /* đã báo trong khung chat */
    }
  };

  const handleUnban = async (accountId: number) => {
    try {
      await handleUnbanMember(accountId);
      showNotice('Đã bỏ cấm', 'success');
    } catch {
      /* đã báo trong khung chat */
    }
  };

  const handleKick = async (accountId: number) => {
    if (!window.confirm('Xoá thành viên này khỏi nhóm?')) return;
    try {
      await handleRemoveMember(accountId);
      showNotice('Đã xoá khỏi nhóm', 'success');
    } catch {
      /* đã báo trong khung chat */
    }
  };

  const handleTransferOwner = async (accountId: number) => {
    if (
      !window.confirm(
        'Chuyển quyền trưởng nhóm cho thành viên này? Bạn sẽ trở thành ADMIN.',
      )
    ) {
      return;
    }
    try {
      await handleTransferOwnership(accountId);
      showNotice('Đã chuyển quyền trưởng nhóm', 'success');
    } catch {
      /* đã báo trong khung chat */
    }
  };

  const handleStartPrivate = async (accountId: number) => {
    try {
      await startPrivateConversation(accountId);
      setView('chat');
      setReplyingTo(null);
      setTab('conversations');
      setNotice(null);
    } catch {
      /* đã báo trong khung chat */
    }
  };

  const handleAddMembers = async (accountIds: number[]) => {
    await handleAddParticipants(accountIds);
    showNotice('Đã thêm thành viên', 'success');
  };

  if (!isAuthenticated) return null;

  const activeMembersCount = participants.filter(
    (p) => p.chatStatus === 'ACTIVE' || p.chatStatus === 'MUTED',
  ).length;

  const chatSubtitle = isCourseGroup
    ? `Nhóm khóa học · ${activeMembersCount} thành viên`
    : isGroup
      ? `Nhóm chat · ${activeMembersCount} thành viên`
      : 'Trò chuyện riêng';

  const tabClass = (active: boolean) =>
    `flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border-0 text-xs font-medium transition-all ${
      active
        ? 'bg-white text-brand-700 shadow-xs'
        : 'bg-transparent text-slate-600 hover:text-slate-900'
    }`;

  const isSearchingInMain =
    tab === 'conversations' && searchTerm.trim().length > 0;

  // ═══════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="relative inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border-0 bg-transparent text-slate-600 transition-colors hover:bg-slate-100 hover:text-brand-700"
        title="Tin nhắn"
        aria-label="Tin nhắn"
      >
        <FaComments size={18} />
        {totalUnread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold leading-none text-white ring-2 ring-white">
            {totalUnread > 99 ? '99+' : totalUnread}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed bottom-20 right-5 z-[1500] flex h-[560px] w-[400px] max-h-[calc(100vh-104px)] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_24px_48px_-16px_rgba(15,23,42,0.24),0_4px_12px_-2px_rgba(15,23,42,0.06)] animate-chat-in">
          {/* ════════ HEADER ════════ */}
          {view === 'list' && (
            <ChatWindowHeader
              title="Tin nhắn"
              subtitle={`${activeList.length} hội thoại${
                archivedList.length > 0
                  ? ` · ${archivedList.length} lưu trữ`
                  : ''
              }`}
              onClose={handleClose}
            />
          )}

          {view === 'chat' && activeConversation && (
            <ChatWindowHeader
              title={getConversationTitle(activeConversation, currentUserId)}
              subtitle={chatSubtitle}
              showBack
              onBack={backToList}
              onClose={handleClose}
              avatarUrl={getConversationAvatar(
                activeConversation,
                currentUserId,
              )}
              avatarEmoji={getConvIcon(activeConversation)}
              isGroup={isGroup}
              canManage={canManage}
              messagePermission={
                (activeConversation.messagePermission as MessagePermission) ||
                'EVERYONE'
              }
              onShowMembers={() => setView('members')}
              onAddMembers={
                isGroup && !isCourseGroup && canManage
                  ? () => setView('addMembers')
                  : undefined
              }
              onUpdateName={isGroup && canManage ? handleUpdateName : undefined}
              onUpdatePermission={
                isGroup && canManage
                  ? handleUpdateMessagePermission
                  : undefined
              }
            />
          )}

          {view === 'members' && activeConversation && (
            <ChatWindowHeader
              title="Thành viên"
              subtitle={`${activeMembersCount} thành viên`}
              showBack
              onBack={() => setView('chat')}
              onClose={handleClose}
            />
          )}

          {view === 'addMembers' && activeConversation && (
            <ChatWindowHeader
              title="Thêm thành viên"
              subtitle={getConversationTitle(activeConversation, currentUserId)}
              showBack
              onBack={() => setView('members')}
              onClose={handleClose}
            />
          )}

          {view === 'createGroup' && (
            <ChatWindowHeader
              title="Tạo nhóm chat"
              subtitle={
                isInstructor()
                  ? 'Nhóm tùy chọn hoặc nhóm khóa học'
                  : 'Chọn tên và thành viên'
              }
              showBack
              onBack={() => setView('list')}
              onClose={handleClose}
            />
          )}

          {/* ════════ MẤT KẾT NỐI ════════ */}
          {!connected && offline && (
            <div className="flex shrink-0 items-center gap-2 border-b border-amber-200/80 bg-amber-50/90 px-3.5 py-2 text-xs font-medium text-amber-800">
              <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />
              <span className="truncate">
                Mất kết nối realtime — đang kết nối lại...
              </span>
            </div>
          )}

          {/* ════════ THÔNG BÁO NỘI BỘ TRONG PHẠM VI KHUNG CHAT ════════ */}
          {notice && (
            <div
              key={notice.id}
              className={`flex shrink-0 items-center gap-2 border-b px-3.5 py-2 text-xs font-medium ${
                notice.type === 'error'
                  ? 'border-rose-200/80 bg-rose-50/90 text-rose-700'
                  : 'border-emerald-200/80 bg-emerald-50/90 text-emerald-700'
              }`}
            >
              {notice.type === 'error' ? (
                <FaExclamationCircle size={13} className="shrink-0" />
              ) : (
                <FaCheckCircle size={13} className="shrink-0" />
              )}
              <span className="min-w-0 flex-1 truncate" title={notice.text}>
                {notice.text}
              </span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-current opacity-65 transition-opacity hover:opacity-100"
                title="Đóng"
                aria-label="Đóng thông báo"
              >
                <FaTimes size={11} />
              </button>
            </div>
          )}

          {/* ════════ LIST VIEW ════════ */}
          {view === 'list' && (
            <div className="flex min-h-0 flex-1 flex-col bg-white">
              {/* Thanh tab + Nút Tạo nhóm */}
              <div className="flex shrink-0 items-center gap-2 border-b border-slate-100 px-3.5 py-2.5">
                <div className="flex flex-1 items-center gap-1 rounded-xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setTab('conversations')}
                    className={tabClass(tab === 'conversations')}
                  >
                    <FaComments size={11} className="shrink-0" />
                    <span className="truncate">Đoạn chat</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('archived')}
                    className={tabClass(tab === 'archived')}
                  >
                    <FaArchive size={11} className="shrink-0" />
                    <span className="truncate">Lưu trữ</span>
                    {archivedList.length > 0 && (
                      <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-slate-200/90 px-1 text-[10px] font-semibold text-slate-600">
                        {archivedList.length}
                      </span>
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setNotice(null);
                    setView('createGroup');
                  }}
                  className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-brand/25 bg-brand/10 px-3 text-xs font-medium text-brand-700 transition-colors hover:bg-brand/15 active:bg-brand/20"
                  title="Tạo nhóm chat mới"
                >
                  <FaUsers size={12} className="shrink-0" />
                  <span>Tạo nhóm</span>
                </button>
              </div>

              {/* Danh sách hội thoại + ô search dùng chung */}
              <div className="flex min-h-0 flex-1 flex-col">
                <ConversationList
                  conversations={
                    tab === 'archived' ? archivedList : activeList
                  }
                  currentUserId={currentUserId}
                  loading={loading}
                  searchTerm={searchTerm}
                  onSearchChange={setSearchTerm}
                  emptyTitle={
                    tab === 'archived'
                      ? 'Không có hội thoại lưu trữ'
                      : isSearchingInMain
                        ? 'Không có hội thoại khớp từ khoá'
                        : 'Chưa có cuộc trò chuyện nào'
                  }
                  emptyHint={
                    tab === 'archived'
                      ? 'Hội thoại bạn lưu trữ sẽ xuất hiện ở đây'
                      : isSearchingInMain
                        ? 'Xem kết quả người dùng bên dưới hoặc tạo nhóm mới'
                        : 'Nhập tên hoặc email vào ô tìm kiếm để bắt đầu'
                  }
                  emptyActionLabel={
                    tab === 'conversations' && !searchTerm
                      ? '+ Tạo nhóm chat'
                      : undefined
                  }
                  onEmptyAction={() => setView('createGroup')}
                  onOpen={openConversation}
                  onPin={handlePin}
                  onToggleMute={handleToggleMute}
                  onToggleArchive={handleToggleArchive}
                />

                {/* Kết quả tìm người dùng mới ngay dưới ô search của Đoạn chat */}
                {isSearchingInMain && (
                  <div className="max-h-[45%] shrink-0 overflow-y-auto border-t border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5">
                    <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Bắt đầu trò chuyện mới
                    </div>

                    {searchingUsers ? (
                      <div className="py-3 text-center text-xs text-slate-400">
                        Đang tìm người dùng...
                      </div>
                    ) : userResults.length === 0 ? (
                      <div className="py-2.5 text-center text-xs text-slate-400">
                        Không tìm thấy người dùng nào khác
                      </div>
                    ) : (
                      <div className="flex flex-col gap-1.5">
                        {userResults.map((u) => {
                          const displayName =
                            u.fullName || u.email || `User #${u.accountId}`;
                          const isStarting = startingId === u.accountId;
                          return (
                            <button
                              key={u.accountId}
                              type="button"
                              disabled={isStarting}
                              onClick={() => void handleStartChat(u)}
                              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200/70 bg-white px-3 py-2 text-left transition-colors hover:border-brand/30 hover:bg-brand/5 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand/15 text-xs font-semibold text-brand-700">
                                {u.avatarUrl ? (
                                  <img
                                    src={u.avatarUrl}
                                    alt=""
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  displayName.charAt(0).toUpperCase()
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-xs font-semibold text-slate-800">
                                  {displayName}
                                </div>
                                {u.email && (
                                  <div className="truncate text-[11px] text-slate-500">
                                    {u.email}
                                  </div>
                                )}
                              </div>
                              <span className="shrink-0 whitespace-nowrap rounded-lg bg-brand/10 px-2.5 py-1 text-[11px] font-medium text-brand-700">
                                {isStarting ? 'Đang mở...' : 'Nhắn tin'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ════════ CHAT VIEW ════════ */}
          {view === 'chat' && activeConversation && (
            <>
              <ChatMessageList
                messages={messages}
                currentUserId={currentUserId}
                loading={loadingMessages}
                hasMore={hasMoreMessages}
                loadingMore={loadingMore}
                onLoadMore={loadOlderMessages}
                showSender={isGroup}
                canModerate={canManage}
                canEdit={!inputDisabled}
                participants={participants}
                readReceipts={readReceipts}
                onReply={setReplyingTo}
                onEdit={handleEditMessage}
                onDelete={handleDeleteMessage}
              />
              <ChatMessageInput
                onSend={handleSend}
                disabled={inputDisabled}
                disabledReason={inputDisabledReason}
                replyingTo={replyingTo}
                onCancelReply={() => setReplyingTo(null)}
              />
            </>
          )}

          {/* ════════ MEMBERS VIEW ════════ */}
          {view === 'members' && activeConversation && (
            <MembersView
              participants={participants}
              currentUserId={currentUserId}
              isGroup={isGroup}
              canManage={canManage}
              isOwner={isOwner}
              onGrantRole={handleGrant}
              onRevokeRole={handleRevoke}
              onMute={handleMute}
              onUnmute={handleUnmute}
              onBan={handleBan}
              onUnban={handleUnban}
              onKick={handleKick}
              onTransferOwner={handleTransferOwner}
              onStartPrivateChat={handleStartPrivate}
              onAddMembers={() => setView('addMembers')}
            />
          )}

          {/* ════════ ADD MEMBERS VIEW ════════ */}
          {view === 'addMembers' && activeConversation && (
            <AddMembersView
              participants={participants}
              onAdd={handleAddMembers}
              onDone={() => setView('members')}
            />
          )}

          {/* ════════ CREATE GROUP VIEW ════════ */}
          {view === 'createGroup' && (
            <CreateGroupView
              onCreate={createGroupConversation}
              onCreateCourseGroup={openCourseGroupConversation}
              existingConversations={conversations}
              onCreated={() => {
                setTab('conversations');
                setView('chat');
                setReplyingTo(null);
                setNotice(null);
              }}
            />
          )}
        </div>
      )}
    </>
  );
};

export default ChatWidget;