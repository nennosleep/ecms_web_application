// src/components/chat/ChatMessageInput.tsx
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent, KeyboardEvent } from 'react';
import {
  FaFileAlt,
  FaImage,
  FaLock,
  FaPaperclip,
  FaPaperPlane,
  FaReply,
  FaSpinner,
  FaTimes,
} from 'react-icons/fa';
import api from '../../services/api/axiosConfig';
import type {
  ChatMessageResponse,
  MessageType,
  SendMessageAttachmentInput,
  SendMessageRequest,
} from '../../services/types/chat';

interface Props {
  onSend: (payload: SendMessageRequest) => void | Promise<void>;
  onTyping?: () => void;
  disabled?: boolean;
  disabledReason?: string;
  replyingTo?: ChatMessageResponse | null;
  onCancelReply?: () => void;
  /** Tuỳ chọn override hàm upload file mặc định (/api/files/upload) */
  onUploadFile?: (file: File) => Promise<SendMessageAttachmentInput>;
}

const MAX_LENGTH = 10000;
const MAX_FILES = 10;
const SINGLE_LINE_HEIGHT = 36;
const MAX_HEIGHT = 96;

const detectMessageType = (
  attachments: SendMessageAttachmentInput[],
): MessageType => {
  if (attachments.length === 0) return 'TEXT';
  const firstMime = attachments[0].mimeType || '';
  if (firstMime.startsWith('image/')) return 'IMAGE';
  if (firstMime.startsWith('video/')) return 'VIDEO';
  if (firstMime.startsWith('audio/')) return 'AUDIO';
  return 'FILE';
};

