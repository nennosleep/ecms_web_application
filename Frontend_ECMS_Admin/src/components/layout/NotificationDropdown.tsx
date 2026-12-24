import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, Dropdown, Empty, List, Tabs, Tag, Tooltip, Typography } from 'antd';
import { BellOutlined, CheckCircleOutlined, CheckOutlined, DeleteOutlined } from '@ant-design/icons';
import toast from 'react-hot-toast';

import { useAuth } from '@/hooks/useAuth';
import { useTranslation } from '@/hooks/useTranslation';
import { useWebSocket } from '@/hooks/useWebSocket';
import { notificationApi } from '@/services/api/notification';
import { enrollmentApi } from '@/services/api/enrollment';
import { leadApi } from '@/services/api/leads';
import { requestApi } from '@/services/api/request/requestApi';
import type { NotificationResponse } from '@/services/types/notification';
import type { FastClaimLeadPayload } from '@/services/types/lead';

const { Text } = Typography;

const PAGE_SIZE = 20;

const PRIORITY_COLOR: Record<string, string> = {
  LOW: 'default',
  NORMAL: 'blue',
  HIGH: 'orange',
  URGENT: 'red',
};

interface LeadClaimInfo {
  claimed: boolean;
  claimedById?: number;
  claimedByName?: string;
}

const LEAD_PREVIEW_DURATION_MS = 5000;

const isLeadNotification = (item: NotificationResponse): boolean => {
  const refType = item.referenceType?.toUpperCase() || '';
  const notifType = item.notificationType?.toUpperCase() || '';
  return refType === 'LEAD' || notifType === 'LEAD' || notifType.includes('LEAD');
};

const extractLeadId = (item: NotificationResponse): number | null => {
  const extra = (item.extraData || {}) as Record<string, unknown>;
  const refType = item.referenceType?.toUpperCase();
  const notifType = item.notificationType?.toUpperCase() || '';

  const isLeadNotif =
    refType === 'LEAD' ||
    notifType.includes('LEAD') ||
    typeof extra.leadId === 'number' ||
    (typeof extra.leadId === 'string' &&
      extra.leadId.trim() !== '' &&
      !Number.isNaN(Number(extra.leadId))) ||
    (typeof extra.targetUrl === 'string' && extra.targetUrl.includes('/admin/leads'));

  if (!isLeadNotif) return null;

  if (typeof item.referenceId === 'number' && item.referenceId > 0) {
    return item.referenceId;
  }

  if (extra.leadId != null) {
    const parsed = Number(extra.leadId);
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }

  if (typeof extra.targetUrl === 'string') {
    const match = extra.targetUrl.match(/[?&](?:leadId|id)=(\d+)/);
    if (match) {
      const parsed = Number(match[1]);
      if (!Number.isNaN(parsed) && parsed > 0) return parsed;
    }
  }

  return null;
};

