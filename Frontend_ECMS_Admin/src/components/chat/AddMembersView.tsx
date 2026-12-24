// src/components/chat/AddMembersView.tsx
import { useMemo, useState } from 'react';
import { FaSpinner, FaTimes, FaUserPlus } from 'react-icons/fa';
import type {
  ChatParticipantResponse,
  ChatUserSearchResponse,
} from '../../services/types/chat';
import UserPicker from './UserPicker';

interface Props {
  /** Nhóm hiện tại — dùng để loại các thành viên đang hoạt động */
  participants: ChatParticipantResponse[];
  /** Gọi inviteParticipants(conversationId, accountIds) */
  onAdd: (accountIds: number[]) => Promise<void>;
  /** Quay lại danh sách thành viên */
  onDone: () => void;
}

/**
 * View thêm thành viên vào nhóm.
 * BE: POST /api/chat/conversations/{id}/participants { accountIds }
 * (chỉ OWNER/ADMIN, không áp dụng cho PRIVATE hoặc nhóm khóa học)
 */
const AddMembersView = ({ participants, onAdd, onDone }: Props) => {
  const [selected, setSelected] = useState<ChatUserSearchResponse[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Chỉ loại những người đang ACTIVE hoặc MUTED; người LEFT / BANNED vẫn cho phép mời lại
  const existingActiveIds = useMemo(
    () =>
      participants
        .filter((p) => p.chatStatus === 'ACTIVE' || p.chatStatus === 'MUTED')
        .map((p) => p.account?.accountId)
        .filter((id): id is number => typeof id === 'number'),
    [participants],
  );

  const activeMembersCount = existingActiveIds.length;
  const selectedIds = useMemo(
    () => selected.map((u) => u.accountId),
    [selected],
  );

  const toggle = (u: ChatUserSearchResponse) => {
    setError(null);
    setSelected((prev) =>
      prev.some((x) => x.accountId === u.accountId)
        ? prev.filter((x) => x.accountId !== u.accountId)
        : [...prev, u],
    );
  };

  const handleSubmit = async () => {
    if (selectedIds.length === 0) {
      setError('Vui lòng chọn ít nhất 1 người');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onAdd(selectedIds);
      setSelected([]);
      onDone();
    } catch (err) {
      const e = err as {
        response?: { data?: { message?: string } };
        message?: string;
      };
      setError(
        e?.response?.data?.message ||
          e?.message ||
          'Không thể thêm thành viên',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-white">
      {selected.length > 0 && (
        <div className="shrink-0 border-b border-slate-100 bg-slate-50/50 px-3.5 py-2.5">
          <div className="flex max-h-20 flex-wrap items-center gap-1.5 overflow-y-auto">
            <span className="shrink-0 whitespace-nowrap text-[11px] font-medium text-slate-500">
              Đã chọn ({selected.length}):
            </span>
            {selected.map((u) => {
              const label = u.fullName || u.email || `User #${u.accountId}`;
              return (
                <span
                  key={u.accountId}
                  className="inline-flex h-6 items-center gap-1 rounded-full bg-brand/10 pl-2.5 pr-1 text-[11px] font-medium text-brand-700"
                >
                  <span className="max-w-[128px] truncate" title={label}>
                    {label}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSelected((prev) =>
                        prev.filter((x) => x.accountId !== u.accountId),
                      )
                    }
                    className="inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-brand-700 transition-colors hover:bg-brand/20"
                    title="Bỏ chọn"
                    aria-label={`Bỏ chọn ${label}`}
                  >
                    <FaTimes size={8} />
                  </button>
                </span>
              );
            })}
          </div>
        </div>
      )}

      <UserPicker
        selectedIds={selectedIds}
        onToggle={toggle}
        excludeIds={existingActiveIds}
        autoFocus
        placeholder="Tìm người để thêm vào nhóm..."
        emptyHint="Không còn người phù hợp để thêm"
        idleHint="Nhập ít nhất 2 ký tự để tìm người dùng"
      />

      <div className="shrink-0 border-t border-slate-200/80 bg-white px-3.5 py-2.5">
        {error && (
          <div className="mb-2 break-words text-xs font-medium text-rose-600">
            {error}
          </div>
        )}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting || selectedIds.length === 0}
            className="inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-0 bg-brand px-3 text-xs font-medium text-white shadow-xs transition-colors hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {submitting ? (
              <FaSpinner className="animate-spin" size={12} />
            ) : (
              <FaUserPlus size={12} />
            )}
            <span className="truncate">Thêm vào nhóm</span>
          </button>
          <span className="shrink-0 whitespace-nowrap text-[11px] text-slate-500">
            Nhóm có {activeMembersCount} người
          </span>
        </div>
      </div>
    </div>
  );
};

export default AddMembersView;