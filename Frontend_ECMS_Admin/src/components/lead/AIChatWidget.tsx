import { useState, useRef, useEffect } from 'react';
import { Button, Input, Tag, Tooltip, Spin } from 'antd';
import {
  RobotOutlined,
  CloseOutlined,
  SendOutlined,
  ClearOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import api from '@/services/api/axiosConfig';
import { API_ENDPOINT } from '@/constants/api-endpoint';
import type { RequestResponse } from '@/services/types/api';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

const QUICK_PROMPTS = [
  'Hôm nay tôi có những Lead nào cần gọi lại?',
  'Có Lead nào đang quá hạn gọi lại không?',
  'Tìm Lead có nhu cầu IELTS',
];

const INITIAL_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Xin chào! Tôi là Trợ lý AI ECMS. Bạn có thể hỏi lịch gọi lại hôm nay/quá hạn, tìm Lead, xem gợi ý kịch bản tư vấn hoặc ra lệnh ghi chú tương tác nhanh.',
};

export default function AIChatWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open, loading]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const { data } = await api.post<RequestResponse<string>>(API_ENDPOINT.AI_AGENT_CHAT, {
        message: trimmed,
      });
      const replyText =
        typeof data?.data === 'string' && data.data.trim()
          ? data.data
          : 'Không nhận được phản hồi từ trợ lý AI.';

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: replyText,
        },
      ]);

      if (
        replyText.includes('Đã tạo Lead thành công') ||
        replyText.includes('Đã ghi nhận tương tác')
      ) {
        window.dispatchEvent(new Event('LEAD_REFRESH'));
      }
    } catch (err: unknown) {
      const e = err as { message?: string; response?: { data?: { message?: string } } };
      const errMsg = e?.response?.data?.message || e?.message || 'Lỗi kết nối trợ lý AI.';
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content: `Xin lỗi, có lỗi xảy ra: ${errMsg}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ position: 'fixed', right: 24, bottom: 24, zIndex: 1050 }}>
      {open ? (
        <div
          style={{
            width: 390,
            maxWidth: 'calc(100vw - 32px)',
            height: 530,
            maxHeight: 'calc(100vh - 48px)',
            background: '#ffffff',
            borderRadius: 16,
            boxShadow: '0 20px 50px rgba(15, 23, 42, 0.22)',
            border: '1px solid #e2e8f0',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <div
            style={{
              background: 'linear-gradient(135deg, #1d4ed8 0%, #4f46e5 100%)',
              color: '#ffffff',
              padding: '12px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: '50%',
                  background: 'rgba(255,255,255,0.18)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 18,
                }}
              >
                <RobotOutlined />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14, lineHeight: 1.2 }}>
                  Trợ lý AI Tư vấn ECMS
                </div>
                <div style={{ fontSize: 11, opacity: 0.85 }}>
                  Tra cứu Lead · Lịch hẹn · Ghi chú nhanh
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <Tooltip title="Làm mới hội thoại">
                <Button
                  type="text"
                  size="small"
                  icon={<ClearOutlined style={{ color: '#ffffff' }} />}
                  onClick={() => setMessages([INITIAL_MESSAGE])}
                />
              </Tooltip>
              <Button
                type="text"
                size="small"
                icon={<CloseOutlined style={{ color: '#ffffff' }} />}
                onClick={() => setOpen(false)}
              />
            </div>
          </div>

          {/* Quick Prompts */}
          <div
            style={{
              padding: '8px 12px',
              background: '#f8fafc',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              gap: 6,
              overflowX: 'auto',
              whiteSpace: 'nowrap',
            }}
          >
            {QUICK_PROMPTS.map((q) => (
              <Tag
                key={q}
                color="blue"
                icon={<ThunderboltOutlined />}
                style={{
                  cursor: 'pointer',
                  borderRadius: 12,
                  margin: 0,
                  fontSize: 11,
                  padding: '2px 8px',
                }}
                onClick={() => sendMessage(q)}
              >
                {q}
              </Tag>
            ))}
          </div>

          {/* Messages */}
          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              background: '#f1f5f9',
            }}
          >
            {messages.map((m) => (
              <div
                key={m.id}
                style={{
                  alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '86%',
                  padding: '9px 13px',
                  borderRadius:
                    m.role === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                  background:
                    m.role === 'user'
                      ? 'linear-gradient(135deg, #2563eb 0%, #4f46e5 100%)'
                      : '#ffffff',
                  color: m.role === 'user' ? '#ffffff' : '#0f172a',
                  boxShadow: '0 2px 6px rgba(15, 23, 42, 0.06)',
                  fontSize: 13,
                  lineHeight: 1.5,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}
              >
                {m.content}
              </div>
            ))}
            {loading && (
              <div
                style={{
                  alignSelf: 'flex-start',
                  background: '#ffffff',
                  padding: '8px 14px',
                  borderRadius: '14px 14px 14px 4px',
                  boxShadow: '0 2px 6px rgba(15, 23, 42, 0.06)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 12,
                  color: '#64748b',
                }}
              >
                <Spin size="small" />
                <span>AI đang xử lý...</span>
              </div>
            )}
            <div ref={listEndRef} />
          </div>

          {/* Input */}
          <div
            style={{
              padding: '10px 12px',
              background: '#ffffff',
              borderTop: '1px solid #e2e8f0',
              display: 'flex',
              gap: 8,
            }}
          >
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onPressEnter={() => sendMessage(input)}
              placeholder="Hỏi AI về Lead, lịch gọi lại, ghi chú..."
              disabled={loading}
              style={{ borderRadius: 10 }}
            />
            <Button
              type="primary"
              icon={<SendOutlined />}
              loading={loading}
              onClick={() => sendMessage(input)}
              style={{
                borderRadius: 10,
                background: 'linear-gradient(135deg, #2563eb 0%, #4f46e5 100%)',
                border: 'none',
              }}
            />
          </div>
        </div>
      ) : (
        <Tooltip title="Trợ lý AI Tư vấn" placement="left">
          <Button
            type="primary"
            shape="circle"
            size="large"
            icon={<RobotOutlined style={{ fontSize: 22 }} />}
            onClick={() => setOpen(true)}
            style={{
              width: 54,
              height: 54,
              background: 'linear-gradient(135deg, #2563eb 0%, #4f46e5 100%)',
              border: 'none',
              boxShadow: '0 8px 24px rgba(37, 99, 235, 0.45)',
            }}
          />
        </Tooltip>
      )}
    </div>
  );
}
