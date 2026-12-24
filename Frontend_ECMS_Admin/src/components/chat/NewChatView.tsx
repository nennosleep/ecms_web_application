// src/components/chat/NewChatView.tsx
import { useEffect, useState } from 'react';
import {
  FaComments,
  FaSearch,
  FaSpinner,
  FaUserPlus,
  FaUsers,
} from 'react-icons/fa';
import { chatApi } from '@/services/api/chat';
import type { ChatUserSearchResponse } from '@/services/types/chat';

interface Props {
  onStartChat: (user: ChatUserSearchResponse) => void;
  onCreateGroup: () => void;
  /** accountId đang được mở hội thoại */
  startingId?: number | null;
}

interface SearchState {
  keyword: string;
  loading: boolean;
  users: ChatUserSearchResponse[];
}

/**
- Tab "Mới": tìm người dùng để nhắn tin riêng hoặc tạo nhóm chat.
- BE: GET /api/chat/users/search + POST /api/chat/private/{targetAccountId}
 */
const NewChatView = ({
  onStartChat,
  onCreateGroup,
  startingId = null,
}: Props) => {
  const [keyword, setKeyword] = useState('');
  const [search, setSearch] = useState<SearchState>({
    keyword: '',
    loading: false,
    users: [],
  });

  useEffect(() => {
    const kw = keyword.trim();
    if (kw.length < 2) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      if (cancelled) return;
      setSearch((prev) => ({ ...prev, keyword: kw, loading: true }));
      try {
        const res = await chatApi.searchUsers(kw);
        if (!cancelled) {
          setSearch({
            keyword: kw,
            loading: false,
            users: Array.isArray(res) ? res : [],
          });
        }
      } catch {
        if (!cancelled) setSearch({ keyword: kw, loading: false, users: [] });
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [keyword]);

  const kw = keyword.trim();
  const isActive = kw.length >= 2;
  const isFresh = isActive && search.keyword === kw;
  const loading = isActive && (search.loading || !isFresh);
  const users = isFresh ? search.users : [];

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-white">
      <div className="flex shrink-0 flex-col gap-2.5 border-b border-slate-100 px-3.5 py-2.5">
        <button
          type="button"
          onClick={onCreateGroup}
          className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-0 bg-blue-600 px-3.5 text-xs font-medium text-white shadow-2xs transition-colors hover:bg-blue-700"
        >
          <FaUsers size={12} className="shrink-0" />
          <span>Tạo nhóm chat mới</span>
        </button>
        <div className="relative">
          <FaSearch
            size={12}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Tìm người dùng (tên, email...)"
            autoFocus
            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/90 pl-8 pr-3 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/20"
          />
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3.5 py-2.5">
        {!isActive ? (
          <div className="flex h-full flex-col items-center justify-center gap-1.5 px-6 py-8 text-center">
            <FaUserPlus className="mb-1 text-[28px] text-slate-300" />
            <div className="text-xs font-semibold text-slate-600">
              Tìm kiếm người dùng
            </div>
            <div className="text-[11px] text-slate-400">
              Nhập ít nhất 2 ký tự để bắt đầu
            </div>
          </div>
        ) : loading ? (
          <div className="flex h-full items-center justify-center p-6 text-blue-600">
            <FaSpinner className="animate-spin" size={22} />
          </div>
        ) : users.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-1.5 px-6 py-8 text-center">
            <FaSearch className="mb-1 text-[28px] text-slate-300" />
            <div className="text-xs font-semibold text-slate-600">
              Không tìm thấy người dùng
            </div>
            <div className="text-[11px] text-slate-400">
              Thử tìm với từ khoá khác
            </div>
          </div>
        ) : (
          users.map((u) => {
            const displayName =
              u.fullName || u.email || `User #${u.accountId}`;
            const isStarting = startingId === u.accountId;

            return (
              <div
                key={u.accountId}
                className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-200/80 bg-white p-2.5 transition-colors hover:border-blue-200 hover:bg-blue-50/30"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-100 text-xs font-semibold text-blue-700 ring-1 ring-blue-200/70">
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
                  <div
                    className="truncate text-xs font-semibold leading-4 text-slate-800"
                    title={displayName}
                  >
                    {displayName}
                  </div>
                  {u.email && (
                    <div
                      className="mt-0.5 truncate text-[11px] leading-4 text-slate-400"
                      title={u.email}
                    >
                      {u.email}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onStartChat(u)}
                  disabled={isStarting}
                  className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-blue-200 bg-blue-50/80 px-2.5 text-[11px] font-medium text-blue-700 transition-colors hover:border-blue-600 hover:bg-blue-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isStarting ? (
                    <FaSpinner className="animate-spin" size={10} />
                  ) : (
                    <>
                      <FaComments size={11} className="shrink-0" />
                      <span>Nhắn tin</span>
                    </>
                  )}
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default NewChatView;