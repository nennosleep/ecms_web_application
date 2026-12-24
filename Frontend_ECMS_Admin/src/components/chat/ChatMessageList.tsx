// src/components/chat/ChatMessageList.tsx
import { useEffect, useMemo, useRef } from 'react';
import { FaArrowUp, FaComments, FaSpinner } from 'react-icons/fa';
import MessageBubble from './MessageBubble';
import { dayKey, formatDayLabel } from './chatHelpers';
import type {
  ChatMessageResponse,
  ChatParticipantResponse,
} from '../../services/types/chat';

interface Props {
  messages: ChatMessageResponse[];
  currentUserId?: number;
  loading?: boolean;
  /** Còn tin nhắn cũ hơn để tải */
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => Promise<void> | void;
  /** Hiện tên người gửi (chat nhóm) */
  showSender?: boolean;
  /** Cho phép xoá tin của người khác (OWNER/ADMIN nhóm) */
  canModerate?: boolean;
  /** Cho phép sửa tin của mình (theo quyền gửi tin của hội thoại) */
  canEdit?: boolean;
  participants?: ChatParticipantResponse[];
  /** accountId → lastReadMessageId nhận qua WebSocket */
  readReceipts?: Record<number, number | null>;
  onReply?: (message: ChatMessageResponse) => void;
  onEdit?: (id: number, content: string) => void;
  onDelete?: (id: number) => void;
}

const ChatMessageList = ({
  messages,
  currentUserId,
  loading = false,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
  showSender = true,
  canModerate = false,
  canEdit = true,
  participants = [],
  readReceipts = {},
  onReply,
  onEdit,
  onDelete,
}: Props) => {
  const listRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const prevLastIdRef = useRef<number | null>(null);

  const lastMessageId =
    messages.length > 0 ? messages[messages.length - 1].id : null;

  // Chỉ scroll khi có tin nhắn mới ở cuối (không scroll khi prepend tin cũ)
  useEffect(() => {
    if (lastMessageId == null) {
      prevLastIdRef.current = null;
      return;
    }
    const isInitialLoad = prevLastIdRef.current === null;
    prevLastIdRef.current = lastMessageId;

    endRef.current?.scrollIntoView({
      behavior: isInitialLoad ? 'auto' : 'smooth',
      block: 'end',
    });
  }, [lastMessageId]);

  // Mốc "đã đọc" của từng thành viên đang hoạt động khác
  const readMarks = useMemo(
    () =>
      participants
        .filter(
          (p) =>
            (p.chatStatus === 'ACTIVE' || p.chatStatus === 'MUTED') &&
            p.account?.accountId != null &&
            p.account.accountId !== currentUserId,
        )
        .map((p) => {
          const accId = p.account!.accountId;
          const wsMark = readReceipts[accId];
          const mark = wsMark !== undefined ? wsMark : p.lastReadMessageId;
          return typeof mark === 'number' ? mark : 0;
        })
        .filter((mark) => mark > 0),
    [participants, readReceipts, currentUserId],
  );

  const countReaders = (messageId: number) =>
    readMarks.reduce(
      (count, mark) => (mark >= messageId ? count + 1 : count),
      0,
    );

  const handleLoadMore = async () => {
    if (!onLoadMore || loadingMore) return;
    const el = listRef.current;
    const prevHeight = el?.scrollHeight ?? 0;
    const prevTop = el?.scrollTop ?? 0;
    await onLoadMore();
    // Giữ nguyên vị trí đọc sau khi chèn tin cũ lên đầu
    requestAnimationFrame(() => {
      if (!el) return;
      el.scrollTop = prevTop + (el.scrollHeight - prevHeight);
    });
  };

  if (loading && messages.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center bg-slate-50/80 p-6 text-brand-700">
        <FaSpinner className="animate-spin" size={22} />
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-1.5 bg-slate-50/80 px-6 py-8 text-center">
        <FaComments className="mb-1 text-[28px] text-slate-300" />
        <div className="text-xs font-semibold text-slate-600">
          Chưa có tin nhắn nào
        </div>
        <div className="text-[11px] text-slate-400">
          Hãy gửi tin nhắn đầu tiên để bắt đầu cuộc trò chuyện
        </div>
      </div>
    );
  }

  return (
    <div
      ref={listRef}
      className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto bg-slate-50/80 px-3.5 py-3"
    >
      {(hasMore || loadingMore) && (
        <button
          type="button"
          onClick={handleLoadMore}
          disabled={loadingMore}
          className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 self-center rounded-full border border-slate-200/90 bg-white px-3 text-[11px] font-medium text-slate-600 shadow-2xs transition-colors hover:border-brand/40 hover:bg-slate-50 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loadingMore ? (
            <FaSpinner className="animate-spin" size={10} />
          ) : (
            <FaArrowUp size={10} />
          )}
          <span>Tải tin nhắn cũ hơn</span>
        </button>
      )}

      {messages.map((m, index) => {
        const prev = index > 0 ? messages[index - 1] : null;
        const showDay = dayKey(prev?.createdAt) !== dayKey(m.createdAt);
        const isMine =
          m.messageType !== 'SYSTEM' &&
          m.sender?.accountId != null &&
          m.sender.accountId === currentUserId;

        return (
          <div key={m.id} className="flex flex-col gap-2.5">
            {showDay && (
              <div className="my-0.5 self-center rounded-full bg-slate-200/75 px-3 py-1 text-[11px] font-medium leading-none text-slate-500">
                {formatDayLabel(m.createdAt)}
              </div>
            )}
            <MessageBubble
              message={m}
              isMine={isMine}
              showSender={showSender}
              canEdit={
                isMine &&
                canEdit &&
                !m.isDeleted &&
                m.messageType === 'TEXT'
              }
              canDelete={
                !m.isDeleted &&
                m.messageType !== 'SYSTEM' &&
                (isMine || canModerate)
              }
              readBy={isMine ? countReaders(m.id) : 0}
              onReply={onReply}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          </div>
        );
      })}
      <div ref={endRef} />
    </div>
  );
};

export default ChatMessageList;