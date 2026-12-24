import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute, { ADMIN_ROLES, INSTRUCTOR_ROLES } from './ProtectedRoute';
import { ROLE } from '@/constants/roles';
import { useAuth } from '@/hooks/useAuth';
import FaceEnrollTestPage from '@/pages/FaceEnrollTestPage';
import FaceRecognizeTestPage from '@/pages/FaceRecognizeTestPage';
// ─── Layouts ───
import AdminLayout from '@/components/layout/AdminLayout';
import InstructorLayout from '@/components/layout/InstructorLayout';

// ─── Auth ───
import LoginPage from '@/pages/auth/LoginPage';
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage';

// ─── Error pages ───
import NotFoundPage from '@/pages/NotFoundPage';
import ForbiddenPage from '@/pages/ForbiddenPage';

// ─── Admin pages ───
import AdminDashboardPage from '@/pages/admin/dashboard/AdminDashboardPage';
import UserListPage from '@/pages/admin/users/UserListPage';
import UserCreatePage from '@/pages/admin/users/UserCreatePage';
import UserDetailPage from '@/pages/admin/users/UserDetailPage';
import CourseListPage from '@/pages/admin/courses/CourseListPage';
import AdminCourseCreatePage from '@/pages/admin/courses/CourseCreatePage'; // 🆕 ĐÃ ĐỔI TÊN
import CourseDetailPage from '@/pages/admin/courses/CourseDetailPage';
import RoleManagePage from '@/pages/admin/system/RoleManagePage';
import PermissionListPage from '@/pages/admin/system/PermissionListPage';
import SystemLogPage from '@/pages/admin/system/SystemLogPage';
import ReportsPage from '@/pages/admin/reports/ReportsPage';
import RevenueReportsPage from '@/pages/admin/reports/RevenueReportsPage';
import SettingsPage from '@/pages/admin/settings/SettingsPage';
import LeadListPage from '@/pages/admin/leads/LeadListPage';
import ConsultantStatisticsPage from '@/pages/admin/leads/ConsultantStatisticsPage';
import StudentListPage from '@/pages/admin/students/StudentListPage';
import CategoryListPage from '@/pages/admin/categories/CategoryListPage';
import TuitionPage from '@/pages/admin/tuition/TuitionPage';
import RefundPage from '@/pages/admin/tuition/RefundPage';
import FinanceOverviewPage from '@/pages/admin/finance/FinanceOverviewPage';
import PaymentReconciliationPage from '@/pages/admin/finance/PaymentReconciliationPage';
import EnrollmentPage from '@/pages/admin/enrollment/EnrollmentPage';
import RequestListPage from '@/pages/admin/requests/RequestListPage';
import RoomListPage from '@/pages/admin/rooms/RoomListPage';

// ─── Instructor pages ───
import InstructorDashboardPage from '@/pages/instructor/dashboard/InstructorDashboardPage';
import MyCoursesPage from '@/pages/instructor/my-courses/MyCoursesPage';
import CourseCreatePage from '@/pages/instructor/my-courses/CourseCreatePage'; // Giữ nguyên tên này
import CourseEditPage from '@/pages/instructor/my-courses/CourseEditPage';
import MyStudentsPage from '@/pages/instructor/students/MyStudentsPage';
import StudentDetailPage from '@/pages/instructor/students/StudentDetailPage';
import AssignmentListPage from '@/pages/instructor/assignments/AssignmentListPage';
import ProfilePage from '@/pages/ProfilePage';
import InstructorSchedulePage from '@/pages/instructor/schedule/InstructorSchedulePage';

const AdminIndexRedirect = () => {
  const { isConsultant, user } = useAuth();
  if (isConsultant() || user?.roleCode === ROLE.CONSULTANT_MANAGER) {
    return <Navigate to="/admin/leads" replace />;
  }
  if (user?.roleCode === ROLE.ACCOUNTANT) {
    return <Navigate to="/admin/finance-overview" replace />;
  }
  if (user?.roleCode === ROLE.ACADEMIC_ADMIN) {
    return <Navigate to="/admin/courses" replace />;
  }
  return <Navigate to="/admin/dashboard" replace />;
};

