// src/components/chat/ChatWindowHeader.tsx
import { useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import {
  FaArrowLeft,
  FaCheck,
  FaEllipsisV,
  FaLock,
  FaTimes,
  FaUnlock,
  FaUserPlus,
  FaUsers,
} from 'react-icons/fa';
import type { MessagePermission } from '@/services/types/chat';
import { anchorMenu } from './chatHelpers';

interface Props {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  onClose?: () => void;
  /** Ảnh / emoji đại diện hội thoại */
  avatarUrl?: string | null;
  avatarEmoji?: string | null;
  /** Chỉ hiện menu "..." khi có ít nhất 1 handler */
  isGroup?: boolean;
  canManage?: boolean;
  messagePermission?: MessagePermission;
  onShowMembers?: () => void;
  onAddMembers?: () => void;
  onUpdateName?: (newName: string) => void;
  onUpdatePermission?: (perm: MessagePermission) => void;
}

const iconBtn =
  'inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg ' +
  'border-0 bg-transparent text-white transition-colors hover:bg-white/15 active:bg-white/25';

const editIconBtn =
  'inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg ' +
  'border-0 bg-white/15 text-white transition-colors hover:bg-white/25 active:bg-white/30';

const menuItem =
  'flex w-full cursor-pointer items-center gap-2.5 rounded-lg border-0 bg-transparent px-2.5 py-2 ' +
  'text-left text-xs font-medium text-slate-700 transition-colors hover:bg-blue-50 hover:text-blue-700';

const ChatWindowHeader = ({
  title,
  subtitle,
  showBack = false,
  onBack,
  onClose,
  avatarUrl,
  avatarEmoji,
  isGroup = false,
  canManage = false,
  messagePermission = 'EVERYONE',
  onShowMembers,
  onAddMembers,
  onUpdateName,
  onUpdatePermission,
}: Props) => {
  const [menu, setMenu] = useState<{ top: number; left: number } | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editingName) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 50);
    return () => clearTimeout(timer);
  }, [editingName]);

  const canRename = isGroup && canManage && Boolean(onUpdateName);
  const hasMenu = Boolean(onShowMembers || onAddMembers || onUpdatePermission);
  const isAdminsOnly = messagePermission === 'ADMIN_ONLY';
  const isReadOnly = messagePermission === 'READ_ONLY';

  const handleSaveName = () => {
    const trimmed = nameInput.trim();
    if (trimmed && trimmed !== title) onUpdateName?.(trimmed);
    setEditingName(false);
  };

  const openMenu = (e: MouseEvent<HTMLButtonElement>) => {
    if (menu) {
      setMenu(null);
      return;
    }
    setMenu(anchorMenu(e.currentTarget, 204, 236));
  };

  return (
    <>
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 bg-blue-600 px-3 text-white">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          {showBack && onBack && (
            <button
              type="button"
              onClick={onBack}
              className={iconBtn}
              title="Quay lại"
              aria-label="Quay lại"
            >
              <FaArrowLeft size={13} />
            </button>
          )}

          {(avatarUrl || avatarEmoji) && (
            <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-500/80 text-sm ring-1 ring-white/25">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                avatarEmoji
              )}
            </div>
          )}

          <div className="min-w-0 flex-1">
            {editingName ? (
              <div className="flex items-center gap-1.5">
                <input
                  ref={inputRef}
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveName();
                    if (e.key === 'Escape') setEditingName(false);
                  }}
                  maxLength={255}
                  className="h-7 min-w-0 flex-1 rounded-lg border border-blue-200 bg-white px-2.5 text-xs font-medium text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-400/50"
                />
                <button
                  type="button"
                  onClick={handleSaveName}
                  className={editIconBtn}
                  title="Lưu tên"
                  aria-label="Lưu tên"
                >
                  <FaCheck size={11} />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingName(false)}
                  className={editIconBtn}
                  title="Huỷ"
                  aria-label="Huỷ đổi tên"
                >
                  <FaTimes size={11} />
                </button>
              </div>
            ) : (
              <div
                className={`flex items-center gap-1.5 text-[13.5px] font-semibold leading-[18px] ${
                  canRename ? 'cursor-pointer' : ''
                }`}
                onDoubleClick={() => {
                  if (!canRename) return;
                  setNameInput(title);
                  setEditingName(true);
                }}
                title={canRename ? 'Nháy đúp để đổi tên nhóm' : undefined}
              >
                <span className="truncate">{title}</span>
                {isAdminsOnly && (
                  <FaLock
                    size={10}
                    className="shrink-0 text-blue-200"
                    title="Chỉ admin gửi"
                  />
                )}
                {isReadOnly && (
                  <span className="shrink-0 rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-medium leading-none text-white">
                    chỉ đọc
                  </span>
                )}
              </div>
            )}
            {subtitle && (
              <div className="truncate text-[11px] leading-4 text-blue-100/90">
                {subtitle}
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {hasMenu && (
            <button
              type="button"
              onClick={openMenu}
              className={iconBtn}
              title="Tuỳ chọn hội thoại"
              aria-label="Tuỳ chọn hội thoại"
            >
              <FaEllipsisV size={13} />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className={iconBtn}
              title="Đóng"
              aria-label="Đóng"
            >
              <FaTimes size={14} />
            </button>
          )}
        </div>
      </div>

      {menu && (
        <>
          <div
            className="fixed inset-0 z-[1250]"
            onClick={() => setMenu(null)}
          />
          <div
            className="fixed z-[1300] min-w-[204px] rounded-xl border border-slate-200/90 bg-white p-1.5 shadow-[0_14px_30px_-10px_rgba(15,23,42,0.22),0_2px_6px_rgba(15,23,42,0.06)]"
            style={{ top: menu.top, left: menu.left }}
          >
            {onShowMembers && (
              <button
                type="button"
                onClick={() => {
                  setMenu(null);
                  onShowMembers();
                }}
                className={menuItem}
              >
                <FaUsers size={12} className="shrink-0 text-blue-600" />
                <span>Quản lý thành viên</span>
              </button>
            )}
            {onAddMembers && (
              <button
                type="button"
                onClick={() => {
                  setMenu(null);
                  onAddMembers();
                }}
                className={menuItem}
              >
                <FaUserPlus size={12} className="shrink-0 text-blue-600" />
                <span>Thêm thành viên</span>
              </button>
            )}
            {onUpdatePermission && isGroup && canManage && (
              <>
                <div className="my-1 h-px bg-slate-100" />
                <button
                  type="button"
                  onClick={() => {
                    setMenu(null);
                    onUpdatePermission(isAdminsOnly ? 'EVERYONE' : 'ADMIN_ONLY');
                  }}
                  className={menuItem}
                >
                  {isAdminsOnly ? (
                    <>
                      <FaUnlock
                        size={12}
                        className="shrink-0 text-emerald-600"
                      />
                      <span>Cho mọi người gửi tin</span>
                    </>
                  ) : (
                    <>
                      <FaLock size={12} className="shrink-0 text-blue-600" />
                      <span>Chỉ admin được gửi</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenu(null);
                    onUpdatePermission(isReadOnly ? 'EVERYONE' : 'READ_ONLY');
                  }}
                  className={menuItem}
                >
                  <FaLock size={12} className="shrink-0 text-rose-600" />
                  <span>
                    {isReadOnly ? 'Mở lại quyền gửi tin' : 'Chuyển sang chỉ đọc'}
                  </span>
                </button>
              </>
            )}
          </div>
        </>
      )}
    </>
  );
};

export default ChatWindowHeader;