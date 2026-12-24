// src/components/chat/MessageBubble.tsx
import { useState } from 'react';
import {
  FaCheck,
  FaCheckDouble,
  FaDownload,
  FaEdit,
  FaFile,
  FaReply,
  FaTrash,
} from 'react-icons/fa';
import type { ChatMessageResponse } from '@/services/types/chat';
import { formatClock } from './chatHelpers';

interface Props {
  message: ChatMessageResponse;
  isMine: boolean;
  showSender?: boolean;
  /** Cho phép sửa (chỉ tin của mình, chưa bị xoá, còn quyền gửi) */
  canEdit?: boolean;
  /** Cho phép xoá (tin của mình, hoặc ADMIN/OWNER xoá tin người khác) */
  canDelete?: boolean;
  /** Số người khác đã đọc tới tin này */
  readBy?: number;
  onReply?: (message: ChatMessageResponse) => void;
  onEdit?: (id: number, content: string) => void;
  onDelete?: (id: number) => void;
}

interface NormalizedAttachment {
  key: string | number;
  fileUrl: string;
  fileName?: string | null;
  fileSize?: number | null;
  mimeType?: string | null;
}

const formatFileSize = (bytes?: number | null) => {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const getAttachments = (msg: ChatMessageResponse): NormalizedAttachment[] => {
  if (Array.isArray(msg.attachments) && msg.attachments.length > 0) {
    return msg.attachments
      .filter((a) => Boolean(a?.fileUrl))
      .map((a, idx) => ({
        key: a.id ?? idx,
        fileUrl: a.fileUrl,
        fileName: a.fileName,
        fileSize: a.fileSize,
        mimeType: a.mimeType,
      }));
  }
  if (msg.fileUrl) {
    return [
      {
        key: 'legacy',
        fileUrl: msg.fileUrl,
        fileName: msg.fileName,
        fileSize: msg.fileSize,
      },
    ];
  }
  return [];
};

const MessageBubble = ({
  message,
  isMine,
  showSender = true,
  canEdit = false,
  canDelete = false,
  readBy = 0,
  onReply,
  onEdit,
  onDelete,
}: Props) => {
  const [showActions, setShowActions] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(message.content || '');

  if (message.messageType === 'SYSTEM') {
    return (
      <div className="flex w-full justify-center px-2">
        <div className="rounded-full bg-slate-200/75 px-3 py-1">
          <div className="text-center text-[11px] italic text-slate-600">
            {message.content}
          </div>
        </div>
      </div>
    );
  }

  const handleSaveEdit = () => {
    const trimmed = editContent.trim();
    if (trimmed && trimmed !== (message.content || '')) {
      onEdit?.(message.id, trimmed);
    }
    setIsEditing(false);
  };

  const bubbleTone = isMine
    ? 'bg-blue-600 text-white rounded-2xl rounded-br-md shadow-2xs'
    : 'border border-slate-200/80 bg-white text-slate-800 rounded-2xl rounded-bl-md shadow-2xs';

  const senderDisplay =
    message.sender?.fullName ||
    message.sender?.email ||
    (message.sender?.accountId != null
      ? `User #${message.sender.accountId}`
      : 'Người dùng');

  const renderContent = () => {
    if (message.isDeleted) {
      return <em className="text-xs opacity-75">Tin nhắn đã bị xoá</em>;
    }

    const items = getAttachments(message);

    switch (message.messageType) {
      case 'IMAGE':
        return (
          <div className="max-w-[224px]">
            {items.length > 0 && (
              <div
                className={
                  items.length > 1 ? 'grid grid-cols-2 gap-1.5' : 'block'
                }
              >
                {items.map((att) => (
                  <img
                    key={att.key}
                    src={att.fileUrl}
                    alt={att.fileName || 'Ảnh'}
                    className={`block w-full cursor-pointer rounded-xl object-cover transition-opacity hover:opacity-95 ${
                      items.length > 1 ? 'h-24' : ''
                    }`}
                    onClick={() =>
                      window.open(att.fileUrl, '_blank', 'noopener,noreferrer')
                    }
                  />
                ))}
              </div>
            )}
            {message.content && (
              <div className="mt-1.5 whitespace-pre-wrap break-words text-[13px] leading-[1.45]">
                {message.content}
              </div>
            )}
          </div>
        );

      case 'FILE':
        return (
          <div className="flex flex-col gap-1.5">
            {items.map((att) => (
              <a
                key={att.key}
                href={att.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`flex min-w-[176px] items-center gap-2.5 rounded-xl p-2 transition-colors ${
                  isMine
                    ? 'bg-white/15 text-white hover:bg-white/20'
                    : 'border border-slate-200/70 bg-slate-50 text-slate-800 hover:bg-blue-50/60'
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    isMine
                      ? 'bg-white/20 text-white'
                      : 'bg-blue-100 text-blue-700'
                  }`}
                >
                  <FaFile size={13} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium leading-4">
                    {att.fileName || 'Tài liệu'}
                  </span>
                  {att.fileSize ? (
                    <span className="mt-0.5 block text-[10.5px] leading-3 opacity-75">
                      {formatFileSize(att.fileSize)}
                    </span>
                  ) : null}
                </span>
                <FaDownload size={11} className="shrink-0 opacity-70" />
              </a>
            ))}
            {message.content && (
              <div className="whitespace-pre-wrap break-words text-[13px] leading-[1.45]">
                {message.content}
              </div>
            )}
          </div>
        );

      case 'VIDEO':
        return (
          <div className="flex max-w-[224px] flex-col gap-1.5">
            {items.map((att) => (
              <video
                key={att.key}
                src={att.fileUrl}
                controls
                className="w-full rounded-xl"
              >
                Trình duyệt không hỗ trợ video
              </video>
            ))}
            {message.content && (
              <div className="whitespace-pre-wrap break-words text-[13px] leading-[1.45]">
                {message.content}
              </div>
            )}
          </div>
        );

      case 'AUDIO':
        return (
          <div className="flex min-w-[184px] flex-col gap-1.5">
            {items.map((att) => (
              <audio
                key={att.key}
                src={att.fileUrl}
                controls
                className="w-full"
              />
            ))}
            {message.content && (
              <div className="whitespace-pre-wrap break-words text-[13px] leading-[1.45]">
                {message.content}
              </div>
            )}
          </div>
        );

      default:
        return (
          <div className="whitespace-pre-wrap break-words">
            {message.content}
          </div>
        );
    }
  };

  const actionsVisible = showActions && !isEditing && !message.isDeleted;
  const hasActions = Boolean(
    onReply || (canEdit && onEdit) || (canDelete && onDelete),
  );

  return (
    <div
      className={`group/msg flex w-full ${isMine ? 'justify-end' : 'justify-start'}`}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
    >
      <div className="relative min-w-0 max-w-[74%]">
        {!isMine && showSender && (
          <div className="mb-1 ml-1 flex items-center gap-1.5 text-[11px] font-medium leading-4 text-slate-500">
            <span className="truncate">{senderDisplay}</span>
            {message.isEdited && (
              <span className="shrink-0 text-[10px] font-normal text-slate-400">
                (đã sửa)
              </span>
            )}
          </div>
        )}

        <div className={`px-3.5 py-2 text-[13px] leading-[1.45] ${bubbleTone}`}>
          {message.replyToMessageId && (
            <span
              className={`mb-1.5 block rounded-lg border-l-2 px-2.5 py-1 text-[11px] leading-4 ${
                isMine
                  ? 'border-white/70 bg-white/15 text-blue-50'
                  : 'border-blue-600 bg-blue-50/80 text-slate-600'
              }`}
            >
              <b className="block text-[10px] font-semibold">
                Trả lời tin nhắn
              </b>
              <em className="block truncate not-italic opacity-90">
                {message.replyToPreview || '(tin nhắn không còn)'}
              </em>
            </span>
          )}

          {isEditing ? (
            <div className="min-w-[170px]">
              <input
                type="text"
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                autoFocus
                maxLength={10000}
                className="w-full rounded-lg border border-white/30 bg-white/15 px-2 py-1 text-[13px] text-inherit outline-none focus:border-white/60"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveEdit();
                  if (e.key === 'Escape') setIsEditing(false);
                }}
              />
              <div className="mt-1.5 flex justify-end gap-3 text-[11px] font-medium">
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  className="cursor-pointer border-0 bg-transparent p-0 text-white opacity-90 hover:underline hover:opacity-100"
                >
                  Lưu
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="cursor-pointer border-0 bg-transparent p-0 text-white opacity-80 hover:underline hover:opacity-100"
                >
                  Hủy
                </button>
              </div>
            </div>
          ) : (
            renderContent()
          )}
        </div>

        <div
          className={`mt-1 flex items-center gap-1.5 text-[10.5px] leading-3 text-slate-400 ${
            isMine ? 'justify-end pr-0.5' : 'justify-start pl-0.5'
          }`}
        >
          <span>{formatClock(message.createdAt)}</span>
          {isMine && message.isEdited && (
            <span className="text-slate-400">(đã sửa)</span>
          )}
          {isMine &&
            (readBy > 0 ? (
              <span
                className="inline-flex items-center gap-1 font-medium text-blue-600"
                title={`${readBy} người đã xem`}
              >
                <FaCheckDouble size={10} />
                <span>Đã xem</span>
              </span>
            ) : (
              <FaCheck size={10} className="text-slate-400" title="Đã gửi" />
            ))}
        </div>

        {actionsVisible && hasActions && (
          <div
            className={`pointer-events-none absolute top-0 z-[5] flex items-center gap-0.5 rounded-xl border border-slate-200/90 bg-white p-1 opacity-0 shadow-[0_10px_22px_-8px_rgba(15,23,42,0.22)] transition-opacity group-hover/msg:pointer-events-auto group-hover/msg:opacity-100 ${
              isMine ? '-left-20' : '-right-20'
            }`}
          >
            {onReply && (
              <button
                type="button"
                onClick={() => onReply(message)}
                className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent p-0 text-slate-500 transition-colors hover:bg-blue-50 hover:text-blue-700"
                title="Trả lời"
                aria-label="Trả lời tin nhắn"
              >
                <FaReply size={10} />
              </button>
            )}
            {canEdit && onEdit && (
              <button
                type="button"
                onClick={() => {
                  setEditContent(message.content || '');
                  setIsEditing(true);
                }}
                className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent p-0 text-slate-500 transition-colors hover:bg-blue-50 hover:text-blue-700"
                title="Sửa"
                aria-label="Sửa tin nhắn"
              >
                <FaEdit size={10} />
              </button>
            )}
            {canDelete && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(message.id)}
                className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent p-0 text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
                title="Xoá"
                aria-label="Xoá tin nhắn"
              >
                <FaTrash size={10} />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default MessageBubble;