export default function AppRouter() {
  return (
    <Routes>
      {/* ══════════════════════════════════════════════════════════
          PUBLIC
          ══════════════════════════════════════════════════════════ */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/" element={<Navigate to="/login" replace />} />

      {/* ══════════════════════════════════════════════════════════
          ADMIN
          ══════════════════════════════════════════════════════════ */}
      <Route element={<ProtectedRoute allowedRoles={ADMIN_ROLES} />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<AdminIndexRedirect />} />
          <Route path="/admin/test/face-enroll" element={<FaceEnrollTestPage />} />
          <Route path="/admin/test/face-recognize" element={<FaceRecognizeTestPage />} />

          {/* ── Tổng quan tài chính chỉ dành cho Kế toán ── */}
          <Route element={<ProtectedRoute allowedRoles={[ROLE.ACCOUNTANT]} />}>
            <Route path="/admin/finance-overview" element={<FinanceOverviewPage />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={[ROLE.ADMIN, ROLE.ACCOUNTANT]} />}>
            <Route path="/admin/reports/revenue" element={<RevenueReportsPage />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={[ROLE.ADMIN]} />}>
            <Route path="/admin/reports" element={<ReportsPage />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={[ROLE.ADMIN, ROLE.LEAD, ROLE.CONSULTANT, ROLE.CONSULTANT_MANAGER, ROLE.ACCOUNTANT]} />}>
            <Route path="/admin/tuition" element={<TuitionPage />} />
            <Route path="/admin/refunds" element={<RefundPage />} />
            <Route path="/admin/tuition-enrollment" element={<Navigate to="/admin/tuition" replace />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={[ROLE.ADMIN]} />}>
            <Route path="/admin/reconciliation" element={<PaymentReconciliationPage />} />
            <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
            <Route path="/admin/users" element={<UserListPage />} />
            <Route path="/admin/users/create" element={<UserCreatePage />} />
            <Route path="/admin/users/:id" element={<UserDetailPage />} />
            <Route path="/admin/roles" element={<RoleManagePage />} />
            <Route path="/admin/permissions" element={<PermissionListPage />} />
            <Route path="/admin/audit-logs" element={<SystemLogPage />} />
            <Route path="/admin/settings" element={<SettingsPage />} />
          </Route>

          {/* ── Dành cho ADMIN & ACADEMIC_ADMIN (phải đứng TRƯỚC /:id) ── */}
          <Route element={<ProtectedRoute allowedRoles={[ROLE.ADMIN, ROLE.ACADEMIC_ADMIN]} />}>
            <Route path="/admin/enrollments" element={<EnrollmentPage />} />
            <Route path="/admin/courses/create" element={<AdminCourseCreatePage />} />
            <Route path="/admin/requests" element={<RequestListPage />} />
            <Route path="/admin/rooms" element={<RoomListPage />} />
          </Route>

          {/* ── Khóa học & Danh mục ── */}
          <Route element={<ProtectedRoute allowedRoles={[ROLE.ADMIN, ROLE.ACADEMIC_ADMIN, ROLE.LEAD, ROLE.CONSULTANT, ROLE.CONSULTANT_MANAGER]} />}>
            <Route path="/admin/categories" element={<CategoryListPage />} />
            <Route path="/admin/courses" element={<CourseListPage />} />
            <Route path="/admin/courses/:id" element={<CourseDetailPage />} />
          </Route>

          {/* ── Dành cho ADMIN, TƯ VẤN VIÊN (LEAD / CONSULTANT) và QUẢN LÝ TƯ VẤN ── */}
          <Route element={<ProtectedRoute allowedRoles={[ROLE.ADMIN, ROLE.LEAD, ROLE.CONSULTANT, ROLE.CONSULTANT_MANAGER]} />}>
            <Route path="/admin/leads" element={<LeadListPage />} />
            <Route path="/admin/leads/statistics" element={<ConsultantStatisticsPage />} />
            <Route path="/admin/students" element={<StudentListPage />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={[ROLE.ADMIN, ROLE.ACADEMIC_ADMIN, ROLE.LEAD, ROLE.CONSULTANT, ROLE.CONSULTANT_MANAGER, ROLE.ACCOUNTANT]} />}>
            <Route path="/admin/profile" element={<ProfilePage />} />
          </Route>
        </Route>
      </Route>

      {/* ══════════════════════════════════════════════════════════
          INSTRUCTOR
          ══════════════════════════════════════════════════════════ */}
      <Route element={<ProtectedRoute allowedRoles={INSTRUCTOR_ROLES} />}>
        <Route element={<InstructorLayout />}>
          <Route path="/instructor" element={<Navigate to="/instructor/dashboard" replace />} />
          <Route path="/instructor/dashboard" element={<InstructorDashboardPage />} />
          <Route path="/admin/test/face-enroll" element={<FaceEnrollTestPage />} />
          <Route path="/instructor/courses" element={<MyCoursesPage />} />
          <Route path="/instructor/courses/create" element={<CourseCreatePage />} />
          <Route path="/instructor/courses/:id/edit" element={<CourseEditPage />} />
          <Route path="/instructor/schedule" element={<InstructorSchedulePage />} />
          <Route path="/instructor/students" element={<MyStudentsPage />} />
          <Route path="/instructor/students/:id" element={<StudentDetailPage />} />
          <Route path="/instructor/assignments" element={<AssignmentListPage />} />
          <Route path="/instructor/profile" element={<ProfilePage />} />
        </Route>
      </Route>

      {/* ══════════════════════════════════════════════════════════
          ERROR
          ══════════════════════════════════════════════════════════ */}
      <Route path="/403" element={<ForbiddenPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
