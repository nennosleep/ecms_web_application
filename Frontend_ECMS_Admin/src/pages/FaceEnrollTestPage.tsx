import React, { useState } from 'react';
import {
  StudentFaceEnrollModal,
  type EnrollStudentInfo,
} from '../components/ai/StudentFaceEnrollModal';
import type { AiEnrollResponse } from '../services/types/face';

interface EnrollLogItem {
  timestamp: string;
  requestStudentId: number;
  response: AiEnrollResponse;
}

export const FaceEnrollTestPage: React.FC = () => {
  const [studentIdInput, setStudentIdInput] = useState<string>('1');
  const [studentCodeInput, setStudentCodeInput] = useState<string>('HV001');
  const [fullNameInput, setFullNameInput] = useState<string>('Học viên Test');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [logs, setLogs] = useState<EnrollLogItem[]>([]);

  const parsedStudentId = Number(studentIdInput);

  const activeStudent: EnrollStudentInfo | null =
    Number.isInteger(parsedStudentId) && parsedStudentId > 0
      ? {
          id: parsedStudentId,
          studentCode: studentCodeInput.trim() || undefined,
          fullName: fullNameInput.trim() || undefined,
        }
      : null;

  const handleOpenModal = () => {
    if (!activeStudent) {
      setValidationError('Vui lòng nhập Student ID là số nguyên dương hợp lệ (tồn tại trong bảng students).');
      return;
    }
    setValidationError(null);
    setIsModalOpen(true);
  };

  const handleEnrollSuccess = (result: AiEnrollResponse) => {
    setLogs((prev) => [
      {
        timestamp: new Date().toLocaleTimeString('vi-VN'),
        requestStudentId: activeStudent?.id ?? result.externalStudentId,
        response: result,
      },
      ...prev,
    ]);
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Header */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="inline-block rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                AI Sandbox • Face Enrollment
              </span>
              <h1 className="mt-2 text-xl font-bold text-slate-900">
                Trang kiểm thử đăng ký khuôn mặt học viên
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Kiểm tra luồng gửi ảnh chân dung qua{' '}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-700">
                  POST /api/students/{'{studentId}'}/face/enroll
                </code>
              </p>
            </div>
          </div>

          {/* Form nhập thông tin test */}
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Student ID (Bắt buộc) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min={1}
                value={studentIdInput}
                onChange={(e) => setStudentIdInput(e.target.value)}
                placeholder="VD: 1"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <p className="mt-1 text-[11px] text-slate-400">
                Phải khớp ID có sẵn trong bảng <code>students</code>
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Mã học viên (Hiển thị)
              </label>
              <input
                type="text"
                value={studentCodeInput}
                onChange={(e) => setStudentCodeInput(e.target.value)}
                placeholder="VD: HV001"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <p className="mt-1 text-[11px] text-slate-400">
                Backend sẽ tự lấy <code>studentCode</code> thật từ DB
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Họ tên (Hiển thị)
              </label>
              <input
                type="text"
                value={fullNameInput}
                onChange={(e) => setFullNameInput(e.target.value)}
                placeholder="VD: Nguyễn Văn A"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          {validationError && (
            <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600">
              {validationError}
            </p>
          )}

          <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
            <span className="text-xs text-slate-500">
              Yêu cầu: Đã đăng nhập Admin/Giảng viên để có JWT token hợp lệ.
            </span>
            <button
              type="button"
              onClick={handleOpenModal}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-500"
            >
              Mở Modal Đăng Ký Khuôn Mặt
            </button>
          </div>
        </div>

        {/* Kết quả phản hồi từ Server */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Lịch sử phản hồi API ({logs.length})
            </h2>
            {logs.length > 0 && (
              <button
                type="button"
                onClick={() => setLogs([])}
                className="text-xs font-medium text-slate-400 hover:text-slate-600"
              >
                Xóa log
              </button>
            )}
          </div>

          {logs.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 py-8 text-center text-xs text-slate-500">
              Chưa có lượt đăng ký nào. Hãy mở modal và tải thử một ảnh chân dung 1 người.
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {logs.map((item, idx) => (
                <div
                  key={`${item.response.sampleId}-${idx}`}
                  className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-emerald-800">
                      Thành công • Student ID #{item.requestStudentId} ({item.response.studentCode})
                    </span>
                    <span className="font-mono text-slate-500">{item.timestamp}</span>
                  </div>
                  <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-900 p-3 font-mono text-xs text-emerald-300">
                    {JSON.stringify(item.response, null, 2)}
                  </pre>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modal đăng ký khuôn mặt */}
      <StudentFaceEnrollModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        student={activeStudent}
        onSuccess={handleEnrollSuccess}
      />
    </div>
  );
};

export default FaceEnrollTestPage;