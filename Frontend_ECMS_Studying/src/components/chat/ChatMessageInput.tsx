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
const CONTROL_SIZE = 36;
const TEXT_LINE_HEIGHT = 20;
const MAX_TEXT_HEIGHT = 80; // tối đa 4 dòng (4 * 20px)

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
  const [isFocused, setIsFocused] = useState(false);
  const [hoveredBtn, setHoveredBtn] = useState<'attach' | 'send' | null>(null);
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
      el.style.height = `${TEXT_LINE_HEIGHT}px`;
      el.style.overflowY = 'hidden';
      setIsExpanded(false);
      return;
    }

    el.style.height = `${TEXT_LINE_HEIGHT}px`;
    const scrollH = el.scrollHeight;
    const nextHeight = Math.min(
      Math.max(scrollH, TEXT_LINE_HEIGHT),
      MAX_TEXT_HEIGHT,
    );
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = scrollH > MAX_TEXT_HEIGHT + 1 ? 'auto' : 'hidden';
    setIsExpanded(nextHeight > TEXT_LINE_HEIGHT + 4);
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

  const attachDisabled =
    disabled || sending || uploading || attachments.length >= MAX_FILES;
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
        areaRef.current.style.height = `${TEXT_LINE_HEIGHT}px`;
        areaRef.current.style.overflowY = 'hidden';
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
      style={{
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0,
        margin: 0,
        padding: '8px 12px',
        backgroundColor: '#ffffff',
        borderTop: '1px solid #f1f5f9',
      }}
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
            style={{
              boxSizing: 'border-box',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              width: 20,
              height: 20,
              padding: 0,
              margin: 0,
              border: 0,
              borderRadius: 9999,
              backgroundColor: 'transparent',
              color: '#94a3b8',
              cursor: 'pointer',
            }}
            className="transition-colors hover:bg-slate-200/70 hover:text-rose-600"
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
                  style={{
                    boxSizing: 'border-box',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    width: 16,
                    height: 16,
                    padding: 0,
                    margin: 0,
                    border: 0,
                    borderRadius: 9999,
                    backgroundColor: 'transparent',
                    color: '#94a3b8',
                    cursor: 'pointer',
                  }}
                  className="transition-colors hover:bg-slate-200 hover:text-rose-600"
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

      <div
        style={{
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'flex-end',
          gap: 6,
          width: '100%',
        }}
      >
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
          onMouseEnter={() => setHoveredBtn('attach')}
          onMouseLeave={() => setHoveredBtn(null)}
          disabled={attachDisabled}
          style={{
            boxSizing: 'border-box',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            width: CONTROL_SIZE,
            height: CONTROL_SIZE,
            padding: 0,
            margin: 0,
            border: 0,
            borderRadius: 9999,
            backgroundColor:
              !attachDisabled && hoveredBtn === 'attach'
                ? '#eff6ff'
                : 'transparent',
            color: attachDisabled
              ? '#94a3b8'
              : hoveredBtn === 'attach'
                ? '#2563eb'
                : '#64748b',
            opacity: attachDisabled ? 0.45 : 1,
            cursor: attachDisabled ? 'not-allowed' : 'pointer',
            transition: 'background-color 0.15s ease, color 0.15s ease',
          }}
          title="Đính kèm tệp hoặc hình ảnh"
          aria-label="Đính kèm tệp hoặc hình ảnh"
        >
          {uploading ? (
            <FaSpinner className="animate-spin" size={14} />
          ) : (
            <FaPaperclip size={14} />
          )}
        </button>

        <div
          onClick={() => {
            if (!disabled && !sending) areaRef.current?.focus();
          }}
          style={{
            boxSizing: 'border-box',
            display: 'flex',
            alignItems: 'center',
            flex: 1,
            minWidth: 0,
            minHeight: CONTROL_SIZE,
            padding: '7px 14px',
            borderRadius: isExpanded ? 18 : 9999,
            borderWidth: 1,
            borderStyle: 'solid',
            borderColor: isFocused && !disabled ? '#93c5fd' : 'transparent',
            backgroundColor: '#f1f5f9',
            opacity: disabled || sending ? 0.65 : 1,
            cursor: disabled || sending ? 'not-allowed' : 'text',
            transition: 'border-color 0.15s ease, border-radius 0.15s ease',
          }}
        >
          <textarea
            ref={areaRef}
            rows={1}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              onTyping?.();
            }}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            onKeyDown={handleKeyDown}
            disabled={disabled || sending}
            maxLength={MAX_LENGTH}
            placeholder={disabled ? 'Không thể gửi tin nhắn' : 'Tin nhắn...'}
            className="placeholder:text-slate-400 [&::-webkit-scrollbar]:hidden"
            style={{
              boxSizing: 'border-box',
              display: 'block',
              width: '100%',
              height: `${TEXT_LINE_HEIGHT}px`,
              minHeight: `${TEXT_LINE_HEIGHT}px`,
              maxHeight: `${MAX_TEXT_HEIGHT}px`,
              margin: 0,
              padding: 0,
              border: 0,
              outline: 'none',
              boxShadow: 'none',
              backgroundColor: 'transparent',
              resize: 'none',
              overflowY: 'hidden',
              fontFamily: 'inherit',
              fontSize: '13px',
              lineHeight: `${TEXT_LINE_HEIGHT}px`,
              color: '#1e293b',
              WebkitAppearance: 'none',
              scrollbarWidth: 'none',
              cursor: disabled || sending ? 'not-allowed' : 'text',
            }}
          />
        </div>

        <button
          type="submit"
          disabled={!canSubmit}
          onMouseEnter={() => setHoveredBtn('send')}
          onMouseLeave={() => setHoveredBtn(null)}
          style={{
            boxSizing: 'border-box',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            width: CONTROL_SIZE,
            height: CONTROL_SIZE,
            padding: 0,
            margin: 0,
            border: 0,
            borderRadius: 9999,
            backgroundColor: !canSubmit
              ? '#e2e8f0'
              : hoveredBtn === 'send'
                ? '#1d4ed8'
                : '#2563eb',
            color: !canSubmit ? '#94a3b8' : '#ffffff',
            cursor: canSubmit ? 'pointer' : 'not-allowed',
            transition: 'background-color 0.15s ease, color 0.15s ease',
          }}
          title="Gửi tin nhắn"
          aria-label="Gửi tin nhắn"
        >
          {sending ? (
            <FaSpinner className="animate-spin" size={13} />
          ) : (
            <FaPaperPlane size={13} style={{ transform: 'translate(-0.5px, 0.5px)' }} />
          )}
        </button>
      </div>
    </form>
  );
};

export default ChatMessageInput;