const NotificationDropdown = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useTranslation();
  const { subscribe } = useWebSocket();

  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<NotificationResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'all' | 'unread'>('all');
  const [leadClaimMap, setLeadClaimMap] = useState<Record<number, LeadClaimInfo>>({});
  const [checkingLeadIds, setCheckingLeadIds] = useState<Record<number, boolean>>({});
  const [claimingLeadId, setClaimingLeadId] = useState<number | null>(null);
  const leadClaimMapRef = useRef(leadClaimMap);
  leadClaimMapRef.current = leadClaimMap;
  const openRef = useRef(open);
  openRef.current = open;
  const autoOpenedRef = useRef(false);
  const autoCloseTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const realtimeNotificationIdsRef = useRef(new Set<number>());
  const knownNotificationIdsRef = useRef(new Set<number>());

  const clearAutoCloseTimer = useCallback(() => {
    if (autoCloseTimerRef.current !== null) {
      window.clearTimeout(autoCloseTimerRef.current);
      autoCloseTimerRef.current = null;
    }
  }, []);

  const scheduleAutoClose = useCallback(
    (delayMs = LEAD_PREVIEW_DURATION_MS) => {
      clearAutoCloseTimer();
      autoCloseTimerRef.current = window.setTimeout(() => {
        autoCloseTimerRef.current = null;
        if (mountedRef.current && autoOpenedRef.current) {
          autoOpenedRef.current = false;
          setOpen(false);
        }
      }, delayMs);
    },
    [clearAutoCloseTimer]
  );

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      clearAutoCloseTimer();
      autoOpenedRef.current = false;
      setOpen(nextOpen);
    },
    [clearAutoCloseTimer]
  );

  const isConsultant = user?.roleCode === 'LEAD' || user?.roleCode === 'CONSULTANT';

  // ═══ Xác định đường dẫn điều hướng khi click thông báo ═══
  // ═══ Xác định đường dẫn điều hướng khi click thông báo ═══
  const resolveTargetUrl = useCallback(
    (item: NotificationResponse): string | null => {
      const extra = (item.extraData || {}) as Record<string, unknown>;

      const authUser = user as {
        role?: string;
        roleCode?: string;
        roles?: string[];
      } | null;

      const roleList = [
        authUser?.role,
        authUser?.roleCode,
        ...(authUser?.roles || []),
      ]
        .filter(Boolean)
        .map((r) => String(r).toUpperCase());

      const isAdmin = roleList.some((r) => r.includes('ADMIN'));
      const isInstructor = roleList.some((r) => r.includes('INSTRUCTOR') || r.includes('TEACHER'));

      if (typeof extra.targetUrl === 'string' && extra.targetUrl) {
        if (!isAdmin && isInstructor) {
          return extra.targetUrl.replace(
            /^\/(?:instructor|admin)\/courses\/(\d+)\/?([?#].*)?$/,
            (_, id: string, suffix = '') => `/instructor/courses/${id}/edit${suffix}`
          );
        }
        return extra.targetUrl;
      }

      const refType = item.referenceType?.toUpperCase();
      const refId = item.referenceId ?? (extra.courseId as number | undefined);

      if (refType === 'COURSE' && refId) {
        if (isAdmin) return `/admin/courses/${refId}`;
        if (isInstructor) {
          // Thông báo mở lại bảng điểm: mở thẳng bảng điểm trong tab ghi danh.
          if (item.notificationType?.toUpperCase() === 'GRADE_SHEET') {
            return `/instructor/courses/${refId}/edit?tab=enrollments&showGradeSheet=1`;
          }
          return `/instructor/courses/${refId}/edit`;
        }
        return `/courses/${refId}`;
      }

      if (refType === 'SESSION' && extra.courseId) {
        const query = item.notificationType === 'SESSION_RESCHEDULED' ? '?tab=sessions' : '';
        if (isAdmin) return `/admin/courses/${extra.courseId}${query}`;
        if (isInstructor) return `/instructor/courses/${extra.courseId}/edit${query}`;
        if (isInstructor) return `/instructor/courses/${extra.courseId}/edit${query}`;
      }

      if (refType === 'REQUEST') {
        if (extra.courseId) {
          if (isAdmin) return `/admin/courses/${extra.courseId}`;
          if (isInstructor) return `/instructor/courses/${extra.courseId}/edit`;
          if (isInstructor) return `/instructor/courses/${extra.courseId}/edit`;
        }
        if (isAdmin) return '/admin/requests';
        if (isInstructor) return '/instructor/requests';
      }

      if (refType === 'LEAD' && refId) {
        return `/admin/leads?leadId=${refId}`;
      }

      if (refType === 'STUDENT' && refId) {
        return `/admin/students?studentId=${refId}`;
      }

      return null;
    },
    [user]
  );

  // ═══ Load unread count ═══
  const fetchUnreadCount = useCallback(async () => {
    try {
      const count = await notificationApi.getUnreadCount();
      if (mountedRef.current) setUnreadCount(count);
    } catch {
      /* silent */
    }
  }, []);

  // ═══ Kiểm tra trạng thái đã nhận của các Lead trong danh sách thông báo ═══
  const syncLeadClaimStatuses = useCallback(
    async (items: NotificationResponse[], force = false) => {
      if (!isConsultant || items.length === 0) return;

      const uniqueIds = Array.from(
        new Set(items.map(extractLeadId).filter((id): id is number => id !== null))
      );
      const toFetch = force
        ? uniqueIds
        : uniqueIds.filter((id) => leadClaimMapRef.current[id] === undefined);

      if (toFetch.length === 0) return;

      setCheckingLeadIds((prev) => {
        const next = { ...prev };
        toFetch.forEach((id) => {
          next[id] = true;
        });
        return next;
      });

      const results = await Promise.allSettled(
        toFetch.map(async (id) => {
          const lead = await leadApi.getById(id);
          return { id, lead };
        })
      );

      if (!mountedRef.current) return;

      const updates: Record<number, LeadClaimInfo> = {};
      results.forEach((res, idx) => {
        const id = toFetch[idx];
        if (res.status === 'fulfilled') {
          const { lead } = res.value;
          updates[id] = {
            claimed: Boolean(lead.assignedConsultantId),
            claimedById: lead.assignedConsultantId,
            claimedByName: lead.assignedConsultantName,
          };
        } else {
          const status = (res.reason as { response?: { status?: number } })?.response?.status;
          if (status === 403 || status === 404) {
            updates[id] = { claimed: true };
          }
        }
      });

      if (Object.keys(updates).length > 0) {
        setLeadClaimMap((prev) => ({ ...prev, ...updates }));
      }

      setCheckingLeadIds((prev) => {
        const next = { ...prev };
        toFetch.forEach((id) => {
          delete next[id];
        });
        return next;
      });
    },
    [isConsultant]
  );

  // ═══ Load inbox (hỗ trợ phân trang) ═══
  const fetchInbox = useCallback(
    async (targetPage = 0, append = false) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }

      try {
        const res = await notificationApi.getMyInbox({
          page: targetPage,
          size: PAGE_SIZE,
          isRead: tab === 'unread' ? false : undefined,
        });

        if (!mountedRef.current) return;

        const items = res.content || [];
        items.forEach((item) => knownNotificationIdsRef.current.add(item.notificationId));
        setPage(targetPage);
        setHasMore(items.length >= PAGE_SIZE);

        if (append) {
          setNotifications((prev) => {
            const existingIds = new Set(prev.map((n) => n.notificationId));
            const uniqueNew = items.filter((n) => !existingIds.has(n.notificationId));
            return [...prev, ...uniqueNew];
          });
        } else {
          setNotifications(items);
        }

        void syncLeadClaimStatuses(items, !append);
      } catch (err) {
        const e = err as { message?: string };
        toast.error(e?.message || 'Không tải được thông báo');
      } finally {
        if (mountedRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [tab, syncLeadClaimStatuses]
  );

  // ═══ Init + subscribe WS ═══
  useEffect(() => {
    mountedRef.current = true;
    fetchUnreadCount();
    return () => {
      mountedRef.current = false;
      clearAutoCloseTimer();
    };
  }, [fetchUnreadCount, clearAutoCloseTimer]);

  useEffect(() => {
    if (open) {
      fetchInbox(0, false);
      fetchUnreadCount();
    }
  }, [open, tab, fetchInbox, fetchUnreadCount]);

  useEffect(() => {
    if (!user?.accountId) return;

    const unsub = subscribe(
      `/topic/user/${user.accountId}/notifications`,
      (payload: any) => {
        // Sự kiện đồng bộ đã đọc từ tab khác
        if (payload?.action === 'MARKED_READ') {
          setNotifications((prev) =>
            tab === 'unread'
              ? prev.filter((n) => n.notificationId !== payload.notificationId)
              : prev.map((n) =>
                n.notificationId === payload.notificationId ? { ...n, isRead: true } : n
              )
          );
          fetchUnreadCount();
          return;
        }
        if (payload?.action === 'MARKED_ALL_READ') {
          setNotifications((prev) =>
            tab === 'unread' ? [] : prev.map((n) => ({ ...n, isRead: true }))
          );
          setUnreadCount(0);
          return;
        }

        // Notification mới
        const notifId = payload.notificationId ?? 0;
        if (notifId > 0 && realtimeNotificationIdsRef.current.has(notifId)) return;
        if (notifId > 0) realtimeNotificationIdsRef.current.add(notifId);
        const isNewNotification = notifId <= 0 || !knownNotificationIdsRef.current.has(notifId);
        if (notifId > 0) knownNotificationIdsRef.current.add(notifId);

        const newNotif: NotificationResponse = {
          id: payload.id ?? notifId,
          notificationId: notifId,
          senderAccountId: payload.senderAccountId,
          senderName: payload.senderName,
          notificationType: payload.notificationType ?? 'SYSTEM',
          title: payload.title ?? '',
          content: payload.content,
          referenceType: payload.referenceType,
          referenceId: payload.referenceId,
          extraData: payload.extraData,
          priority: payload.priority ?? 'NORMAL',
          createdAt: payload.createdAt ?? new Date().toISOString(),
          isRead: false,
        };

        setNotifications((prev) => {
          if (notifId && prev.some((n) => n.notificationId === notifId)) {
            return prev;
          }
          return [newNotif, ...prev];
        });
        if (isNewNotification) setUnreadCount((c) => c + 1);

        if (isConsultant && extractLeadId(newNotif) !== null) {
          void syncLeadClaimStatuses([newNotif], true);
        }

        // Khi thông báo thuộc loại LEAD: tự mở dropdown hiển thị nội dung ~5s nhưng vẫn giữ trạng thái chưa xem
        if (isLeadNotification(newNotif)) {
          if (!openRef.current || autoOpenedRef.current) {
            autoOpenedRef.current = true;
            setOpen(true);
            scheduleAutoClose(LEAD_PREVIEW_DURATION_MS);
          }
          toast.success(
            newNotif.content ? `🔔 ${newNotif.title}\n${newNotif.content}` : `🔔 ${newNotif.title}`,
            { duration: LEAD_PREVIEW_DURATION_MS }
          );
        } else if (newNotif.priority === 'URGENT') {
          toast.error(`🚨 ${newNotif.title}`, { duration: 5500 });
        } else {
          toast.success(`🔔 ${newNotif.title}`, { duration: 4000 });
        }
      }
    );

    return () => unsub();
  }, [
    subscribe,
    user?.accountId,
    tab,
    fetchUnreadCount,
    isConsultant,
    syncLeadClaimStatuses,
    scheduleAutoClose,
  ]);

  // ═══ Đồng bộ real-time khi có TVV khác nhận Lead ═══
  useEffect(() => {
    if (!isConsultant) return;

    const unsub = subscribe('/topic/leads/fast-claim', (payload: FastClaimLeadPayload) => {
      if (!payload || !payload.leadId) return;
      if (payload.type === 'LEAD_CLAIMED') {
        setLeadClaimMap((prev) => ({
          ...prev,
          [payload.leadId]: {
            claimed: true,
            claimedById: payload.claimedById,
            claimedByName: payload.claimedBy,
          },
        }));
      } else if (payload.type === 'FAST_CLAIM_NEW_LEAD') {
        setLeadClaimMap((prev) => ({
          ...prev,
          [payload.leadId]: { claimed: false },
        }));
      }
    });

    const handleLeadClaimedLocal = (e: Event) => {
      const detail = (
        e as CustomEvent<{
          leadId?: number;
          claimedById?: number;
          claimedByName?: string;
        }>
      ).detail;
      if (!detail?.leadId) return;
      setLeadClaimMap((prev) => ({
        ...prev,
        [detail.leadId!]: {
          claimed: true,
          claimedById: detail.claimedById,
          claimedByName: detail.claimedByName,
        },
      }));
    };

    window.addEventListener('LEAD_CLAIMED', handleLeadClaimedLocal);
    return () => {
      unsub();
      window.removeEventListener('LEAD_CLAIMED', handleLeadClaimedLocal);
    };
  }, [subscribe, isConsultant]);

  // ═══ Actions ═══
  const handleMarkRead = async (n: NotificationResponse) => {
    if (n.isRead) return;
    try {
      await notificationApi.markAsRead(n.notificationId);
      setNotifications((prev) =>
        tab === 'unread'
          ? prev.filter((x) => x.notificationId !== n.notificationId)
          : prev.map((x) => (x.notificationId === n.notificationId ? { ...x, isRead: true } : x))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      const e = err as { message?: string };
      toast.error(e?.message || 'Thao tác thất bại');
    }
  };

  const handleNotificationClick = (item: NotificationResponse) => {
    void handleMarkRead(item);

    // Nếu là Tư vấn viên bấm vào thông báo Lead: chỉ cho mở chi tiết khi Lead đó đã thuộc chính TVV này
    if (isConsultant) {
      const leadId = extractLeadId(item);
      if (leadId !== null) {
        const claimInfo = leadClaimMapRef.current[leadId];
        if (!claimInfo?.claimed) {
          toast('Vui lòng bấm nút "Nhận" để tiếp nhận khách hàng này trước khi xem chi tiết.', {
            icon: 'ℹ️',
          });
          return;
        }
        if (claimInfo.claimedById !== user?.accountId) {
          toast(
            claimInfo.claimedByName
              ? `Khách hàng này đã được ${claimInfo.claimedByName} tiếp nhận.`
              : 'Khách hàng này đã được tư vấn viên khác tiếp nhận.',
            { icon: 'ℹ️' }
          );
          return;
        }
      }
    }

    const authUser = user as {
      role?: string;
      roleCode?: string;
      roles?: string[];
    } | null;
    const roleList = [authUser?.role, authUser?.roleCode, ...(authUser?.roles || [])]
      .filter(Boolean)
      .map((role) => String(role).toUpperCase());
    const isAcademicStaff = roleList.some((role) => role.includes('ADMIN'));
    const isAccountant = roleList.some((role) => role.includes('ACCOUNTANT'));
    const isEnrollmentNotification = item.referenceType?.toUpperCase() === 'ENROLLMENT';
    const extra = (item.extraData || {}) as Record<string, unknown>;
    const isRefundApprovalNotification = item.referenceType?.toUpperCase() === 'REQUEST'
      && item.title.toLocaleLowerCase().includes('hoàn tiền');

    if ((isAcademicStaff || isAccountant) && isRefundApprovalNotification) {
      const requestId = Number(item.referenceId ?? extra.requestId);
      if (Number.isFinite(requestId) && requestId > 0) {
        setOpen(false);
        navigate(isAccountant && !isAcademicStaff
          ? `/admin/refunds?requestId=${requestId}&_t=${Date.now()}`
          : `/admin/requests?tab=finance&requestId=${requestId}`);
        return;
      }
    }

    if (isAccountant) {
      const isInvoiceNotification = item.referenceType?.toUpperCase() === 'INVOICE'
        || item.notificationType?.toUpperCase() === 'INVOICE';
      if (isInvoiceNotification) {
        const invoiceId = Number(item.referenceId ?? extra.invoiceId);
        if (Number.isFinite(invoiceId) && invoiceId > 0) {
          setOpen(false);
          navigate(`/admin/tuition?invoiceId=${invoiceId}&_t=${Date.now()}`);
          return;
        }
      }

      const accountantTarget = typeof extra.targetUrl === 'string'
        ? extra.targetUrl
        : typeof extra.url === 'string' ? extra.url : null;
      if (accountantTarget) {
        setOpen(false);
        const separator = accountantTarget.includes('?') ? '&' : '?';
        navigate(`${accountantTarget}${separator}_t=${Date.now()}`);
        return;
      }
    }

    const isCertificateApprovalNotification = item.notificationType?.toUpperCase() === 'COURSE_CERTIFICATE_SUBMITTED'
      || item.title === 'Yêu cầu phê duyệt danh sách cấp chứng chỉ';
    const isGradeApprovalNotification = item.referenceType?.toUpperCase() === 'REQUEST'
      && (String(extra.url ?? '').includes('tab=grade_review')
        || item.title === 'Bảng điểm chứng chỉ chờ phê duyệt');

    if (isAcademicStaff && (isCertificateApprovalNotification || isGradeApprovalNotification)) {
      const requestId = Number(extra.requestId ?? item.referenceId);
      if (Number.isFinite(requestId) && requestId > 0) {
        setOpen(false);
        const tab = isCertificateApprovalNotification ? 'certificate_approval' : 'grade_review';
        navigate(`/admin/requests?tab=${tab}&requestId=${requestId}`);
        return;
      }
    }

    if (isAcademicStaff && isEnrollmentNotification) {
      const enrollmentId = Number(item.referenceId ?? extra.enrollmentId);
      const courseIdFromExtra = Number(extra.courseId);
      if (Number.isFinite(enrollmentId) && enrollmentId > 0) {
        setOpen(false);
        void (async () => {
          try {
            const courseId = Number.isFinite(courseIdFromExtra) && courseIdFromExtra > 0
              ? courseIdFromExtra
              : (await enrollmentApi.get(enrollmentId)).courseId;
            navigate(`/admin/courses/${courseId}?tab=enrollments&highlight=${enrollmentId}`);
          } catch {
            toast.error('Không tải được thông tin ghi danh để mở khóa học.');
          }
        })();
        return;
      }
    }

    const isInstructor = roleList.some((role) => role.includes('INSTRUCTOR') || role.includes('TEACHER'));
    if (isInstructor && item.notificationType?.toUpperCase() === 'ENROLLMENT_STATUS'
      && String(extra.newStatus ?? '').toUpperCase() === 'RESERVED') {
      const enrollmentId = Number(extra.enrollmentId ?? item.referenceId);
      const courseId = Number(extra.courseId);
      setOpen(false);
      const openEnrollment = (targetCourseId: number) => {
        navigate(`/instructor/courses/${targetCourseId}/edit?tab=enrollments&status=RESERVED&highlight=${enrollmentId}&_t=${Date.now()}`);
      };
      if (Number.isFinite(courseId) && courseId > 0) {
        openEnrollment(courseId);
      } else if (Number.isFinite(enrollmentId) && enrollmentId > 0) {
        void enrollmentApi.get(enrollmentId)
          .then((enrollment) => openEnrollment(enrollment.courseId))
          .catch(() => toast.error('Không tải được khóa học của hồ sơ bảo lưu.'));
      } else {
        toast.error('Thông báo bảo lưu không có thông tin ghi danh.');
      }
      return;
    }

    if (isInstructor && item.notificationType?.toUpperCase() === 'ISSUED_DOCUMENT_REVOKED') {
      const courseId = Number(extra.courseId);
      const documentId = Number(extra.issuedDocumentId ?? extra.documentId ?? item.referenceId);
      const explicitTarget = typeof extra.targetUrl === 'string' ? extra.targetUrl : null;
      setOpen(false);
      if (Number.isFinite(courseId) && courseId > 0) {
        const documentQuery = Number.isFinite(documentId) && documentId > 0
          ? `&revokedDocumentId=${documentId}`
          : '';
        navigate(`/instructor/courses/${courseId}/edit?tab=certificates${documentQuery}`);
      } else if (explicitTarget) {
        navigate(explicitTarget);
      } else {
        toast.error('Không tải được khóa học của chứng chỉ đã thu hồi.');
      }
      return;
    }

    if (isInstructor && item.referenceType?.toUpperCase() === 'REQUEST' && item.referenceId) {
      const explicitTarget = typeof extra.targetUrl === 'string' ? extra.targetUrl : null;
      const courseIdFromExtra = Number(extra.courseId);
      const isCertificateDecision = ['COURSE_CERTIFICATE_APPROVED', 'COURSE_CERTIFICATE_REJECTED']
        .includes(item.notificationType?.toUpperCase() ?? '');
      setOpen(false);
      void (async () => {
        if (isCertificateDecision && Number.isFinite(courseIdFromExtra) && courseIdFromExtra > 0) {
          const certificateRequestId = Number(item.referenceId ?? extra.requestId);
          const requestQuery = Number.isFinite(certificateRequestId) && certificateRequestId > 0
            ? `&certificateRequestId=${certificateRequestId}`
            : '';
          navigate(`/instructor/courses/${courseIdFromExtra}/edit?tab=certificates${requestQuery}`);
          return;
        }
        try {
          const request = await requestApi.getById(item.referenceId!);
          if (request.requestType === 'COURSE_GRADE_APPROVAL' && request.targetEntityId) {
            navigate(`/instructor/courses/${request.targetEntityId}/edit?tab=enrollments&showGradeSheet=1`);
            return;
          }
          if (request.requestType === 'COURSE_CERTIFICATE_APPROVAL' && request.targetEntityId) {
            navigate(`/instructor/courses/${request.targetEntityId}/edit?tab=certificates`);
            return;
          }
          if (request.requestType === 'LEAVE_FEEDBACK' && request.targetEntityId) {
            const enrollmentId = Number(request.payload?.enrollmentId);
            if (Number.isFinite(enrollmentId) && enrollmentId > 0) {
              const enrollment = await enrollmentApi.get(enrollmentId);
              navigate(`/instructor/courses/${enrollment.courseId}/edit?tab=attendance&sessionId=${request.targetEntityId}&enrollmentId=${enrollmentId}`);
              return;
            }
            navigate('/instructor/schedule');
            return;
          }
        } catch {
          if (item.title.toLocaleLowerCase().includes('đơn xin nghỉ')) {
            navigate(explicitTarget || '/instructor/schedule');
            return;
          }
          // Thử dùng đích điều hướng đã đính kèm bên thông báo nếu không tải được yêu cầu.
        }
        if (item.title.toLocaleLowerCase().includes('đơn xin nghỉ')) {
          navigate(explicitTarget || '/instructor/schedule');
          return;
        }
        const targetUrl = explicitTarget || resolveTargetUrl(item);
        if (targetUrl) navigate(targetUrl);
      })();
      return;
    }

    const targetUrl = resolveTargetUrl(item);
    if (targetUrl) {
      setOpen(false);
      navigate(targetUrl);
    }
  };

  const handleMarkAll = async () => {
    try {
      await notificationApi.markAllAsRead();
      setNotifications((prev) =>
        tab === 'unread' ? [] : prev.map((n) => ({ ...n, isRead: true }))
      );
      setUnreadCount(0);
      toast.success('Đã đánh dấu tất cả đã đọc');
    } catch (err) {
      const e = err as { message?: string };
      toast.error(e?.message || 'Thao tác thất bại');
    }
  };

  const handleDelete = async (e: React.MouseEvent, n: NotificationResponse) => {
    e.stopPropagation();
    try {
      await notificationApi.delete(n.notificationId);
      setNotifications((prev) => prev.filter((x) => x.notificationId !== n.notificationId));
      if (!n.isRead) setUnreadCount((c) => Math.max(0, c - 1));
      toast.success('Đã xóa thông báo');
    } catch (err) {
      const e2 = err as { message?: string };
      toast.error(e2?.message || 'Xóa thất bại');
    }
  };

  const handleClaimLead = async (
    e: React.MouseEvent,
    item: NotificationResponse,
    leadId: number
  ) => {
    e.stopPropagation();
    if (claimingLeadId !== null || leadClaimMapRef.current[leadId]?.claimed) return;

    setClaimingLeadId(leadId);
    try {
      await leadApi.claim(leadId);
      setLeadClaimMap((prev) => ({
        ...prev,
        [leadId]: {
          claimed: true,
          claimedById: user?.accountId,
          claimedByName: user?.fullName,
        },
      }));
      void handleMarkRead(item);
      window.dispatchEvent(new CustomEvent('CONSULTANT_WORK_STATUS_CHANGED', { detail: 'BUSY' }));
      window.dispatchEvent(
        new CustomEvent('LEAD_CLAIMED', {
          detail: {
            leadId,
            claimedById: user?.accountId,
            claimedByName: user?.fullName,
          },
        })
      );
      window.dispatchEvent(new CustomEvent('LEAD_REFRESH'));
      toast.success('🎉 Nhận khách hàng thành công!');
      setOpen(false);
      navigate(`/admin/leads?leadId=${leadId}`);
    } catch (err) {
      const errObj = err as { message?: string };
      setLeadClaimMap((prev) => ({
        ...prev,
        [leadId]: { claimed: true },
      }));
      leadApi
        .getById(leadId)
        .then((lead) => {
          if (!mountedRef.current) return;
          setLeadClaimMap((prev) => ({
            ...prev,
            [leadId]: {
              claimed: true,
              claimedById: lead.assignedConsultantId,
              claimedByName: lead.assignedConsultantName,
            },
          }));
        })
        .catch(() => { });
      toast.error(errObj?.message || 'Khách hàng này đã được tư vấn viên khác tiếp nhận!');
    } finally {
      if (mountedRef.current) {
        setClaimingLeadId(null);
      }
    }
  };

  const formatRelative = (iso?: string) => {
    if (!iso) return '';
    const diff = Date.now() - new Date(iso).getTime();
    const m = Math.floor(diff / 60000);
    if (m < 1) return t('notif.justNow');
    if (m < 60) return `${m} ${t('notif.minutesAgo')}`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h} ${t('notif.hoursAgo')}`;
    const d = Math.floor(h / 24);
    return `${d} ${t('notif.daysAgo')}`;
  };

  // ═══ Content ═══
  const content = (
    <div
      onMouseEnter={() => {
        if (autoOpenedRef.current) {
          clearAutoCloseTimer();
        }
      }}
      onMouseLeave={() => {
        if (autoOpenedRef.current) {
          scheduleAutoClose(2000);
        }
      }}
      style={{
        width: 460,
        background: '#fff',
        borderRadius: 12,
        boxShadow: '0 8px 24px -4px rgba(15, 23, 42, 0.15), 0 2px 6px -1px rgba(15, 23, 42, 0.08)',
        border: '1px solid #e2e8f0',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          padding: '14px 16px',
          borderBottom: '1px solid #f1f5f9',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: '#fafbff',
        }}
      >
        <Text strong style={{ fontSize: 15 }}>
          {t('notif.title')}
        </Text>
        <Button
          type="link"
          size="small"
          icon={<CheckOutlined />}
          onClick={handleMarkAll}
          disabled={unreadCount === 0}
          style={{ fontSize: 12 }}
        >
          {t('notif.markAllRead')}
        </Button>
      </div>

      <Tabs
        activeKey={tab}
        onChange={(k) => setTab(k as 'all' | 'unread')}
        size="small"
        style={{ padding: '0 8px' }}
        items={[
          { key: 'all', label: t('notif.tabAll') },
          { key: 'unread', label: `${t('notif.tabUnread')}${unreadCount ? ` (${unreadCount})` : ''}` },
        ]}
      />

      <div style={{ maxHeight: 460, overflowY: 'auto' }}>
        {loading && notifications.length === 0 ? (
          <div style={{ padding: 32, textAlign: 'center', color: '#94a3b8' }}>{t('notif.loading')}</div>
        ) : notifications.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={t('notif.empty')}
            style={{ padding: 32 }}
          />
        ) : (
          <>
            <List
              dataSource={notifications}
              renderItem={(item) => {
                const extra = (item.extraData || {}) as Record<string, unknown>;
                const courseCode = typeof extra.courseCode === 'string' ? extra.courseCode : null;
                const requestCode = typeof extra.requestCode === 'string' ? extra.requestCode : null;
                const leadId = isConsultant ? extractLeadId(item) : null;
                const claimInfo = leadId !== null ? leadClaimMap[leadId] : undefined;
                const isCheckingClaim =
                  leadId !== null && Boolean(checkingLeadIds[leadId]) && !claimInfo;
                const isClaimed = Boolean(claimInfo?.claimed);
                const isClaimedByMe = isClaimed && claimInfo?.claimedById === user?.accountId;

                const itemActions: React.ReactNode[] = [];
                if (leadId !== null) {
                  if (isClaimed) {
                    const claimedTooltip = isClaimedByMe
                      ? t('notif.claimedByMe')
                      : claimInfo?.claimedByName
                        ? `${t('notif.claimed')}: ${claimInfo.claimedByName}`
                        : t('notif.claimedByOther');
                    itemActions.push(
                      <Tooltip key="claim" title={claimedTooltip}>
                        <span onClick={(e) => e.stopPropagation()}>
                          <Button
                            size="small"
                            disabled
                            icon={<CheckCircleOutlined />}
                            style={{ fontSize: 12, borderRadius: 6 }}
                          >
                            {t('notif.claimed')}
                          </Button>
                        </span>
                      </Tooltip>
                    );
                  } else {
                    itemActions.push(
                      <Tooltip key="claim" title={t('notif.claimTooltip')}>
                        <Button
                          type="primary"
                          size="small"
                          icon={<CheckCircleOutlined />}
                          loading={claimingLeadId === leadId || isCheckingClaim}
                          disabled={claimingLeadId !== null && claimingLeadId !== leadId}
                          onClick={(e) => handleClaimLead(e, item, leadId)}
                          style={{ fontSize: 12, borderRadius: 6 }}
                        >
                          {t('notif.claim')}
                        </Button>
                      </Tooltip>
                    );
                  }
                }
                itemActions.push(
                  <Tooltip key="del" title={t('notif.deleteTooltip')}>
                    <Button
                      type="text"
                      size="small"
                      danger
                      icon={<DeleteOutlined />}
                      onClick={(e) => handleDelete(e, item)}
                    />
                  </Tooltip>
                );

                return (
                  <List.Item
                    onClick={() => handleNotificationClick(item)}
                    style={{
                      padding: '12px 16px',
                      cursor: 'pointer',
                      background: item.isRead ? '#fff' : '#f0f7ff',
                      borderBottom: '1px solid #f8fafc',
                      transition: 'background 0.15s',
                    }}
                    actions={itemActions}
                  >
                    <List.Item.Meta
                      title={
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          {!item.isRead && (
                            <span
                              style={{
                                width: 8,
                                height: 8,
                                borderRadius: '50%',
                                background: '#1677ff',
                                display: 'inline-block',
                                flexShrink: 0,
                              }}
                            />
                          )}
                          <Text strong={!item.isRead} style={{ fontSize: 13 }}>
                            {item.title}
                          </Text>
                          <Tag
                            color={PRIORITY_COLOR[item.priority] || 'default'}
                            style={{ margin: 0, fontSize: 10, lineHeight: '16px' }}
                          >
                            {item.priority}
                          </Tag>
                        </div>
                      }
                      description={
                        <div style={{ marginTop: 4 }}>
                          {item.content && (
                            <Text
                              type="secondary"
                              style={{
                                fontSize: 12,
                                display: 'block',
                                whiteSpace: 'pre-line',
                                wordBreak: 'break-word',
                                lineHeight: 1.45,
                                marginBottom: 6,
                              }}
                            >
                              {item.content}
                            </Text>
                          )}
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            {courseCode && (
                              <Text code style={{ fontSize: 10.5, margin: 0 }}>
                                {courseCode}
                              </Text>
                            )}
                            {requestCode && (
                              <Text code style={{ fontSize: 10.5, margin: 0 }}>
                                {requestCode}
                              </Text>
                            )}
                            <Text type="secondary" style={{ fontSize: 11 }}>
                              {formatRelative(item.createdAt)}
                            </Text>
                          </div>
                        </div>
                      }
                    />
                  </List.Item>
                );
              }}
            />

            {hasMore && (
              <div style={{ padding: '10px 16px', textAlign: 'center', borderTop: '1px solid #f1f5f9' }}>
                <Button
                  type="link"
                  size="small"
                  loading={loadingMore}
                  onClick={() => fetchInbox(page + 1, true)}
                >
                  {t('notif.loadMore')}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );

  return (
    <Dropdown
      dropdownRender={() => content}
      trigger={['click']}
      open={open}
      onOpenChange={handleOpenChange}
      placement="bottomRight"
    >
      <Badge count={unreadCount} size="small" overflowCount={99} offset={[-2, 2]}>
        <Button
          type="text"
          icon={<BellOutlined style={{ fontSize: 18 }} />}
          style={{ width: 40, height: 40 }}
        />
      </Badge>
    </Dropdown>
  );
};

export default NotificationDropdown;
