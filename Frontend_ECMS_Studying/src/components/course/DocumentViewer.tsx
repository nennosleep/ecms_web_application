// src/components/course/DocumentViewer.tsx
import { useCallback, useEffect, useMemo, useRef, type SyntheticEvent } from 'react';
import { Button, Empty, Typography } from 'antd';
import {
  DownloadOutlined,
  FileTextOutlined,
  FileWordOutlined,
} from '@ant-design/icons';

const { Title } = Typography;

export interface VideoProgressPayload {
  percentage: number;       // 0..100 (chỉ lên 100 khi ended = true)
  timeSpentSeconds: number; // số giây thực xem cộng thêm từ lần gửi trước
  ended: boolean;
}

interface Props {
  fileUrl?: string | null;
  fileName?: string;
  className?: string;
  onVideoProgress?: (payload: VideoProgressPayload) => void;
}

const REPORT_INTERVAL_MS = 10_000; // gửi định kỳ mỗi 10 giây

// Hàm lấy extension từ URL (bỏ qua query params)
const getExtension = (url: string) => {
  const cleanUrl = url.split('?')[0];
  const parts = cleanUrl.split('.');
  return parts.length > 1 ? (parts.pop() ?? '').toLowerCase() : '';
};

const DocumentViewer = ({ fileUrl, fileName, className = '', onVideoProgress }: Props) => {
  const onVideoProgressRef = useRef(onVideoProgress);
  useEffect(() => {
    onVideoProgressRef.current = onVideoProgress;
  }, [onVideoProgress]);

  const lastPlayTimeRef = useRef<number | null>(null);
  const accumulatedSecondsRef = useRef(0);
  const lastReportAtRef = useRef(Date.now());
  const maxPercentageRef = useRef(0);
  const endedSentRef = useRef(false);

  // Reset bộ đếm khi chuyển sang video khác
  useEffect(() => {
    lastPlayTimeRef.current = null;
    accumulatedSecondsRef.current = 0;
    lastReportAtRef.current = Date.now();
    maxPercentageRef.current = 0;
    endedSentRef.current = false;
  }, [fileUrl]);

  const emitProgress = useCallback((video: HTMLVideoElement, ended: boolean, now = Date.now()) => {
    const callback = onVideoProgressRef.current;
    if (!callback || endedSentRef.current) return;

    const secondsToSend = Math.floor(accumulatedSecondsRef.current);
    accumulatedSecondsRef.current -= secondsToSend; // giữ phần lẻ cho lần gửi kế tiếp

    if (ended) {
      endedSentRef.current = true;
      lastReportAtRef.current = now;
      callback({ percentage: 100, timeSpentSeconds: secondsToSend, ended: true });
      return;
    }

    if (!Number.isFinite(video.duration) || video.duration <= 0) return;

    // Chặn ở 99% khi chưa kết thúc để tránh đánh dấu hoàn thành sớm do làm tròn
    const currentPct = Math.min(99, Math.floor((video.currentTime / video.duration) * 100));
    if (currentPct > maxPercentageRef.current) {
      maxPercentageRef.current = currentPct;
    }

    if (maxPercentageRef.current <= 0 && secondsToSend <= 0) return;

    lastReportAtRef.current = now;
    callback({
      percentage: maxPercentageRef.current,
      timeSpentSeconds: secondsToSend,
      ended: false,
    });
  }, []);

  const accumulateDelta = useCallback((video: HTMLVideoElement) => {
    if (lastPlayTimeRef.current !== null && !video.seeking && !video.paused) {
      const delta = video.currentTime - lastPlayTimeRef.current;
      // Chỉ cộng dồn bước tiến hợp lệ, bỏ qua bước nhảy do tua
      if (delta > 0 && delta <= 5) {
        accumulatedSecondsRef.current += delta;
      }
    }
    lastPlayTimeRef.current = video.currentTime;
  }, []);

  const handlePlay = useCallback((e: SyntheticEvent<HTMLVideoElement>) => {
    lastPlayTimeRef.current = e.currentTarget.currentTime;
  }, []);

  const handleSeeking = useCallback(() => {
    lastPlayTimeRef.current = null;
  }, []);

  const handleSeeked = useCallback((e: SyntheticEvent<HTMLVideoElement>) => {
    lastPlayTimeRef.current = e.currentTarget.currentTime;
  }, []);

  const handleTimeUpdate = useCallback((e: SyntheticEvent<HTMLVideoElement>) => {
    const video = e.currentTarget;
    if (endedSentRef.current) return;

    accumulateDelta(video);

    const now = Date.now();
    if (now - lastReportAtRef.current >= REPORT_INTERVAL_MS) {
      emitProgress(video, false, now);
    }
  }, [accumulateDelta, emitProgress]);

  const handlePause = useCallback((e: SyntheticEvent<HTMLVideoElement>) => {
    const video = e.currentTarget;
    lastPlayTimeRef.current = null;
    if (!video.ended) {
      emitProgress(video, false);
    }
  }, [emitProgress]);

  const handleEnded = useCallback((e: SyntheticEvent<HTMLVideoElement>) => {
    const video = e.currentTarget;
    if (lastPlayTimeRef.current !== null && !video.seeking) {
      const delta = video.currentTime - lastPlayTimeRef.current;
      if (delta > 0 && delta <= 5) {
        accumulatedSecondsRef.current += delta;
      }
    }
    lastPlayTimeRef.current = null;
    emitProgress(video, true);
  }, [emitProgress]);

  // Chuyển đổi URL tương đối (/uploads/...) thành URL tuyệt đối
  // Cần thiết cho Office Viewer vì nó yêu cầu URL tuyệt đối
  const absoluteUrl = useMemo(() => {
    if (!fileUrl) return '';
    if (fileUrl.startsWith('http')) return fileUrl;
    return `${window.location.origin}${fileUrl.startsWith('/') ? '' : '/'}${fileUrl}`;
  }, [fileUrl]);

  const ext = useMemo(() => (fileUrl ? getExtension(fileUrl) : ''), [fileUrl]);

  if (!fileUrl) {
    return (
      <div className={`flex flex-col items-center justify-center p-10 bg-slate-50 h-full min-h-[400px] ${className}`}>
        <Empty description="Chưa có tài liệu đính kèm hoặc file không hợp lệ" />
      </div>
    );
  }

  // ==========================================
  // 1. RENDER PDF
  // ==========================================
  if (ext === 'pdf') {
    return (
      <div className={`w-full h-full min-h-[600px] bg-slate-100 ${className}`}>
        <iframe
          src={`${fileUrl}#toolbar=0`}
          title={fileName || 'PDF Document'}
          width="100%"
          height="100%"
          className="border-0"
        />
      </div>
    );
  }

  // ==========================================
  // 2. RENDER VIDEO (MP4, WEBM, MOV)
  // ==========================================
  if (['mp4', 'webm', 'mov'].includes(ext)) {
    return (
      <div className={`w-full h-full min-h-[400px] bg-black flex items-center justify-center ${className}`}>
        <video
          key={fileUrl}
          src={fileUrl}
          controls
          controlsList="nodownload"
          className="w-full max-h-[80vh]"
          preload="metadata"
          onPlay={handlePlay}
          onSeeking={handleSeeking}
          onSeeked={handleSeeked}
          onTimeUpdate={handleTimeUpdate}
          onPause={handlePause}
          onEnded={handleEnded}
        >
          Trình duyệt của bạn không hỗ trợ thẻ video.
        </video>
      </div>
    );
  }

  // ==========================================
  // 3. RENDER WORD (.doc, .docx)
  // ==========================================
  if (['doc', 'docx'].includes(ext)) {
    const officeViewerUrl = `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(absoluteUrl)}`;

    return (
      <div className={`w-full h-full min-h-[600px] flex flex-col bg-white ${className}`}>
        <div className="bg-blue-50 px-4 py-3 border-b border-blue-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-blue-800 font-medium">
            <FileWordOutlined /> Đang xem tài liệu Word (Yêu cầu Internet)
          </div>
          <Button
            type="link"
            href={fileUrl}
            target="_blank"
            className="text-blue-600 p-0"
          >
            Tải xuống
          </Button>
        </div>
        <iframe
          src={officeViewerUrl}
          title={fileName || 'Word Document'}
          width="100%"
          height="100%"
          className="border-0 flex-1"
        />
      </div>
    );
  }

  // ==========================================
  // 4. CÁC ĐỊNH DẠNG KHÁC (XLS, PPT, ZIP...) -> Chỉ cho tải về
  // ==========================================
  return (
    <div className={`flex flex-col items-center justify-center p-10 bg-slate-50 h-full min-h-[400px] ${className}`}>
      <div className="w-16 h-16 rounded-full bg-slate-200 flex items-center justify-center mb-4">
        <FileTextOutlined className="text-3xl text-slate-400" />
      </div>
      <Title level={5} className="!mb-2">Không hỗ trợ xem trước</Title>
      <p className="text-slate-500 mb-6 text-center max-w-md">
        Định dạng <b>.{ext}</b> không được hỗ trợ xem trực tiếp trên trình duyệt.
      </p>
      <Button
        type="primary"
        icon={<DownloadOutlined />}
        href={fileUrl}
        target="_blank"
        className="!rounded-lg"
      >
        Tải xuống tài liệu
      </Button>
    </div>
  );
};

export default DocumentViewer;