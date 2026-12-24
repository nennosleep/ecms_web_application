import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, Button, Empty, Input, Modal, Select, Space, Switch, Table, Tag, Tooltip, Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  CameraOutlined,
  CheckCircleOutlined,
  PauseCircleOutlined,
  ReloadOutlined,
  SaveOutlined,
  ScanOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';
import { enrollmentApi } from '@/services/api/enrollment';
import { showError } from '@/utils/errorHelper';
import type {
  AttendanceMatrixSession,
  AttendanceMatrixStudent,
  AttendanceRecordResponse,
  AttendanceStatus,
} from '@/services/types/enrollment';
import { ATTENDANCE_STATUS_COLOR, ATTENDANCE_STATUS_LABEL } from '../course/SessionAttendanceEditor';

const { Text } = Typography;

const FACE_AI_URL = `${(import.meta.env.VITE_FACE_AI_BASE_URL || 'http://127.0.0.1:8001').replace(/\/$/, '')}/api/v1/faces/recognize`;
const FACE_AI_INTERNAL_KEY = import.meta.env.VITE_FACE_AI_INTERNAL_KEY || 'ecms-secret-key';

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

interface RosterRow extends AttendanceRecordResponse {
  studentId?: number | null;
  accountId?: number | null;
  userId?: number | null;
  email?: string | null;
  originalStatus: AttendanceStatus;
  detectedByAi: boolean;
  similarity?: number;
  detectedAt?: string;
}

interface LastDetectedBanner {
  name: string;
  code?: string | null;
  similarity: number;
  inClass: boolean;
}

interface FaceAttendanceModalProps {
  open: boolean;
  courseId: number;
  sessions: AttendanceMatrixSession[];
  matrixStudents: AttendanceMatrixStudent[];
  defaultSessionId?: number | null;
  onClose: () => void;
  onSaved?: () => void;
}

