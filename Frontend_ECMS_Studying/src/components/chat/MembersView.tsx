// src/components/chat/MembersView.tsx
import { useMemo, useState } from 'react';
import type { MouseEvent } from 'react';
import {
  FaArrowUp,
  FaBan,
  FaCheck,
  FaComments,
  FaCrown,
  FaEllipsisV,
  FaMicrophoneSlash,
  FaSearch,
  FaTrash,
  FaUserMinus,
  FaUserPlus,
  FaUserShield,
  FaUsers,
} from 'react-icons/fa';
import type {
  ChatParticipantResponse,
  ParticipantRole,
} from '@/services/types/chat';
import { anchorMenu } from './chatHelpers';

export type MuteDuration = '1h' | '24h' | 'forever';

interface Props {
  participants: ChatParticipantResponse[];
  currentUserId?: number;
  isGroup: boolean;
  canManage: boolean;
  isOwner: boolean;
  onGrantRole: (accountId: number, role: ParticipantRole) => void;
  onRevokeRole: (accountId: number) => void;
  onMute: (accountId: number, duration: MuteDuration) => void;
  onUnmute: (accountId: number) => void;
  onBan: (accountId: number) => void;
  onUnban: (accountId: number) => void;
  onKick: (accountId: number) => void;
  onTransferOwner: (accountId: number) => void;
  onStartPrivateChat: (accountId: number) => void;
  onAddMembers?: () => void;
}

const roleLabel: Record<ParticipantRole, string> = {
  OWNER: 'Trưởng nhóm',
  ADMIN: 'Quản trị',
  MEMBER: 'Thành viên',
};

const roleTagClass: Record<ParticipantRole, string> = {
  OWNER: 'bg-amber-100 text-amber-800',
  ADMIN: 'bg-blue-100 text-blue-700',
  MEMBER: 'bg-slate-100 text-slate-600',
};

const formatMutedUntil = (until?: string | null) => {
  if (!until) return 'vĩnh viễn';
  const d = new Date(until);
  if (Number.isNaN(d.getTime())) return 'vĩnh viễn';
  return d.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
  });
};

const tag =
  'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium leading-none whitespace-nowrap';
const menuItem =
  'flex w-full cursor-pointer items-center gap-2.5 rounded-lg border-0 bg-transparent px-2.5 py-2 text-left text-xs font-medium transition-colors';

