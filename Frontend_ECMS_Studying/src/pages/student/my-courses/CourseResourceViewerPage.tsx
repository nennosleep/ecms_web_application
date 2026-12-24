// src/pages/student/CourseResourceViewerPage.tsx
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Result, Space, Tag, Tooltip } from 'antd';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  LeftOutlined,
  RightOutlined,
} from '@ant-design/icons';
import toast from 'react-hot-toast';

import PageLoading from '@/components/feedback/PageLoading';
import DocumentViewer, { type VideoProgressPayload } from '@/components/course/DocumentViewer';
import { courseApi } from '@/services/api/course';
import { progressApi } from '@/services/api/course/progressApi';
import type { CourseDetailResponse } from '@/services/types/course';
import type { ProgressResponse } from '@/services/types/course/progress';

const CourseResourceViewerPage = () => {
  const { id, resourceId } = useParams<{ id: string; resourceId: string }>();
  const courseId = Number(id);
  const currentResourceId = Number(resourceId);
  const navigate = useNavigate();

  const [course, setCourse] = useState<CourseDetailResponse | null>(null);
  const [resourceProgressMap, setResourceProgressMap] = useState<Record<number, ProgressResponse>>({});
  const [loading, setLoading] = useState(true);
  const completedIdsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    if (!courseId || Number.isNaN(courseId)) {
      setLoading(false);
      return;
    }

    setLoading(true);
    Promise.all([
      courseApi.getById(courseId),
      progressApi.getResourceProgresses(courseId).catch(() => []),
    ])
      .then(([courseData, progresses]) => {
        setCourse(courseData);
        const map: Record<number, ProgressResponse> = {};
        const done = new Set<number>();
        for (const p of progresses) {
          if (p.referenceId != null) {
            map[p.referenceId] = p;
            if (
              p.status === 'COMPLETED'
              || p.status === 'PASSED'
              || Number(p.progressPercentage ?? 0) >= 100
            ) {
              done.add(p.referenceId);
            }
          }
        }
        setResourceProgressMap(map);
        completedIdsRef.current = done;
      })
      .catch(() => toast.error('Không thể tải dữ liệu khóa học'))
      .finally(() => setLoading(false));
  }, [courseId]);

  // Lấy danh sách phẳng các tài liệu (bỏ qua Chapter và Quiz) để làm nút Next/Prev
  const flatResources = useMemo(() => {
    if (!course?.resources) return [];
    return [...course.resources]
      .filter((r) => r.resourceType !== 'CHAPTER' && r.resourceType !== 'QUIZ')
      .sort((a, b) => a.orderIndex - b.orderIndex);
  }, [course?.resources]);

  const currentResource = useMemo(() => {
    return flatResources.find((r) => r.id === currentResourceId);
  }, [flatResources, currentResourceId]);

  const currentProgress = currentResource
    ? resourceProgressMap[currentResource.id]
    : undefined;
  const isCurrentCompleted = currentProgress
    ? currentProgress.status === 'COMPLETED'
      || currentProgress.status === 'PASSED'
      || Number(currentProgress.progressPercentage ?? 0) >= 100
    : false;

  const currentIndex = flatResources.findIndex((r) => r.id === currentResourceId);
  const prevResource = currentIndex > 0 ? flatResources[currentIndex - 1] : null;
  const nextResource = currentIndex < flatResources.length - 1 ? flatResources[currentIndex + 1] : null;

  // Hàm điều hướng Bài trước / Bài tiếp
  const handleNavigate = useCallback((targetId: number) => {
    navigate(`/student/courses/${courseId}/learn/${targetId}`, { replace: true });
  }, [navigate, courseId]);

  // Hàm Quay lại thông minh
  const handleBack = useCallback(() => {
    if (window.history.state && window.history.state.idx > 0) {
      navigate(-1);
    } else {
      navigate(`/student/courses/${courseId}`);
    }
  }, [navigate, courseId]);

  // Cập nhật tiến độ xem video lên backend
  const handleVideoProgress = useCallback(
    async ({ percentage, timeSpentSeconds, ended }: VideoProgressPayload) => {
      if (!currentResource || currentResource.resourceType !== 'VIDEO') return;
      const targetId = currentResource.id;
      const wasCompleted = completedIdsRef.current.has(targetId);

      try {
        const updated = await progressApi.updateResourceProgress(targetId, {
          percentage,
          timeSpentSeconds: timeSpentSeconds > 0 ? timeSpentSeconds : undefined,
        });
        setResourceProgressMap((prev) => ({ ...prev, [targetId]: updated }));

        const nowCompleted =
          updated.status === 'COMPLETED'
          || updated.status === 'PASSED'
          || Number(updated.progressPercentage ?? 0) >= 100;

        if (nowCompleted) {
          completedIdsRef.current.add(targetId);
          // Chỉ hiện thông báo lần đầu hoàn thành
          if (ended && !wasCompleted) {
            toast.success('Đã hoàn thành bài học video');
          }
        }
      } catch {
        // Không hiện toast lỗi mỗi 10 giây khi đang phát video
      }
    },
    [currentResource],
  );

  // Phím tắt (Mũi tên trái/phải để chuyển bài, ESC để quay lại)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' && prevResource) handleNavigate(prevResource.id);
      if (e.key === 'ArrowRight' && nextResource) handleNavigate(nextResource.id);
      if (e.key === 'Escape') handleBack();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [prevResource, nextResource, handleNavigate, handleBack]);

  if (loading) return <PageLoading tip="Đang tải tài liệu..." />;

  if (!course || !currentResource) {
    return (
      <Result
        status="404"
        title="Không tìm thấy tài liệu"
        subTitle="Tài liệu này không tồn tại hoặc đã bị xóa khỏi khóa học."
        extra={
          <Button type="primary" onClick={() => navigate(`/student/courses/${courseId}`)}>
            Quay lại khóa học
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col h-screen bg-slate-50">
      {/* HEADER */}
      <header className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between shrink-0 shadow-sm z-10">
        <div className="flex items-center gap-4 min-w-0">
          <Tooltip title="Phím tắt: ESC">
            <Button
              type="text"
              icon={<ArrowLeftOutlined />}
              onClick={handleBack}
              className="shrink-0 hover:bg-slate-100"
            >
              Quay lại
            </Button>
          </Tooltip>
          <div className="h-6 w-px bg-slate-200 shrink-0" />
          <div className="min-w-0">
            <h1 className="text-[15px] font-semibold text-slate-800 truncate m-0">
              {currentResource.title}
            </h1>
            <p className="text-xs text-slate-500 m-0 truncate">
              Khóa học: {course.title}
            </p>
          </div>
        </div>

        {/* Nút điều hướng Next / Prev (Trên Desktop) */}
        <Space size={8} className="shrink-0 hidden sm:flex">
          <Tooltip title="Phím tắt: ←">
            <Button
              icon={<LeftOutlined />}
              disabled={!prevResource}
              onClick={() => prevResource && handleNavigate(prevResource.id)}
            >
              Bài trước
            </Button>
          </Tooltip>
          <Tooltip title="Phím tắt: →">
            <Button
              disabled={!nextResource}
              onClick={() => nextResource && handleNavigate(nextResource.id)}
            >
              Bài tiếp <RightOutlined />
            </Button>
          </Tooltip>
        </Space>
      </header>

      {/* NỘI DUNG (Viewer) */}
      <main className="flex-1 overflow-hidden p-4 md:p-6 max-w-7xl w-full mx-auto flex flex-col gap-4 pb-20 sm:pb-6">
        <div className="flex items-center gap-2 mb-1">
          <Tag color="blue" className="!m-0 uppercase">{currentResource.resourceType}</Tag>
          {isCurrentCompleted && (
            <Tag color="success" icon={<CheckCircleOutlined />} className="!m-0">
              Đã hoàn thành
            </Tag>
          )}
          {currentResource.description && (
            <span className="text-sm text-slate-500 line-clamp-1">{currentResource.description}</span>
          )}
        </div>

        <div className="flex-1 min-h-0 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <DocumentViewer
            fileUrl={currentResource.fileUrl}
            fileName={currentResource.title}
            className="h-full"
            onVideoProgress={currentResource.resourceType === 'VIDEO' ? handleVideoProgress : undefined}
          />
        </div>
      </main>

      {/* Nút điều hướng dành riêng cho Mobile */}
      <div className="sm:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 p-3 flex justify-between gap-3 z-20 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]">
        <Button
          className="flex-1"
          icon={<LeftOutlined />}
          disabled={!prevResource}
          onClick={() => prevResource && handleNavigate(prevResource.id)}
        >
          Bài trước
        </Button>
        <Button
          className="flex-1"
          type="primary"
          disabled={!nextResource}
          onClick={() => nextResource && handleNavigate(nextResource.id)}
        >
          Bài tiếp <RightOutlined />
        </Button>
      </div>
    </div>
  );
};

export default CourseResourceViewerPage;