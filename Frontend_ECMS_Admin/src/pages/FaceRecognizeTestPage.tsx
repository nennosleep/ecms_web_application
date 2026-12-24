import React, { useCallback, useEffect, useRef, useState } from 'react';

interface RawFaceMatch {
  face_index?: number;
  faceIndex?: number;
  external_student_id?: number | null;
  externalStudentId?: number | null;
  student_id?: number | null;
  studentId?: number | null;
  student_code?: string | null;
  studentCode?: string | null;
  full_name?: string | null;
  fullName?: string | null;
  student_name?: string | null;
  studentName?: string | null;
  similarity?: number;
  confidence?: number;
  status: 'MATCHED' | 'UNCERTAIN' | 'UNKNOWN' | string;
}

interface AiRecognizeResponse {
  matches?: RawFaceMatch[];
  results?: RawFaceMatch[];
  faces?: RawFaceMatch[];
  detail?: unknown;
}

interface RosterEntry {
  studentId: number;
  studentCode?: string | null;
  fullName: string;
  bestSimilarity: number;
  matchedAt: string;
}

const DEFAULT_AI_URL = 'http://127.0.0.1:8001/api/v1/faces/recognize';
const DEFAULT_INTERNAL_KEY = 'ecms-secret-key';

export const FaceRecognizeTestPage: React.FC = () => {
  const [aiUrl] = useState(DEFAULT_AI_URL);
  const [internalKey] = useState(DEFAULT_INTERNAL_KEY);
  
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isProcessingFrame, setIsProcessingFrame] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false); // Trạng thái nhận diện thành công

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastLatencyMs, setLastLatencyMs] = useState<number | null>(null);
  const [matchedRoster, setMatchedRoster] = useState<Record<number, RosterEntry>>({});

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const isCameraActiveRef = useRef(false);
  const inFlightRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  const scanOneFrame = useCallback(async () => {
    if (!isCameraActiveRef.current || inFlightRef.current) return;

    const video = videoRef.current;
    const captureCanvas = captureCanvasRef.current;
    if (!video || !captureCanvas || video.readyState < 2) {
      timerRef.current = window.setTimeout(scanOneFrame, 500);
      return;
    }

    // Cắt ảnh theo đúng vùng khung (frame) ở giữa để tăng độ chính xác
    // Ảnh gốc 1280x720, khung ở giữa khoảng 400x500
    const videoW = video.videoWidth || 1280;
    const videoH = video.videoHeight || 720;
    
    // Tỷ lệ khung (ví dụ 3:4)
    const cropW = videoW * 0.4; 
    const cropH = videoH * 0.7;
    const startX = (videoW - cropW) / 2;
    const startY = (videoH - cropH) / 2;

    captureCanvas.width = 480; // Gửi ảnh độ phân giải vừa phải
    captureCanvas.height = 640;
    const ctx = captureCanvas.getContext('2d');
    if (!ctx) return;

    // Vẽ phần ảnh nằm trong khung
    ctx.drawImage(
      video,
      startX, startY, cropW, cropH, // Cắt từ video
      0, 0, captureCanvas.width, captureCanvas.height // Vẽ vào canvas
    );

    inFlightRef.current = true;
    setIsProcessingFrame(true);

    captureCanvas.toBlob(
      async (blob) => {
        if (!blob) {
          inFlightRef.current = false;
          setIsProcessingFrame(false);
          return;
        }

        const startTime = performance.now();
        try {
          const formData = new FormData();
          formData.append('image', blob, `live_frame_${Date.now()}.jpg`);

          const res = await fetch(aiUrl, {
            method: 'POST',
            headers: {
              'X-Internal-Key': internalKey,
            },
            body: formData,
          });

          const data: AiRecognizeResponse = await res.json();
          if (!res.ok) {
            throw new Error(data.detail ? JSON.stringify(data.detail) : 'Lỗi server');
          }

          const elapsed = Math.round(performance.now() - startTime);
          setLastLatencyMs(elapsed);
          setErrorMsg(null);

          const faces = data.matches ?? data.results ?? data.faces ?? [];
          
          // Tìm xem có ai khớp trong khung không
          const matchedInFrame = faces.filter(
            (f) =>
              f.status === 'MATCHED' &&
              (f.external_student_id ?? f.externalStudentId ?? f.student_id ?? f.studentId)
          );

          if (matchedInFrame.length > 0) {
            // Có người khớp -> Cập nhật UI
            setIsSuccess(true);
            setMatchedRoster((prev) => {
              const next = { ...prev };
              for (const f of matchedInFrame) {
                const sid = Number(
                  f.external_student_id ?? f.externalStudentId ?? f.student_id ?? f.studentId
                );
                const sim = f.similarity ?? f.confidence ?? 0;
                const code = f.student_code ?? f.studentCode;
                const name =
                  f.full_name ??
                  f.fullName ??
                  f.student_name ??
                  f.studentName ??
                  (code ? `Học viên ${code}` : `Học viên #${sid}`);

                const existing = next[sid];
                if (!existing || sim > existing.bestSimilarity) {
                  next[sid] = {
                    studentId: sid,
                    studentCode: code,
                    fullName: name,
                    bestSimilarity: sim,
                    matchedAt: existing?.matchedAt ?? new Date().toLocaleTimeString('vi-VN'),
                  };
                }
              }
              return next;
            });

            // Dừng quét nếu đã tìm thấy (tuỳ nghiệp vụ, có thể bỏ dòng này để quét liên tục)
            // isCameraActiveRef.current = false; 
          } else {
             // Nếu trước đó đang báo xanh mà giờ không thấy -> trả về bình thường
             setIsSuccess(false);
          }

        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Lỗi kết nối AI.';
          setErrorMsg(message);
          setIsSuccess(false);
        } finally {
          inFlightRef.current = false;
          setIsProcessingFrame(false);
          if (isCameraActiveRef.current) {
            // Quét lại sau 1 giây
            timerRef.current = window.setTimeout(scanOneFrame, 1000);
          }
        }
      },
      'image/jpeg',
      0.85
    );
  }, [aiUrl, internalKey]);

  const stopCamera = useCallback(() => {
    isCameraActiveRef.current = false;
    setIsCameraActive(false);
    if (timerRef.current) clearTimeout(timerRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const startCamera = async () => {
    setErrorMsg(null);
    setIsSuccess(false);
    setMatchedRoster({});
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      isCameraActiveRef.current = true;
      setIsCameraActive(true);

      timerRef.current = window.setTimeout(scanOneFrame, 500);
    } catch {
      setErrorMsg('Không thể mở Webcam.');
    }
  };

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const rosterList = Object.values(matchedRoster);

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-6">
      <div className="mx-auto max-w-4xl space-y-6">
        
        {/* Header */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Điểm Danh Khuôn Mặt</h1>
            <p className="mt-1 text-sm text-slate-500">
              Vui lòng đặt khuôn mặt vào giữa khung hình.
            </p>
          </div>
          <div className="flex gap-2">
            {!isCameraActive ? (
              <button onClick={startCamera} className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500">
                Mở Camera
              </button>
            ) : (
              <button onClick={stopCamera} className="rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-rose-500">
                Tắt Camera
              </button>
            )}
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-700">
            {errorMsg}
          </div>
        )}

        {/* Khung Camera */}
        <div className="relative flex min-h-[400px] items-center justify-center overflow-hidden rounded-3xl border-4 border-slate-800 bg-slate-900 shadow-xl">
          <div className={`relative ${isCameraActive ? 'block' : 'hidden'}`}>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="block max-h-[600px] w-auto transform -scale-x-100"
            />
          </div>

          {!isCameraActive && (
            <div className="p-8 text-center text-slate-400">
              <p className="text-sm font-medium">Camera đang tắt</p>
            </div>
          )}

          {/* 👇 KHUNG CỐ ĐỊNH Ở GIỮA MÀN HÌNH 👇 */}
          {isCameraActive && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div 
                className={`relative w-[250px] h-[350px] rounded-[40px] border-4 transition-colors duration-300 ${
                  isSuccess ? 'border-emerald-500 shadow-[0_0_20px_rgba(16,185,129,0.5)]' : 'border-slate-300/60'
                }`}
              >
                {/* 4 góc nhọn trang trí */}
                <div className={`absolute -top-1 -left-1 w-8 h-8 border-t-4 border-l-4 rounded-tl-[40px] ${isSuccess ? 'border-emerald-500' : 'border-indigo-400'}`} />
                <div className={`absolute -top-1 -right-1 w-8 h-8 border-t-4 border-r-4 rounded-tr-[40px] ${isSuccess ? 'border-emerald-500' : 'border-indigo-400'}`} />
                <div className={`absolute -bottom-1 -left-1 w-8 h-8 border-b-4 border-l-4 rounded-bl-[40px] ${isSuccess ? 'border-emerald-500' : 'border-indigo-400'}`} />
                <div className={`absolute -bottom-1 -right-1 w-8 h-8 border-b-4 border-r-4 rounded-br-[40px] ${isSuccess ? 'border-emerald-500' : 'border-indigo-400'}`} />

                {/* Hiệu ứng quét Line */}
                {isProcessingFrame && !isSuccess && (
                  <div className="absolute top-0 left-0 w-full h-1 bg-indigo-400/50 shadow-[0_0_10px_rgba(99,102,241,0.8)] animate-[scan_2s_ease-in-out_infinite]" />
                )}
              </div>
            </div>
          )}

          {/* Thanh trạng thái */}
          {isCameraActive && (
            <div className={`absolute top-4 left-1/2 transform -translate-x-1/2 flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium text-white shadow-lg backdrop-blur-md transition-colors ${
              isSuccess ? 'bg-emerald-600/90' : 'bg-slate-900/80'
            }`}>
              <span className={`h-2.5 w-2.5 rounded-full ${isSuccess ? 'bg-white' : isProcessingFrame ? 'bg-amber-400 animate-ping' : 'bg-indigo-400 animate-pulse'}`} />
              <span>
                {isSuccess ? 'Đã nhận diện thành công!' : isProcessingFrame ? 'Đang quét khuôn mặt...' : 'Sẵn sàng'}
              </span>
              {lastLatencyMs !== null && !isSuccess && (
                <span className="font-mono text-xs text-slate-300">({lastLatencyMs}ms)</span>
              )}
            </div>
          )}
        </div>

        <canvas ref={captureCanvasRef} className="hidden" />

        {/* Kết quả */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-3">
            Kết quả nhận diện ({rosterList.length})
          </h2>
          {rosterList.length === 0 ? (
            <p className="text-sm text-slate-500">Chưa phát hiện khuôn mặt nào khớp.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {rosterList.map((item) => (
                <div key={item.studentId} className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{item.fullName}</p>
                    <p className="text-xs text-slate-500">Mã: {item.studentCode || 'N/A'}</p>
                  </div>
                  <span className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white shadow-sm">
                    {(item.bestSimilarity * 100).toFixed(0)}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* CSS cho hiệu ứng quét */}
      <style>{`
        @keyframes scan {
          0% { top: 0; opacity: 0; }
          10% { opacity: 1; }
          90% { opacity: 1; }
          100% { top: 100%; opacity: 0; }
        }
      `}</style>
    </div>
  );
};

export default FaceRecognizeTestPage;