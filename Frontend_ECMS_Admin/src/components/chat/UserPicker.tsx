// src/components/chat/UserPicker.tsx
import { useEffect, useMemo, useState } from 'react';
import { FaCheck, FaSearch, FaSpinner, FaUserPlus } from 'react-icons/fa';
import { chatApi } from '@/services/api/chat';
import type { ChatUserSearchResponse } from '@/services/types/chat';

interface Props {
  /** accountId đang được chọn */
  selectedIds: number[];
  onToggle: (user: ChatUserSearchResponse) => void;
  /** accountId bị loại khỏi danh sách (đã ở trong nhóm) */
  excludeIds?: number[];
  /** Số ký tự tối thiểu trước khi gọi API (BE yêu cầu >= 2) */
  minChars?: number;
  autoFocus?: boolean;
  placeholder?: string;
  emptyHint?: string;
  /** Nội dung gợi ý khi chưa nhập từ khoá */
  idleHint?: string;
}

interface SearchState {
  keyword: string;
  loading: boolean;
  users: ChatUserSearchResponse[];
}

/**
- Ô tìm kiếm + danh sách người dùng để chọn (dùng cho Tạo nhóm / Thêm thành viên).
- BE: GET /api/chat/users/search?keyword=
 */
const UserPicker = ({
  selectedIds,
  onToggle,
  excludeIds = [],
  minChars = 2,
  autoFocus = false,
  placeholder = 'Tìm người dùng...',
  emptyHint = 'Không tìm thấy người dùng',
  idleHint = 'Nhập ít nhất 2 ký tự để tìm kiếm',
}: Props) => {
  const [keyword, setKeyword] = useState('');
  const [search, setSearch] = useState<SearchState>({
    keyword: '',
    loading: false,
    users: [],
  });

  const excluded = useMemo(() => new Set(excludeIds), [excludeIds]);

  useEffect(() => {
    const kw = keyword.trim();
    if (kw.length < minChars) return;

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
  }, [keyword, minChars]);

  const kw = keyword.trim();
  const isActive = kw.length >= minChars;
  const isFresh = isActive && search.keyword === kw;
  const loading = isActive && (search.loading || !isFresh);
  const users = isFresh ? search.users : [];
  const visible = users.filter((u) => !excluded.has(u.accountId));

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-white">
      <div className="relative shrink-0 px-3.5 py-2.5">
        <FaSearch
          size={12}
          className="pointer-events-none absolute left-[26px] top-1/2 -translate-y-1/2 text-slate-400"
        />
        <input
          type="text"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder={placeholder}
          autoFocus={autoFocus}
          className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/90 pl-8 pr-3 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/20"
        />
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3.5 pb-3 pt-0.5">
        {!isActive ? (
          <div className="flex h-full flex-col items-center justify-center gap-1.5 px-6 py-8 text-center">
            <FaUserPlus className="mb-1 text-[28px] text-slate-300" />
            <div className="text-xs font-semibold text-slate-600">
              Tìm người dùng
            </div>
            <div className="text-[11px] text-slate-400">{idleHint}</div>
          </div>
        ) : loading ? (
          <div className="flex h-full items-center justify-center p-6 text-blue-600">
            <FaSpinner className="animate-spin" size={20} />
          </div>
        ) : visible.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-1.5 px-6 py-8 text-center">
            <FaSearch className="mb-1 text-[28px] text-slate-300" />
            <div className="text-xs font-semibold text-slate-600">
              {emptyHint}
            </div>
          </div>
        ) : (
          visible.map((u) => {
            const active = selectedIds.includes(u.accountId);
            const displayName =
              u.fullName || u.email || u.phone || `User #${u.accountId}`;
            const subText = u.email || u.phone || '';

            return (
              <button
                type="button"
                key={u.accountId}
                onClick={() => onToggle(u)}
                aria-pressed={active}
                className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl border p-2.5 text-left transition-colors ${
                  active
                    ? 'border-blue-500 bg-blue-50/70 hover:bg-blue-50'
                    : 'border-slate-200/80 bg-white hover:border-blue-200 hover:bg-slate-50'
                }`}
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
                  {subText && (
                    <div
                      className="mt-0.5 truncate text-[11px] leading-4 text-slate-400"
                      title={subText}
                    >
                      {subText}
                    </div>
                  )}
                </div>
                <span
                  className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border transition-colors ${
                    active
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-300 bg-white text-transparent'
                  }`}
                >
                  <FaCheck size={8} />
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

export default UserPicker;