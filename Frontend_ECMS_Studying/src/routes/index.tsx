import { Routes, Route, Navigate } from 'react-router-dom';
import PublicRoute from './PublicRoute';
import StudentRoute from './StudentRoute';
import PublicLayout from '@/components/layout/PublicLayout';
import StudentLayout from '@/components/layout/StudentLayout';
import LoginPage from '@/pages/auth/LoginPage';
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage';
import NotFoundPage from '@/pages/NotFoundPage';
import ForbiddenPage from '@/pages/ForbiddenPage';
import HomePage from '@/pages/landing/HomePage';
import CourseCatalogPage from '@/pages/landing/CourseCatalogPage';
import CourseDetailPage from '@/pages/landing/CourseDetailPage';
import PricingPage from '@/pages/landing/PricingPage';
import AboutPage from '@/pages/landing/AboutPage';
import ContactPage from '@/pages/landing/ContactPage';
import StudentDashboardPage from '@/pages/student/dashboard/StudentDashboardPage';
import MyCoursesPage from '@/pages/student/my-courses/MyCoursesPage';
import CourseLearnPage from '@/pages/student/my-courses/CourseLearnPage';

// 🆕 Import trang xem tài liệu chuyên dụng
import CourseResourceViewerPage from '@/pages/student/my-courses/CourseResourceViewerPage';
import QuizHistoryPage from '@/pages/student/assignments/QuizHistoryPage';
import AssignmentListPage from '@/pages/student/assignments/AssignmentListPage';
import AssignmentDetailPage from '@/pages/student/assignments/AssignmentDetailPage';
import GradesPage from '@/pages/student/grades/GradesPage';
import ProfilePage from '@/pages/ProfilePage';
import TuitionPage from '@/pages/student/tuition/TuitionPage';
import PaymentLinkPage from '@/pages/payment/PaymentLinkPage';
import VnpayReturnPage from '@/pages/payment/VnpayReturnPage';
import OnlineCheckoutPage from '@/pages/checkout/OnlineCheckoutPage';
import ReviewsPage from '@/pages/landing/ReviewsPage';
import StoryDetailPage from '@/pages/landing/StoryDetailPage';

// 🆕 Import trang Lịch học
import StudentSchedulePage from '@/pages/student/schedule/StudentSchedulePage';

// 🆕 Import trang Đăng ký khuôn mặt cho học viên
import StudentFaceEnrollPage from '@/pages/student/StudentFaceEnrollPage';

export default function AppRouter() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/courses" element={<CourseCatalogPage />} />
        <Route path="/courses/:id" element={<CourseDetailPage />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/reviews" element={<ReviewsPage />} />
        <Route path="/reviews/stories/:storyId" element={<StoryDetailPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/pay" element={<PaymentLinkPage />} />
        <Route path="/payment/vnpay-return" element={<VnpayReturnPage />} />
        <Route path="/checkout/:courseId" element={<OnlineCheckoutPage />} />
      </Route>

      <Route element={<PublicRoute redirectIfAuthenticated />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>

      <Route element={<StudentRoute />}>
        <Route element={<StudentLayout />}>
          <Route path="/student" element={<Navigate to="/student/dashboard" replace />} />
          <Route path="/student/dashboard" element={<StudentDashboardPage />} />

          <Route path="/student/schedule" element={<StudentSchedulePage />} />

          <Route path="/student/courses" element={<MyCoursesPage />} />
          <Route path="/student/tuition" element={<TuitionPage />} />
          <Route path="/student/enrollments" element={<Navigate to="/student/courses" replace />} />

          {/* Trang tổng quan khóa học */}
          <Route path="/student/courses/:id/learn" element={<CourseLearnPage />} />

          {/* 🆕 Trang xem tài liệu chi tiết (Full-screen) */}
          <Route path="/student/courses/:id/learn/:resourceId" element={<CourseResourceViewerPage />} />

          <Route path="/student/assignments" element={<AssignmentListPage />} />
          {/* 🆕 Chi tiết bài tập: cần courseId + quizId để startAttempt & load metadata */}
          <Route path="/student/assignments/:courseId/:quizId" element={<AssignmentDetailPage />} />
          <Route path="/student/grades" element={<GradesPage />} />
          <Route path="/student/profile" element={<ProfilePage />} />
<Route
  path="/student/assignments/:courseId/:quizId/history"
  element={<QuizHistoryPage />}
/>
          {/* 🆕 Trang Đăng ký khuôn mặt */}
          <Route path="/student/face-enroll" element={<StudentFaceEnrollPage />} />
        </Route>
      </Route>

      <Route path="/403" element={<ForbiddenPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}