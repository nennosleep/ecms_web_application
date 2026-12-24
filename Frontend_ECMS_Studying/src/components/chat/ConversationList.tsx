// src/components/chat/ConversationList.tsx
import { useState } from 'react';
import type { MouseEvent } from 'react';
import {
  FaArchive,
  FaBellSlash,
  FaComments,
  FaEllipsisV,
  FaSearch,
  FaSpinner,
  FaThumbtack,
  FaUndo,
} from 'react-icons/fa';
import type { ChatConversationResponse } from '@/services/types/chat';
import {
  anchorMenu,
  formatRelative,
  getConvIcon,
  getConversationAvatar,
  getConversationTitle,
} from './chatHelpers';

interface Props {
  conversations: ChatConversationResponse[];
  currentUserId?: number;
  loading: boolean;
  searchTerm: string;
  onSearchChange: (value: string) => void;
  emptyTitle: string;
  emptyHint?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  onOpen: (conversation: ChatConversationResponse) => void;
  onPin: (conversation: ChatConversationResponse) => void;
  onToggleMute: (conversation: ChatConversationResponse) => void;
  onToggleArchive: (conversation: ChatConversationResponse) => void;
}

const menuItem =
  'flex w-full cursor-pointer items-center gap-2.5 rounded-lg border-0 bg-transparent px-2.5 py-2 text-left ' +
  'text-xs font-medium text-slate-700 transition-colors hover:bg-blue-50 hover:text-blue-700';