const normalizeName = (val?: string | null): string =>
  (val ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

export default function FaceAttendanceModal({
  open,
  courseId,
  sessions,
  matrixStudents,
  defaultSessionId,
  onClose,
  onSaved,
}: FaceAttendanceModalProps) {
  const editableSessions = useMemo(
    () => sessions.filter((s) => s.editable),
    [sessions],
  );

  // Thống kê số lượng đã điểm danh của từng buổi từ dữ liệu ma trận để hiển thị & chọn đúng buổi
  const sessionProgressMap = useMemo(() => {
    const map = new Map<number, { marked: number; present: number; total: number }>();
    const total = matrixStudents.length;
    sessions.forEach((s) => {
      let marked = 0;
      let present = 0;
      matrixStudents.forEach((st) => {
        const status = st.cells?.[String(s.sessionId)]?.status;
        if (status && status !== 'NOT_MARKED') {
          marked += 1;
          if (status === 'PRESENT') present += 1;
        }
      });
      map.set(s.sessionId, { marked, present, total });
    });
    return map;
  }, [sessions, matrixStudents]);

  const [selectedSessionId, setSelectedSessionId] = useState<number | null>(null);
  const [roster, setRoster] = useState<RosterRow[]>([]);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [editDeadline, setEditDeadline] = useState<string | null>(null);

  // Camera & AI states
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isProcessingFrame, setIsProcessingFrame] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [autoScan, setAutoScan] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastLatencyMs, setLastLatencyMs] = useState<number | null>(null);
  const [lastDetected, setLastDetected] = useState<LastDetectedBanner | null>(null);
  const [outsideWarning, setOutsideWarning] = useState<string | null>(null);
  const [excusedWarning, setExcusedWarning] = useState<string | null>(null);

  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | undefined>(undefined);
  const [appendAiNote, setAppendAiNote] = useState(false);
  const [rosterFilter, setRosterFilter] = useState<'all' | 'ai' | 'unmarked' | 'present'>('all');
  const [search, setSearch] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const isCameraActiveRef = useRef(false);
  const autoScanRef = useRef(true);
  const inFlightRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    autoScanRef.current = autoScan;
  }, [autoScan]);

  // Chọn buổi học mặc định hợp lý khi mở modal
  useEffect(() => {
    if (!open) return;
    setOutsideWarning(null);
    setExcusedWarning(null);
    setErrorMsg(null);
    setLastDetected(null);
    setIsSuccess(false);
    setSearch('');
    setRosterFilter('all');

    if (editableSessions.length === 0) {
      setSelectedSessionId(null);
      return;
    }

    // 1. Nếu bấm từ cột buổi học cụ thể trên ma trận
    if (defaultSessionId && editableSessions.some((s) => s.sessionId === defaultSessionId)) {
      setSelectedSessionId(defaultSessionId);
      return;
    }

    // 2. Nếu có buổi học diễn ra đúng ngày hôm nay
    const todayStr = dayjs().format('YYYY-MM-DD');
    const todaySession = editableSessions.find(
      (s) => s.sessionDate && dayjs(s.sessionDate).format('YYYY-MM-DD') === todayStr,
    );
    if (todaySession) {
      setSelectedSessionId(todaySession.sessionId);
      return;
    }

    // 3. Ưu tiên buổi đang điểm danh dở (đã có ít nhất 1 HV được chấm và vẫn còn HV chưa điểm danh)
    const inProgressSession = editableSessions.find((s) => {
      const prog = sessionProgressMap.get(s.sessionId);
      return prog && prog.marked > 0 && prog.marked < prog.total;
    });
    if (inProgressSession) {
      setSelectedSessionId(inProgressSession.sessionId);
      return;
    }

    // 4. Nếu các buổi trước đã điểm danh xong hết, chọn buổi chưa điểm danh đầu tiên
    const firstUnmarkedSession = editableSessions.find((s) => {
      const prog = sessionProgressMap.get(s.sessionId);
      return !prog || prog.marked === 0;
    });
    if (firstUnmarkedSession) {
      setSelectedSessionId(firstUnmarkedSession.sessionId);
      return;
    }

    // 5. Fallback về buổi đầu tiên (không nhảy xuống buổi cuối)
    setSelectedSessionId(editableSessions[0].sessionId);
  }, [open, defaultSessionId, editableSessions, sessionProgressMap]);

  // Tải danh sách điểm danh thật của buổi học đang chọn
  const loadSessionRoster = useCallback(async (sessionId: number) => {
    setLoadingRoster(true);
    setDirty(false);
    setOutsideWarning(null);
    setExcusedWarning(null);
    try {
      const res = await enrollmentApi.sessionAttendance(courseId, sessionId);
      setEditDeadline(res.editDeadline ?? null);

      const matrixByEnrollment = new Map<number, AttendanceMatrixStudent>();
      matrixStudents.forEach((st) => matrixByEnrollment.set(st.enrollmentId, st));

      const rows: RosterRow[] = (res.records ?? []).map((rec) => {
        const mStudent = matrixByEnrollment.get(rec.enrollmentId);
        const recAny = rec as unknown as Record<string, unknown>;
        const matAny = mStudent as unknown as Record<string, unknown> | undefined;

        return {
          ...rec,
          studentId: Number(recAny.studentId ?? matAny?.studentId ?? 0) || null,
          accountId: Number(recAny.accountId ?? matAny?.accountId ?? 0) || null,
          userId: Number(recAny.userId ?? matAny?.userId ?? 0) || null,
          studentCode: rec.studentCode ?? mStudent?.studentCode ?? null,
          studentName: rec.studentName ?? mStudent?.studentName ?? null,
          email: mStudent?.email ?? null,
          originalStatus: rec.status,
          detectedByAi: false,
        };
      });

      setRoster(rows);
    } catch (err) {
      showError(err, 'Không tải được danh sách học viên của buổi học');
    } finally {
      setLoadingRoster(false);
    }
  }, [courseId, matrixStudents]);

  useEffect(() => {
    if (open && selectedSessionId != null) {
      void loadSessionRoster(selectedSessionId);
    }
  }, [open, selectedSessionId, loadSessionRoster]);

  // Đối chiếu kết quả MATCHED từ AI với danh sách lớp
  const applyMatchedFaces = useCallback((matchedInFrame: RawFaceMatch[]) => {
    setRoster((prevRoster) => {
      let changed = false;
      const nextRoster = prevRoster.map((row) => ({ ...row }));

      for (const f of matchedInFrame) {
        const sid = Number(
          f.external_student_id ?? f.externalStudentId ?? f.student_id ?? f.studentId ?? 0,
        ) || null;
        const rawSim = f.similarity ?? f.confidence ?? 0;
        const sim = rawSim > 1 ? rawSim / 100 : rawSim;
        const code = (f.student_code ?? f.studentCode ?? '').trim();
        const aiName =
          f.full_name ??
          f.fullName ??
          f.student_name ??
          f.studentName ??
          (code ? `Học viên ${code}` : sid ? `Học viên #${sid}` : 'Học viên');

        const idx = nextRoster.findIndex((r) => {
          if (sid != null) {
            if (r.studentId === sid || r.accountId === sid || r.userId === sid) {
              return true;
            }
          }
          if (code && r.studentCode && r.studentCode.trim().toUpperCase() === code.toUpperCase()) {
            return true;
          }
          if (!sid && !code && aiName && r.studentName) {
            return normalizeName(r.studentName) === normalizeName(aiName);
          }
          return false;
        });

        if (idx === -1) {
          setLastDetected({
            name: aiName,
            code: code || (sid ? `ID #${sid}` : null),
            similarity: sim,
            inClass: false,
          });
          setOutsideWarning(
            `AI nhận diện được ${aiName}${code ? ` (${code})` : sid ? ` (ID #${sid})` : ''} (${Math.round(sim * 100)}%) nhưng không có trong danh sách lớp này.`,
          );
          continue;
        }

        const matchedRow = nextRoster[idx];
        const displayName = matchedRow.studentName || aiName;

        setLastDetected({
          name: displayName,
          code: matchedRow.studentCode || code,
          similarity: sim,
          inClass: true,
        });

        if (matchedRow.leaveRequestStatus === 'APPROVED') {
          setExcusedWarning(
            `Học viên ${displayName} đang có đơn nghỉ phép đã duyệt (Vắng có phép) — giữ nguyên trạng thái.`,
          );
          continue;
        }

        if (matchedRow.status === 'PRESENT') {
          if (sim > (matchedRow.similarity ?? 0)) {
            nextRoster[idx] = { ...matchedRow, similarity: sim };
            changed = true;
          }
          continue;
        }

        const aiTag = `[Face AI ${Math.round(sim * 100)}% - ${dayjs().format('HH:mm')}]`;
        const updatedNote = appendAiNote
          ? (matchedRow.note ? `${matchedRow.note} ${aiTag}` : aiTag)
          : matchedRow.note;

        nextRoster[idx] = {
          ...matchedRow,
          status: 'PRESENT',
          note: updatedNote,
          detectedByAi: true,
          similarity: sim,
          detectedAt: new Date().toLocaleTimeString('vi-VN'),
        };
        changed = true;
      }

      if (changed) {
        setDirty(true);
      }
      return changed ? nextRoster : prevRoster;
    });
  }, [appendAiNote]);

  // Chụp vùng khung giữa và gọi FastAPI /api/v1/faces/recognize
  const scanOneFrame = useCallback(async (manualTrigger = false) => {
    if (!isCameraActiveRef.current || inFlightRef.current) return;
    if (!manualTrigger && !autoScanRef.current) return;

    const video = videoRef.current;
    let captureCanvas = captureCanvasRef.current;
    if (!captureCanvas) {
      captureCanvas = document.createElement('canvas');
      captureCanvasRef.current = captureCanvas;
    }

    if (!video || video.readyState < 2) {
      if (isCameraActiveRef.current && autoScanRef.current) {
        timerRef.current = window.setTimeout(() => void scanOneFrame(false), 500);
      }
      return;
    }

    const videoW = video.videoWidth || 1280;
    const videoH = video.videoHeight || 720;
    const cropW = videoW * 0.4;
    const cropH = videoH * 0.7;
    const startX = (videoW - cropW) / 2;
    const startY = (videoH - cropH) / 2;

    captureCanvas.width = 480;
    captureCanvas.height = 640;
    const ctx = captureCanvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(
      video,
      startX, startY, cropW, cropH,
      0, 0, captureCanvas.width, captureCanvas.height,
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

          const res = await fetch(FACE_AI_URL, {
            method: 'POST',
            headers: {
              'X-Internal-Key': FACE_AI_INTERNAL_KEY,
            },
            body: formData,
          });

          const data: AiRecognizeResponse = await res.json();
          if (!res.ok) {
            throw new Error(data.detail ? JSON.stringify(data.detail) : `Lỗi AI server (${res.status})`);
          }

          const elapsed = Math.round(performance.now() - startTime);
          setLastLatencyMs(elapsed);
          setErrorMsg(null);

          const faces = data.matches ?? data.results ?? data.faces ?? [];
          const matchedInFrame = faces.filter(
            (f) =>
              f.status === 'MATCHED' &&
              (f.external_student_id ?? f.externalStudentId ?? f.student_id ?? f.studentId ?? f.student_code ?? f.studentCode),
          );

          if (matchedInFrame.length > 0) {
            setIsSuccess(true);
            applyMatchedFaces(matchedInFrame);
          } else {
            setIsSuccess(false);
          }
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Lỗi kết nối AI.';
          setErrorMsg(message);
          setIsSuccess(false);
        } finally {
          inFlightRef.current = false;
          setIsProcessingFrame(false);
          if (isCameraActiveRef.current && autoScanRef.current) {
            timerRef.current = window.setTimeout(() => void scanOneFrame(false), 1000);
          }
        }
      },
      'image/jpeg',
      0.85,
    );
  }, [applyMatchedFaces]);

  const stopCamera = useCallback(() => {
    isCameraActiveRef.current = false;
    setIsCameraActive(false);
    setIsProcessingFrame(false);
    setIsSuccess(false);
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(async (deviceId?: string) => {
    setErrorMsg(null);
    setIsSuccess(false);
    stopCamera();
    try {
      const constraints: MediaStreamConstraints = {
        video: deviceId
          ? { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: false,
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      isCameraActiveRef.current = true;
      setIsCameraActive(true);

      const allDevices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = allDevices.filter((d) => d.kind === 'videoinput');
      setDevices(videoInputs);
      if (!deviceId && videoInputs.length > 0) {
        const currentId = stream.getVideoTracks()[0]?.getSettings()?.deviceId;
        if (currentId) setSelectedDeviceId(currentId);
      }

      if (autoScanRef.current) {
        timerRef.current = window.setTimeout(() => void scanOneFrame(false), 500);
      }
    } catch {
      setErrorMsg('Không thể mở Webcam. Vui lòng kiểm tra quyền truy cập camera.');
      setIsCameraActive(false);
    }
  }, [stopCamera, scanOneFrame]);

  useEffect(() => {
    if (isCameraActive && autoScan && !inFlightRef.current) {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => void scanOneFrame(false), 400);
    }
  }, [isCameraActive, autoScan, scanOneFrame]);

  useEffect(() => {
    if (open && editableSessions.length > 0) {
      void startCamera(selectedDeviceId);
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [open, editableSessions.length, startCamera, stopCamera]);

  const updateStudentStatus = (enrollmentId: number, status: AttendanceStatus) => {
    setRoster((prev) =>
      prev.map((row) =>
        row.enrollmentId === enrollmentId
          ? { ...row, status, detectedByAi: status === 'PRESENT' ? row.detectedByAi : false }
          : row,
      ),
    );
    setDirty(true);
  };

  const handleSave = async () => {
    if (selectedSessionId == null) return;
    setSaving(true);
    try {
      await enrollmentApi.saveSessionAttendance(
        courseId,
        selectedSessionId,
        roster.map(({ enrollmentId, status, note }) => ({
          enrollmentId,
          status,
          note: note?.trim() || null,
        })),
      );
      toast.success('Đã lưu kết quả điểm danh Face AI');
      setDirty(false);
      stopCamera();
      onSaved?.();
      onClose();
    } catch (err) {
      showError(err, 'Không lưu được điểm danh');
    } finally {
      setSaving(false);
    }
  };

  const selectedSession = useMemo(
    () => editableSessions.find((s) => s.sessionId === selectedSessionId) ?? null,
    [editableSessions, selectedSessionId],
  );

  const stats = useMemo(() => {
    const present = roster.filter((r) => r.status === 'PRESENT').length;
    const aiCount = roster.filter((r) => r.detectedByAi).length;
    const unmarked = roster.filter((r) => r.status === 'NOT_MARKED').length;
    return { total: roster.length, present, aiCount, unmarked };
  }, [roster]);

  const filteredRoster = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    return roster.filter((r) => {
      if (rosterFilter === 'ai' && !r.detectedByAi) return false;
      if (rosterFilter === 'unmarked' && r.status !== 'NOT_MARKED') return false;
      if (rosterFilter === 'present' && r.status !== 'PRESENT') return false;
      if (!q) return true;
      return `${r.studentName ?? ''} ${r.studentCode ?? ''} ${r.email ?? ''}`
        .toLocaleLowerCase()
        .includes(q);
    });
  }, [roster, rosterFilter, search]);

  const columns: ColumnsType<RosterRow> = [
    {
      title: 'Học viên',
      dataIndex: 'studentName',
      render: (name: string | null, row) => (
        <div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <Text strong>{name || `Ghi danh #${row.enrollmentId}`}</Text>
            {row.detectedByAi && (
              <Tag color="cyan" className="!text-[11px] !px-1.5 !py-0">
                AI {row.similarity ? `${Math.round(row.similarity * 100)}%` : ''}
              </Tag>
            )}
          </div>
          <div className="text-xs text-slate-400">
            {row.studentCode || 'Chưa có mã'}
            {row.detectedAt ? ` · Quét lúc ${row.detectedAt}` : ''}
          </div>
        </div>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      width: 165,
      render: (status: AttendanceStatus, row) => (
        <Select
          size="small"
          className="w-full"
          value={status}
          onChange={(val: AttendanceStatus) => updateStudentStatus(row.enrollmentId, val)}
          options={(Object.entries(ATTENDANCE_STATUS_LABEL) as [AttendanceStatus, string][]).map(
            ([value, label]) => ({
              value,
              label: <Tag color={ATTENDANCE_STATUS_COLOR[value]} className="!mr-0">{label}</Tag>,
              disabled:
                (value === 'EXCUSED' && row.leaveRequestStatus !== 'APPROVED') ||
                (value === 'ABSENT' && row.leaveRequestStatus === 'PENDING') ||
                (row.leaveRequestStatus === 'APPROVED' && value !== 'EXCUSED'),
            }),
          )}
        />
      ),
    },
  ];

  return (
    <Modal
      open={open}
      width={1140}
      style={{ top: 20, maxWidth: 'calc(100vw - 32px)' }}
      title={
        <div className="flex items-center gap-2 flex-wrap pr-6">
          <ScanOutlined className="text-indigo-600" />
          <span>Điểm danh bằng nhận diện khuôn mặt (Face AI)</span>
          {selectedSession && (
            <Tag color="geekblue" className="!m-0">
              Buổi {selectedSession.sessionNumber}
              {selectedSession.sessionDate ? ` · ${dayjs(selectedSession.sessionDate).format('DD/MM/YYYY')}` : ''}
            </Tag>
          )}
        </div>
      }
      onCancel={() => {
        stopCamera();
        onClose();
      }}
      destroyOnHidden
      footer={[
        <Button
          key="cancel"
          onClick={() => {
            stopCamera();
            onClose();
          }}
        >
          Đóng
        </Button>,
        <Button
          key="save"
          type="primary"
          icon={<SaveOutlined />}
          loading={saving}
          disabled={!dirty || selectedSessionId == null}
          onClick={() => void handleSave()}
        >
          Lưu điểm danh ({stats.present}/{stats.total} có mặt)
        </Button>,
      ]}
    >
      {editableSessions.length === 0 ? (
        <Empty
          className="my-10"
          description="Hiện không có buổi học nào đang mở quyền chỉnh sửa điểm danh."
        />
      ) : (
        <div className="space-y-3">
          {/* Thanh chọn buổi học */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-2.5 bg-slate-50 rounded-lg border border-slate-200">
            <div className="flex flex-wrap items-center gap-2">
              <Text strong>Buổi học điểm danh:</Text>
              <Select
                className="w-full sm:w-[330px]"
                value={selectedSessionId ?? undefined}
                onChange={(val: number) => setSelectedSessionId(val)}
                options={editableSessions.map((s) => {
                  const prog = sessionProgressMap.get(s.sessionId);
                  const statusText = prog && prog.marked > 0
                    ? `Đã ĐD ${prog.marked}/${prog.total}`
                    : 'Chưa ĐD';
                  return {
                    value: s.sessionId,
                    label: `Buổi ${s.sessionNumber}${s.sessionDate ? ` · ${dayjs(s.sessionDate).format('DD/MM/YYYY')}` : ''} (${statusText})`,
                  };
                })}
              />
              {editDeadline && (
                <Text type="secondary" className="text-xs">
                  Hạn sửa: {dayjs(editDeadline).format('DD/MM/YYYY HH:mm')}
                </Text>
              )}
            </div>

            <Space wrap>
              <Tooltip title="Tự động ghi độ khớp AI vào cột ghi chú">
                <Space size={6}>
                  <Switch size="small" checked={appendAiNote} onChange={setAppendAiNote} />
                  <Text className="text-xs">Ghi chú độ khớp</Text>
                </Space>
              </Tooltip>
              {selectedSessionId != null && (
                <Button
                  size="small"
                  icon={<ReloadOutlined />}
                  loading={loadingRoster}
                  onClick={() => void loadSessionRoster(selectedSessionId)}
                >
                  Tải lại DS
                </Button>
              )}
            </Space>
          </div>

          {errorMsg && (
            <Alert
              type="error"
              showIcon
              className="[&_.ant-alert-message]:break-words [&_.ant-alert-description]:break-words"
              message="Lỗi kết nối / thiết bị"
              description={errorMsg}
              action={
                <Button size="small" onClick={() => void startCamera(selectedDeviceId)}>
                  Thử lại
                </Button>
              }
            />
          )}

          {outsideWarning && (
            <Alert
              type="warning"
              showIcon
              closable
              icon={<WarningOutlined />}
              className="[&_.ant-alert-message]:break-words"
              message={outsideWarning}
              onClose={() => setOutsideWarning(null)}
            />
          )}

          {excusedWarning && (
            <Alert
              type="info"
              showIcon
              closable
              className="[&_.ant-alert-message]:break-words"
              message={excusedWarning}
              onClose={() => setExcusedWarning(null)}
            />
          )}

          {/* Chia 2 cột: Trái = Camera + Khung giữa, Phải = Danh sách lớp */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Cột trái: Camera */}
            <div className="lg:col-span-6 flex flex-col gap-2.5 min-w-0">
              <div className="relative w-full aspect-[4/3] max-h-[400px] flex items-center justify-center overflow-hidden rounded-2xl border-2 border-slate-800 bg-slate-900 shadow-md">
               <video
  ref={videoRef}
  autoPlay
  playsInline
  muted
  style={{
    transform: 'scaleX(-1)',
    WebkitTransform: 'scaleX(-1)',
  }}
  className={`w-full h-full object-cover ${isCameraActive ? 'block' : 'hidden'}`}
/>

                {!isCameraActive && (
                  <div className="p-8 text-center text-slate-400 flex flex-col items-center gap-2">
                    <CameraOutlined className="text-3xl" />
                    <p className="text-sm font-medium m-0">Camera đang tắt</p>
                    <Button type="primary" size="small" onClick={() => void startCamera(selectedDeviceId)}>
                      Mở Camera
                    </Button>
                  </div>
                )}

                {/* Khung định vị khuôn mặt ở giữa (khớp tỷ lệ crop 40% x 70%) */}
                {isCameraActive && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div
                      className={`relative w-[42%] h-[72%] max-w-[210px] max-h-[285px] rounded-[36px] border-4 transition-colors duration-300 ${
                        isSuccess
                          ? 'border-emerald-500 shadow-[0_0_20px_rgba(16,185,129,0.5)]'
                          : 'border-slate-300/60'
                      }`}
                    >
                      <div className={`absolute -top-1 -left-1 w-7 h-7 border-t-4 border-l-4 rounded-tl-[36px] ${isSuccess ? 'border-emerald-500' : 'border-indigo-400'}`} />
                      <div className={`absolute -top-1 -right-1 w-7 h-7 border-t-4 border-r-4 rounded-tr-[36px] ${isSuccess ? 'border-emerald-500' : 'border-indigo-400'}`} />
                      <div className={`absolute -bottom-1 -left-1 w-7 h-7 border-b-4 border-l-4 rounded-bl-[36px] ${isSuccess ? 'border-emerald-500' : 'border-indigo-400'}`} />
                      <div className={`absolute -bottom-1 -right-1 w-7 h-7 border-b-4 border-r-4 rounded-br-[36px] ${isSuccess ? 'border-emerald-500' : 'border-indigo-400'}`} />

                      {isProcessingFrame && !isSuccess && (
                        <div className="absolute top-0 left-0 w-full h-1 bg-indigo-400/70 shadow-[0_0_10px_rgba(99,102,241,0.8)] animate-[scan_2s_ease-in-out_infinite]" />
                      )}
                    </div>
                  </div>
                )}

                {/* Thanh trạng thái trên cùng */}
                {isCameraActive && (
                  <div className="absolute top-3 inset-x-3 flex justify-center pointer-events-none">
                    <div
                      className={`inline-flex items-center gap-2 max-w-full rounded-full px-3.5 py-1 text-xs font-medium text-white shadow-lg backdrop-blur-md transition-colors ${
                        isSuccess ? 'bg-emerald-600/90' : 'bg-slate-900/80'
                      }`}
                    >
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          isSuccess
                            ? 'bg-white'
                            : isProcessingFrame
                              ? 'bg-amber-400 animate-ping'
                              : 'bg-indigo-400 animate-pulse'
                        }`}
                      />
                      <span className="truncate">
                        {isSuccess
                          ? 'Đã nhận diện thành công!'
                          : isProcessingFrame
                            ? 'Đang quét khuôn mặt...'
                            : autoScan
                              ? 'Sẵn sàng'
                              : 'Tạm dừng tự động'}
                      </span>
                      {lastLatencyMs !== null && !isSuccess && (
                        <span className="font-mono text-[11px] text-slate-300 shrink-0">({lastLatencyMs}ms)</span>
                      )}
                    </div>
                  </div>
                )}

                {/* Banner kết quả dưới đáy khung camera */}
                {isCameraActive && lastDetected && (
                  <div
                    className={`absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs text-white backdrop-blur-md overflow-hidden ${
                      lastDetected.inClass ? 'bg-emerald-700/90' : 'bg-amber-700/90'
                    }`}
                  >
                    <span className="font-semibold truncate min-w-0 flex-1">
                      {lastDetected.inClass ? '✓ ' : '⚠ '}
                      {lastDetected.name}
                      {lastDetected.code ? ` (${lastDetected.code})` : ''}
                    </span>
                    <span className="font-mono font-bold shrink-0">
                      {(lastDetected.similarity * 100).toFixed(0)}%
                    </span>
                  </div>
                )}
              </div>

              <canvas ref={captureCanvasRef} className="hidden" />

              {/* Thanh điều khiển Camera */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                <Space wrap>
                  {isCameraActive ? (
                    <Button size="small" danger icon={<PauseCircleOutlined />} onClick={stopCamera}>
                      Tắt camera
                    </Button>
                  ) : (
                    <Button size="small" type="primary" icon={<CameraOutlined />} onClick={() => void startCamera(selectedDeviceId)}>
                      Mở camera
                    </Button>
                  )}

                  <Button
                    size="small"
                    icon={<ScanOutlined />}
                    disabled={!isCameraActive || isProcessingFrame}
                    onClick={() => void scanOneFrame(true)}
                  >
                    Quét ngay
                  </Button>

                  <Space size={4}>
                    <Switch
                      size="small"
                      checked={autoScan}
                      disabled={!isCameraActive}
                      onChange={setAutoScan}
                    />
                    <Text className="text-xs">Quét liên tục</Text>
                  </Space>
                </Space>

                {devices.length > 1 && (
                  <Select
                    size="small"
                    className="w-44"
                    value={selectedDeviceId}
                    onChange={(devId) => {
                      setSelectedDeviceId(devId);
                      if (isCameraActive) void startCamera(devId);
                    }}
                    options={devices.map((d, idx) => ({
                      value: d.deviceId,
                      label: d.label || `Camera ${idx + 1}`,
                    }))}
                  />
                )}
              </div>
            </div>

            {/* Cột phải: Danh sách điểm danh thật của buổi học */}
            <div className="lg:col-span-6 flex flex-col gap-2 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Space size={4} wrap>
                  <Tag color="blue" className="!mr-0">Tổng: {stats.total}</Tag>
                  <Tag color="green" icon={<CheckCircleOutlined />} className="!mr-0">
                    Có mặt: {stats.present}
                  </Tag>
                  {stats.aiCount > 0 && <Tag color="cyan" className="!mr-0">AI quét: +{stats.aiCount}</Tag>}
                  {stats.unmarked > 0 && <Tag color="gold" className="!mr-0">Chưa ĐD: {stats.unmarked}</Tag>}
                </Space>

                <Input.Search
                  allowClear
                  size="small"
                  className="w-44"
                  placeholder="Tìm tên / mã HV"
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className="flex gap-1.5 flex-wrap">
                {[
                  { key: 'all', label: `Tất cả (${stats.total})` },
                  { key: 'ai', label: `AI vừa quét (${stats.aiCount})` },
                  { key: 'unmarked', label: `Chưa điểm danh (${stats.unmarked})` },
                  { key: 'present', label: `Có mặt (${stats.present})` },
                ].map((tab) => (
                  <Button
                    key={tab.key}
                    size="small"
                    type={rosterFilter === tab.key ? 'primary' : 'default'}
                    onClick={() => setRosterFilter(tab.key as typeof rosterFilter)}
                  >
                    {tab.label}
                  </Button>
                ))}
              </div>

              <Table
                rowKey="enrollmentId"
                size="small"
                loading={loadingRoster}
                columns={columns}
                dataSource={filteredRoster}
                pagination={false}
                scroll={{ y: 350 }}
                locale={{ emptyText: 'Không có học viên phù hợp bộ lọc.' }}
              />
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes scan {
          0% { top: 0; opacity: 0; }
          10% { opacity: 1; }
          90% { opacity: 1; }
          100% { top: 100%; opacity: 0; }
        }
      `}</style>
    </Modal>
  );
}