const MembersView = ({
  participants,
  currentUserId,
  isGroup,
  canManage,
  isOwner,
  onGrantRole,
  onRevokeRole,
  onMute,
  onUnmute,
  onBan,
  onUnban,
  onKick,
  onTransferOwner,
  onStartPrivateChat,
  onAddMembers,
}: Props) => {
  const [menu, setMenu] = useState<{
    id: number;
    top: number;
    left: number;
  } | null>(null);
  const [keyword, setKeyword] = useState('');

  const activeParticipants = useMemo(
    () => participants.filter((p) => p.chatStatus !== 'LEFT'),
    [participants],
  );

  const filtered = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    const order: Record<string, number> = { OWNER: 0, ADMIN: 1, MEMBER: 2 };
    const sorted = [...activeParticipants].sort(
      (a, b) =>
        (order[a.roleInConversation] ?? 9) - (order[b.roleInConversation] ?? 9),
    );
    if (!kw) return sorted;
    return sorted.filter((p) =>
      `${p.account?.fullName || ''} ${p.account?.email || ''}`
        .toLowerCase()
        .includes(kw),
    );
  }, [activeParticipants, keyword]);

  const target =
    filtered.find((p) => p.account?.accountId === menu?.id) ?? null;
  const targetAccId = target?.account?.accountId;

  /** Được thao tác trên người này (không phải mình, không phải OWNER trừ khi mình là OWNER) */
  const actionable =
    target && targetAccId != null
      ? targetAccId !== currentUserId &&
        (target.roleInConversation !== 'OWNER' || isOwner)
      : false;

  const openMenu = (e: MouseEvent<HTMLButtonElement>, accountId: number) => {
    if (menu?.id === accountId) {
      setMenu(null);
      return;
    }
    setMenu({ id: accountId, ...anchorMenu(e.currentTarget, 200, 292) });
  };

  const close = () => setMenu(null);

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-white">
      <div className="shrink-0 border-b border-slate-100 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <FaSearch
              size={12}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Tìm thành viên..."
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/90 pl-8 pr-3 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
          {isGroup && canManage && onAddMembers && (
            <button
              type="button"
              onClick={onAddMembers}
              className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border-0 bg-blue-600 px-3 text-xs font-medium text-white shadow-2xs transition-colors hover:bg-blue-700"
            >
              <FaUserPlus size={11} />
              <span>Thêm</span>
            </button>
          )}
        </div>
        <div className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
          <FaUsers size={10} className="shrink-0 text-blue-600" />
          <span>
            {activeParticipants.length} thành viên
            {!isGroup ? ' · trò chuyện riêng' : ''}
          </span>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto" onScroll={close}>
        {filtered.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-1.5 px-6 py-8 text-center">
            <FaUsers className="mb-1 text-[28px] text-slate-300" />
            <div className="text-xs font-semibold text-slate-600">
              Không tìm thấy thành viên
            </div>
          </div>
        ) : (
          filtered.map((p) => {
            const accId = p.account?.accountId;
            const isSelf = accId != null && accId === currentUserId;
            const fullName = p.account?.fullName;
            const email = p.account?.email;
            const avatarUrl = p.account?.avatarUrl;
            const displayName =
              fullName ||
              email ||
              (accId != null ? `User #${accId}` : 'Thành viên');

            return (
              <div
                key={accId ?? p.id}
                className="flex items-center gap-3 border-b border-slate-100 px-3.5 py-2.5 transition-colors hover:bg-slate-50"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-100 text-xs font-semibold text-blue-700 ring-1 ring-blue-200/70">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    displayName.charAt(0).toUpperCase()
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className="truncate text-[13px] font-semibold leading-[18px] text-slate-800"
                      title={displayName}
                    >
                      {displayName}
                    </span>
                    {p.roleInConversation === 'OWNER' && (
                      <FaCrown
                        size={11}
                        className="shrink-0 text-amber-500"
                        title="Trưởng nhóm"
                      />
                    )}
                    {isSelf && (
                      <span className="shrink-0 whitespace-nowrap text-[10.5px] font-medium text-slate-400">
                        (Bạn)
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex min-w-0 items-center gap-1.5">
                    <span
                      className={`${tag} shrink-0 ${roleTagClass[p.roleInConversation]}`}
                    >
                      {roleLabel[p.roleInConversation] || p.roleInConversation}
                    </span>
                    {p.chatStatus === 'MUTED' && (
                      <span
                        className={`${tag} shrink-0 bg-amber-100 text-amber-800`}
                      >
                        Mute · {formatMutedUntil(p.mutedUntil)}
                      </span>
                    )}
                    {p.chatStatus === 'BANNED' && (
                      <span
                        className={`${tag} shrink-0 bg-rose-100 text-rose-700`}
                      >
                        Banned
                      </span>
                    )}
                    {p.chatStatus === 'ACTIVE' && email && (
                      <span className="truncate text-[11px] text-slate-400">
                        {email}
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => accId != null && openMenu(e, accId)}
                  disabled={isSelf || accId == null}
                  className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border bg-transparent transition-colors ${
                    isSelf || accId == null
                      ? 'cursor-default border-transparent text-transparent'
                      : menu?.id === accId
                        ? 'cursor-pointer border-blue-200 bg-blue-50 text-blue-700'
                        : 'cursor-pointer border-transparent text-slate-400 hover:border-slate-200 hover:bg-white hover:text-blue-700'
                  }`}
                  title={isSelf ? undefined : 'Tuỳ chọn thành viên'}
                  aria-label={
                    isSelf ? undefined : `Tuỳ chọn thành viên ${displayName}`
                  }
                >
                  <FaEllipsisV size={11} />
                </button>
              </div>
            );
          })
        )}
      </div>

      {menu && target && targetAccId != null && (
        <>
          <div className="fixed inset-0 z-[1250]" onClick={close} />
          <div
            className="fixed z-[1300] max-h-[300px] min-w-[200px] overflow-y-auto rounded-xl border border-slate-200/90 bg-white p-1.5 shadow-[0_14px_30px_-10px_rgba(15,23,42,0.22),0_2px_6px_rgba(15,23,42,0.06)]"
            style={{ top: menu.top, left: menu.left }}
          >
            {isGroup && (
              <button
                type="button"
                onClick={() => {
                  close();
                  onStartPrivateChat(targetAccId);
                }}
                className={`${menuItem} text-slate-700 hover:bg-blue-50 hover:text-blue-700`}
              >
                <FaComments size={11} className="shrink-0 text-blue-600" />
                <span>Nhắn tin riêng</span>
              </button>
            )}

            {canManage &&
              actionable &&
              target.roleInConversation === 'MEMBER' && (
                <button
                  type="button"
                  onClick={() => {
                    close();
                    onGrantRole(targetAccId, 'ADMIN');
                  }}
                  className={`${menuItem} text-blue-700 hover:bg-blue-50`}
                >
                  <FaUserShield size={11} className="shrink-0" />
                  <span>Cấp quyền ADMIN</span>
                </button>
              )}
            {canManage &&
              actionable &&
              target.roleInConversation === 'ADMIN' && (
                <button
                  type="button"
                  onClick={() => {
                    close();
                    onRevokeRole(targetAccId);
                  }}
                  className={`${menuItem} text-slate-700 hover:bg-slate-100`}
                >
                  <FaUserMinus size={11} className="shrink-0" />
                  <span>Thu hồi quyền</span>
                </button>
              )}

            {canManage && actionable && target.chatStatus !== 'MUTED' && (
              <>
                <div className="my-1 h-px bg-slate-100" />
                <button
                  type="button"
                  onClick={() => {
                    close();
                    onMute(targetAccId, '1h');
                  }}
                  className={`${menuItem} text-amber-700 hover:bg-amber-50`}
                >
                  <FaMicrophoneSlash size={11} className="shrink-0" />
                  <span>Mute 1 giờ</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    close();
                    onMute(targetAccId, '24h');
                  }}
                  className={`${menuItem} text-amber-700 hover:bg-amber-50`}
                >
                  <FaMicrophoneSlash size={11} className="shrink-0" />
                  <span>Mute 24 giờ</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    close();
                    onMute(targetAccId, 'forever');
                  }}
                  className={`${menuItem} text-amber-700 hover:bg-amber-50`}
                >
                  <FaMicrophoneSlash size={11} className="shrink-0" />
                  <span>Mute vĩnh viễn</span>
                </button>
              </>
            )}
            {canManage && actionable && target.chatStatus === 'MUTED' && (
              <button
                type="button"
                onClick={() => {
                  close();
                  onUnmute(targetAccId);
                }}
                className={`${menuItem} text-blue-700 hover:bg-blue-50`}
              >
                <FaCheck size={11} className="shrink-0" />
                <span>Bỏ Mute</span>
              </button>
            )}

            {canManage && actionable && target.chatStatus !== 'BANNED' && (
              <button
                type="button"
                onClick={() => {
                  close();
                  onBan(targetAccId);
                }}
                className={`${menuItem} text-rose-600 hover:bg-rose-50`}
              >
                <FaBan size={11} className="shrink-0" />
                <span>Cấm chat (Ban)</span>
              </button>
            )}
            {canManage && actionable && target.chatStatus === 'BANNED' && (
              <button
                type="button"
                onClick={() => {
                  close();
                  onUnban(targetAccId);
                }}
                className={`${menuItem} text-slate-700 hover:bg-slate-100`}
              >
                <FaCheck size={11} className="shrink-0" />
                <span>Bỏ Ban</span>
              </button>
            )}

            {isOwner && actionable && target.roleInConversation !== 'OWNER' && (
              <button
                type="button"
                onClick={() => {
                  close();
                  onTransferOwner(targetAccId);
                }}
                className={`${menuItem} text-amber-700 hover:bg-amber-50`}
              >
                <FaArrowUp size={11} className="shrink-0" />
                <span>Chuyển quyền OWNER</span>
              </button>
            )}

            {canManage && actionable && (
              <>
                <div className="my-1 h-px bg-slate-100" />
                <button
                  type="button"
                  onClick={() => {
                    close();
                    onKick(targetAccId);
                  }}
                  className={`${menuItem} text-rose-600 hover:bg-rose-50`}
                >
                  <FaTrash size={11} className="shrink-0" />
                  <span>Xoá khỏi nhóm</span>
                </button>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default MembersView;