const ConversationList = ({
  conversations,
  currentUserId,
  loading,
  searchTerm,
  onSearchChange,
  emptyTitle,
  emptyHint,
  emptyActionLabel,
  onEmptyAction,
  onOpen,
  onPin,
  onToggleMute,
  onToggleArchive,
}: Props) => {
  const [menu, setMenu] = useState<{
    id: number;
    top: number;
    left: number;
  } | null>(null);

  const openMenu = (e: MouseEvent<HTMLButtonElement>, id: number) => {
    e.stopPropagation();
    if (menu?.id === id) {
      setMenu(null);
      return;
    }
    setMenu({ id, ...anchorMenu(e.currentTarget, 188, 152) });
  };

  const current = conversations.find((c) => c.id === menu?.id) ?? null;

  return (
    <>
      <div className="relative shrink-0 bg-white px-3.5 py-2.5">
        <FaSearch
          size={12}
          className="pointer-events-none absolute left-[26px] top-1/2 -translate-y-1/2 text-slate-400"
        />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Tìm kiếm hội thoại..."
          className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/90 pl-8 pr-3 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/20"
        />
      </div>

      <div
        className="min-h-0 flex-1 overflow-y-auto border-t border-slate-100 bg-white"
        onScroll={() => setMenu(null)}
      >
        {loading && conversations.length === 0 ? (
          <div className="flex h-full items-center justify-center p-6 text-blue-600">
            <FaSpinner className="animate-spin" size={22} />
          </div>
        ) : conversations.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-1.5 px-6 py-8 text-center">
            <FaComments className="mb-1 text-[28px] text-slate-300" />
            <div className="text-xs font-semibold text-slate-600">
              {emptyTitle}
            </div>
            {emptyHint && (
              <div className="text-[11px] leading-4 text-slate-400">
                {emptyHint}
              </div>
            )}
            {emptyActionLabel && onEmptyAction && (
              <button
                type="button"
                onClick={onEmptyAction}
                className="mt-2 cursor-pointer rounded-lg border-0 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 transition-colors hover:bg-blue-100 hover:text-blue-800"
              >
                {emptyActionLabel}
              </button>
            )}
          </div>
        ) : (
          conversations.map((conv) => {
            const unread = conv.unreadCount || 0;
            const title = getConversationTitle(conv, currentUserId);
            const avatar = getConversationAvatar(conv, currentUserId);
            const memberCount =
              (
                conv as ChatConversationResponse & {
                  participantCount?: number;
                  participants?: unknown[];
                }
              ).participantCount ??
              (conv as { participants?: unknown[] }).participants?.length;

            return (
              <div
                key={conv.id}
                role="button"
                tabIndex={0}
                onClick={() => onOpen(conv)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpen(conv);
                  }
                }}
                className={`group relative flex min-h-16 w-full cursor-pointer items-center gap-3 border-b border-slate-100 px-3.5 py-2.5 text-left transition-colors ${
                  unread > 0
                    ? 'bg-blue-50/60 hover:bg-blue-50'
                    : 'hover:bg-slate-50'
                } ${menu?.id === conv.id ? 'is-menu-open bg-slate-50' : ''}`}
              >
                <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-100 text-sm font-semibold text-blue-700 ring-1 ring-blue-200/70">
                  {avatar ? (
                    <img
                      src={avatar}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    getConvIcon(conv)
                  )}
                  {conv.isPinned && (
                    <span className="absolute -bottom-0.5 -right-0.5 text-[10px] leading-none">
                      📌
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1 pr-4">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className="truncate text-[13px] font-semibold leading-[18px] text-slate-800"
                      title={title}
                    >
                      {title}
                    </span>
                    {conv.isMutedByUser && (
                      <span className="shrink-0 text-[10px] leading-none">
                        🔕
                      </span>
                    )}
                    {conv.conversationType === 'GROUP' &&
                      typeof memberCount === 'number' &&
                      memberCount > 0 && (
                        <span className="shrink-0 whitespace-nowrap text-[11px] font-medium text-slate-400">
                          ({memberCount})
                        </span>
                      )}
                  </div>
                  <div
                    className={`mt-0.5 truncate text-xs leading-4 ${
                      unread > 0
                        ? 'font-medium text-slate-700'
                        : 'text-slate-400'
                    }`}
                  >
                    {conv.lastMessagePreview || 'Chưa có tin nhắn'}
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <span className="whitespace-nowrap text-[10.5px] leading-none text-slate-400 transition-opacity group-hover:opacity-0">
                    {formatRelative(conv.lastMessageAt)}
                  </span>
                  {unread > 0 && (
                    <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-blue-600 px-1.5 text-[10px] font-semibold leading-none text-white">
                      {unread > 99 ? '99+' : unread}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={(e) => openMenu(e, conv.id)}
                  className={`absolute right-2.5 top-2 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg border border-slate-200/90 bg-white text-slate-500 shadow-2xs transition-opacity hover:border-blue-200 hover:text-blue-700 focus-visible:opacity-100 ${
                    menu?.id === conv.id
                      ? 'opacity-100'
                      : 'opacity-0 group-hover:opacity-100'
                  }`}
                  title="Tuỳ chọn hội thoại"
                  aria-label={`Tuỳ chọn hội thoại ${title}`}
                >
                  <FaEllipsisV size={10} />
                </button>
              </div>
            );
          })
        )}
      </div>

      {menu && current && (
        <>
          <div
            className="fixed inset-0 z-[1250]"
            onClick={() => setMenu(null)}
          />
          <div
            className="fixed z-[1300] min-w-[188px] rounded-xl border border-slate-200/90 bg-white p-1.5 shadow-[0_14px_30px_-10px_rgba(15,23,42,0.22),0_2px_6px_rgba(15,23,42,0.06)]"
            style={{ top: menu.top, left: menu.left }}
          >
            <button
              type="button"
              onClick={() => {
                setMenu(null);
                onPin(current);
              }}
              className={menuItem}
            >
              <FaThumbtack size={11} className="shrink-0 text-blue-600" />
              <span>
                {current.isPinned ? 'Bỏ ghim hội thoại' : 'Ghim hội thoại'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenu(null);
                onToggleMute(current);
              }}
              className={menuItem}
            >
              <FaBellSlash size={11} className="shrink-0 text-slate-500" />
              <span>
                {current.isMutedByUser ? 'Bật thông báo' : 'Tắt thông báo'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenu(null);
                onToggleArchive(current);
              }}
              className={menuItem}
            >
              {current.isArchived ? (
                <>
                  <FaUndo size={11} className="shrink-0 text-blue-600" />
                  <span>Bỏ lưu trữ</span>
                </>
              ) : (
                <>
                  <FaArchive size={11} className="shrink-0 text-slate-500" />
                  <span>Lưu trữ hội thoại</span>
                </>
              )}
            </button>
          </div>
        </>
      )}
    </>
  );
};

export default ConversationList;