import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ScanFace,
  Sparkles,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { faceAttendanceApi } from '../../services/api/faceAttendanceApi';
import type { AiEnrollResponse } from '../../services/types/face';

export interface EnrollStudentInfo {
  id: number;
  studentCode?: string;
  fullName?: string;
}

interface StudentFaceEnrollModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: EnrollStudentInfo | null;
  onSuccess?: (result: AiEnrollResponse) => void;
}

type InputMode = 'UPLOAD' | 'WEBCAM';

export const StudentFaceEnrollModal: React.FC<StudentFaceEnrollModalProps> = ({
  isOpen,
  onClose,
  student,
  onSuccess,
}) => {
  const [mode, setMode] = useState<InputMode>('UPLOAD');
  const [imageFile, setImageFile] = useState<File | Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [enrollResult, setEnrollResult] = useState<AiEnrollResponse | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopWebcam = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  }, []);

  const clearPreview = useCallback(() => {
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setImageFile(null);
  }, []);

  const resetAll = useCallback(() => {
    stopWebcam();
    clearPreview();
    setMode('UPLOAD');
    setSubmitting(false);
    setErrorMsg(null);
    setEnrollResult(null);
    setCameraError(null);
  }, [clearPreview, stopWebcam]);

  useEffect(() => {
    if (!isOpen) {
      resetAll();
    }
  }, [isOpen, resetAll]);

  useEffect(() => {
    if (!isOpen || mode !== 'WEBCAM' || previewUrl) {
      stopWebcam();
      return;
    }

    let cancelled = false;
    setCameraError(null);

    navigator.mediaDevices
      ?.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setCameraReady(true);
      })
      .catch(() => {
        if (!cancelled) {
          setCameraError(
            'Không thể truy cập camera. Vui lòng cấp quyền trình duyệt hoặc chuyển sang tải ảnh lên.',
          );
        }
      });

    return () => {
      cancelled = true;
      stopWebcam();
    };
  }, [isOpen, mode, previewUrl, stopWebcam]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen || !student) return null;

  const handleSelectFile = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Vui lòng chọn định dạng tệp hình ảnh (JPG, PNG, WEBP).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Dung lượng ảnh tối đa là 5MB.');
      return;
    }

    clearPreview();
    setErrorMsg(null);
    setEnrollResult(null);
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleCaptureWebcam = () => {
    const video = videoRef.current;
    if (!video || !cameraReady) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Lật ngược lại trục ngang để ảnh lưu đúng chiều thực tế
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        clearPreview();
        setErrorMsg(null);
        setEnrollResult(null);
        setImageFile(blob);
        setPreviewUrl(URL.createObjectURL(blob));
        stopWebcam();
      },
      'image/jpeg',
      0.92,
    );
  };

  const handleSubmit = async () => {
    if (!imageFile || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const fileName =
        imageFile instanceof File
          ? imageFile.name
          : `${student.studentCode || `student-${student.id}`}-capture.jpg`;

      const res = await faceAttendanceApi.enrollStudentFace(student.id, imageFile, fileName);
      setEnrollResult(res);
      onSuccess?.(res);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string; detail?: string } }; message?: string };
      const message =
        axiosErr?.response?.data?.message ||
        axiosErr?.response?.data?.detail ||
        axiosErr?.message ||
        'Đăng ký dữ liệu khuôn mặt thất bại. Vui lòng thử lại.';
      setErrorMsg(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div
        className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-100 bg-slate-50/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600/10 text-indigo-600">
              <ScanFace className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-semibold text-slate-900">
                  Đăng ký dữ liệu khuôn mặt mẫu
                </h3>
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 ring-1 ring-inset ring-indigo-600/20">
                  <Sparkles className="h-3 w-3" /> Face AI
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Học viên:{' '}
                <span className="font-medium text-slate-700">
                  {student.fullName || `Học viên #${student.id}`}
                </span>
                {student.studentCode && (
                  <span className="ml-1.5 rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                    {student.studentCode}
                  </span>
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/60 hover:text-slate-600 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 p-6">
          {/* Mode Switcher */}
          <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('UPLOAD');
                setErrorMsg(null);
              }}
              className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-medium transition ${
                mode === 'UPLOAD'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              Tải ảnh chân dung
            </button>
            <button
              type="button"
              onClick={() => {
                clearPreview();
                setEnrollResult(null);
                setErrorMsg(null);
                setMode('WEBCAM');
              }}
              className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-medium transition ${
                mode === 'WEBCAM'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Camera className="h-3.5 w-3.5" />
              Chụp qua Webcam
            </button>
          </div>

          {/* Viewport Area */}
          {previewUrl ? (
            <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
              <img
                src={previewUrl}
                alt="Preview khuôn mặt học viên"
                className="mx-auto max-h-72 w-auto object-contain"
              />
              {!submitting && (
                <button
                  type="button"
                  onClick={() => {
                    clearPreview();
                    setEnrollResult(null);
                    setErrorMsg(null);
                  }}
                  className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-xs transition hover:bg-slate-900"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Chọn / Chụp lại
                </button>
              )}
            </div>
          ) : mode === 'UPLOAD' ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleSelectFile(e.dataTransfer.files?.[0]);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition ${
                isDragging
                  ? 'border-indigo-500 bg-indigo-50/60'
                  : 'border-slate-300 bg-slate-50/50 hover:border-indigo-400 hover:bg-slate-50'
              }`}
            >
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-xs ring-1 ring-slate-200">
                <Upload className="h-5 w-5 text-indigo-600" />
              </div>
              <p className="text-sm font-medium text-slate-800">
                Kéo thả ảnh vào đây hoặc <span className="text-indigo-600">chọn tệp từ máy</span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Hỗ trợ JPG, PNG, WEBP (tối đa 5MB). Ảnh chỉ chứa duy nhất 1 khuôn mặt rõ nét.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleSelectFile(e.target.files?.[0])}
              />
            </div>
          ) : (
            <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
              {cameraError ? (
                <div className="flex h-64 flex-col items-center justify-center p-6 text-center text-xs text-rose-300">
                  <AlertCircle className="mb-2 h-6 w-6 text-rose-400" />
                  {cameraError}
                </div>
              ) : (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="h-64 w-full -scale-x-100 object-cover"
                  />
                  {/* Khung định vị khuôn mặt */}
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="h-44 w-36 rounded-full border-2 border-dashed border-indigo-400/80 shadow-[0_0_0_9999px_rgba(15,23,42,0.35)]" />
                  </div>
                  <div className="absolute bottom-3 inset-x-0 flex justify-center">
                    <button
                      type="button"
                      onClick={handleCaptureWebcam}
                      disabled={!cameraReady}
                      className="inline-flex items-center gap-2 rounded-full bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-lg transition hover:bg-indigo-500 disabled:opacity-50"
                    >
                      <Camera className="h-4 w-4" />
                      Chụp ảnh khuôn mặt
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Quy chuẩn ảnh */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <span className="font-semibold text-slate-800">Lưu ý chất lượng mẫu: </span>
            Chụp chính diện, đủ ánh sáng, không đeo khẩu trang/kính râm và không có người khác trong khung hình.
          </div>

          {/* Error Alert */}
          {errorMsg && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <div>
                <p className="font-semibold">Không thể lưu dữ liệu khuôn mặt</p>
                <p className="mt-0.5 text-rose-600">{errorMsg}</p>
              </div>
            </div>
          )}

          {/* Success Result Card */}
          {enrollResult && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Trích xuất và lưu vector khuôn mặt thành công
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-lg bg-white px-3 py-2 ring-1 ring-emerald-200/70">
                  <p className="text-[11px] text-slate-500">Mã định danh</p>
                  <p className="mt-0.5 font-mono font-semibold text-slate-800">
                    {enrollResult.studentCode}
                  </p>
                </div>
                <div className="rounded-lg bg-white px-3 py-2 ring-1 ring-emerald-200/70">
                  <p className="text-[11px] text-slate-500">Độ tin cậy phát hiện</p>
                  <p className="mt-0.5 font-semibold text-emerald-700">
                    {(enrollResult.detScore * 100).toFixed(1)}%
                  </p>
                </div>
                <div className="rounded-lg bg-white px-3 py-2 ring-1 ring-emerald-200/70">
                  <p className="text-[11px] text-slate-500">Mã mẫu (Sample)</p>
                  <p className="mt-0.5 font-mono font-semibold text-slate-800">
                    #{enrollResult.sampleId}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/70 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            {enrollResult ? 'Đóng' : 'Hủy bỏ'}
          </button>
          {!enrollResult && (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!imageFile || submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Đang xử lý AI...
                </>
              ) : (
                <>
                  <UserCheck className="h-3.5 w-3.5" />
                  Lưu khuôn mặt mẫu
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};