const defaultUploadFile = async (
  file: File,
): Promise<SendMessageAttachmentInput> => {
  const formData = new FormData();
  formData.append('file', file);
  const res = await api.post('/api/files/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  const body = res?.data?.data ?? res?.data;
  const fileUrl: string =
    typeof body === 'string' ? body : body?.fileUrl || body?.url || '';

  if (!fileUrl) {
    throw new Error(`Không lấy được URL sau khi tải lên ${file.name}`);
  }

  const ext = file.name.includes('.')
    ? file.name.split('.').pop()?.toLowerCase()
    : undefined;

  return {
    fileUrl,
    fileName: file.name,
    fileSize: file.size,
    mimeType: file.type || undefined,
    fileFormat: ext,
  };
};

const ChatMessageInput = ({
  onSend,
  onTyping,
  disabled = false,
  disabledReason,
  replyingTo,
  onCancelReply,
  onUploadFile = defaultUploadFile,
}: Props) => {
  const [text, setText] = useState('');
  const [isExpanded, setIsExpanded] = useState(false);
  const [attachments, setAttachments] = useState<SendMessageAttachmentInput[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const areaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const syncTextareaHeight = useCallback(() => {
    const el = areaRef.current;
    if (!el) return;

    if (!el.value) {
      el.style.height = `${SINGLE_LINE_HEIGHT}px`;
      setIsExpanded(false);
      return;
    }

    el.style.height = `${SINGLE_LINE_HEIGHT}px`;
    const nextHeight = Math.min(
      Math.max(el.scrollHeight, SINGLE_LINE_HEIGHT),
      MAX_HEIGHT,
    );
    el.style.height = `${nextHeight}px`;
    setIsExpanded(nextHeight > SINGLE_LINE_HEIGHT + 4);
  }, []);

  useEffect(() => {
    syncTextareaHeight();
  }, [text, syncTextareaHeight]);

  // Focus ô nhập khi bấm Reply
  useEffect(() => {
    if (replyingTo && !disabled) {
      areaRef.current?.focus();
    }
  }, [replyingTo, disabled]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const remaining = MAX_FILES - attachments.length;
    if (remaining <= 0) {
      setUploadError(`Chỉ đính kèm tối đa ${MAX_FILES} tệp mỗi lần gửi`);
      return;
    }

    const batch = files.slice(0, remaining);
    setUploading(true);
    setUploadError(null);
    try {
      const uploaded = await Promise.all(batch.map((f) => onUploadFile(f)));
      setAttachments((prev) => [...prev, ...uploaded]);
    } catch (err: unknown) {
      const eObj = err as {
        response?: { data?: { message?: string } };
        message?: string;
      };
      setUploadError(
        eObj?.response?.data?.message ||
          eObj?.message ||
          'Tải tệp đính kèm thất bại',
      );
    } finally {
      setUploading(false);
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, idx) => idx !== index));
  };

  const canSubmit =
    !disabled &&
    !sending &&
    !uploading &&
    (text.trim().length > 0 || attachments.length > 0);

  const submit = async () => {
    if (!canSubmit) return;
    const trimmed = text.trim();

    const messageType = detectMessageType(attachments);
    const first = attachments[0];

    const payload: SendMessageRequest = {
      messageType,
      content: trimmed || undefined,
      fileUrl: first?.fileUrl,
      fileName: first?.fileName,
      fileSize: first?.fileSize,
      mimeType: first?.mimeType,
      fileFormat: first?.fileFormat,
      attachments: attachments.length > 0 ? attachments : undefined,
      replyToMessageId: replyingTo?.id,
    };

    setSending(true);
    try {
      await onSend(payload);
      setText('');
      setAttachments([]);
      setUploadError(null);
      if (areaRef.current) {
        areaRef.current.style.height = `${SINGLE_LINE_HEIGHT}px`;
      }
      setIsExpanded(false);
      onCancelReply?.();
    } catch {
      // Lỗi đã được xử lý ở tầng hook — giữ nội dung & file để gửi lại
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.shiftKey) return;
    // Không gửi khi đang gõ IME (tiếng Việt/Trung/Nhật)
    if (e.nativeEvent.isComposing) return;
    e.preventDefault();
    void submit();
  };

  const replySenderName =
    replyingTo?.sender?.fullName || replyingTo?.sender?.email || 'Ai đó';

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      className="flex shrink-0 flex-col border-t border-slate-100 bg-white px-3 py-2"
    >
      {replyingTo && (
        <div className="mb-1.5 flex items-center gap-2 rounded-xl border-l-2 border-blue-600 bg-slate-50 px-2.5 py-1.5">
          <FaReply size={10} className="shrink-0 text-blue-600" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[10.5px] font-semibold leading-4 text-blue-700">
              Trả lời {replySenderName}
            </div>
            <div className="truncate text-[11px] leading-4 text-slate-500">
              {replyingTo.isDeleted
                ? 'Tin nhắn đã bị xóa'
                : replyingTo.content ||
                  replyingTo.fileName ||
                  `[${replyingTo.messageType}]`}
            </div>
          </div>
          <button
            type="button"
            onClick={onCancelReply}
            className="inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-rose-600"
            title="Huỷ trả lời"
            aria-label="Huỷ trả lời"
          >
            <FaTimes size={9} />
          </button>
        </div>
      )}

      {attachments.length > 0 && (
        <div className="mb-1.5 flex flex-wrap gap-1.5">
          {attachments.map((att, idx) => {
            const isImg = att.mimeType?.startsWith('image/');
            const fileLabel = att.fileName || `Tệp #${idx + 1}`;
            return (
              <div
                key={`${att.fileUrl}-${idx}`}
                className="inline-flex h-6 max-w-[180px] items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 pl-2 pr-1 text-[11px] text-slate-700"
              >
                {isImg ? (
                  <FaImage size={10} className="shrink-0 text-blue-600" />
                ) : (
                  <FaFileAlt size={10} className="shrink-0 text-slate-500" />
                )}
                <span className="truncate font-medium" title={fileLabel}>
                  {fileLabel}
                </span>
                <button
                  type="button"
                  onClick={() => removeAttachment(idx)}
                  className="inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-slate-400 transition-colors hover:bg-slate-200 hover:text-rose-600"
                  title="Gỡ tệp"
                  aria-label={`Gỡ ${fileLabel}`}
                >
                  <FaTimes size={8} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {uploadError && (
        <div className="mb-1.5 break-words px-1 text-[11px] font-medium text-rose-600">
          {uploadError}
        </div>
      )}

      {disabled && disabledReason && (
        <div className="mb-1.5 flex items-center gap-1.5 rounded-xl border border-amber-200/80 bg-amber-50 px-2.5 py-1.5 text-[11px] leading-4 text-amber-800">
          <FaLock size={10} className="shrink-0" />
          <span className="break-words">{disabledReason}</span>
        </div>
      )}

      {text.length > MAX_LENGTH - 1000 && (
        <div className="mb-1 pr-1 text-right text-[10.5px] font-medium text-amber-600">
          {text.length}/{MAX_LENGTH}
        </div>
      )}

      <div className="flex items-end gap-1.5">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          onChange={handleFileChange}
          className="hidden"
          disabled={disabled || sending || uploading}
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={
            disabled || sending || uploading || attachments.length >= MAX_FILES
          }
          className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-slate-500 transition-colors hover:bg-blue-50 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
          title="Đính kèm tệp hoặc hình ảnh"
          aria-label="Đính kèm tệp hoặc hình ảnh"
        >
          {uploading ? (
            <FaSpinner className="animate-spin" size={13} />
          ) : (
            <FaPaperclip size={13} />
          )}
        </button>

        <textarea
          ref={areaRef}
          rows={1}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            onTyping?.();
          }}
          onKeyDown={handleKeyDown}
          disabled={disabled || sending}
          maxLength={MAX_LENGTH}
          placeholder={disabled ? 'Không thể gửi tin nhắn' : 'Tin nhắn...'}
          style={{ height: `${SINGLE_LINE_HEIGHT}px` }}
          className={`max-h-24 min-h-9 flex-1 resize-none overflow-y-hidden border border-transparent bg-slate-100 px-3.5 py-2 text-[13px] leading-5 text-slate-800 outline-none transition-[border-color,background-color,border-radius] [scrollbar-width:none] placeholder:text-slate-400 focus:border-blue-500/40 disabled:cursor-not-allowed disabled:opacity-60 [&::-webkit-scrollbar]:hidden ${
            isExpanded ? 'rounded-2xl' : 'rounded-full'
          }`}
        />

        <button
          type="submit"
          disabled={!canSubmit}
          className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-blue-600 text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
          title="Gửi tin nhắn"
          aria-label="Gửi tin nhắn"
        >
          {sending ? (
            <FaSpinner className="animate-spin" size={12} />
          ) : (
            <FaPaperPlane size={12} />
          )}
        </button>
      </div>
    </form>
  );
};

export default ChatMessageInput;