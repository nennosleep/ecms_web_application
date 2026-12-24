export interface MenuItem {
  key: string;
  label: string;
  icon?: string;
  path?: string;
  children?: MenuItem[];
}

export const PUBLIC_MENU: MenuItem[] = [
  { key: '/', label: 'Trang chủ', icon: 'HomeOutlined', path: '/' },
  { key: '/courses', label: 'Khóa học', icon: 'BookOutlined', path: '/courses' },
  { key: '/pricing', label: 'Học phí', icon: 'DollarOutlined', path: '/pricing' },
  { key: '/reviews', label: 'Điểm và review', icon: 'TrophyOutlined', path: '/reviews' },
  { key: '/about', label: 'Giới thiệu', icon: 'InfoCircleOutlined', path: '/about' },
  { key: '/contact', label: 'Liên hệ', icon: 'PhoneOutlined', path: '/contact' },
];

export const STUDENT_MENU: MenuItem[] = [
  { key: '/student/dashboard', label: 'Tổng quan', icon: 'DashboardOutlined', path: '/student/dashboard' },
  { key: '/student/schedule', label: 'Lịch học', icon: 'CalendarOutlined', path: '/student/schedule' },
  { key: '/student/courses', label: 'Khóa học', icon: 'BookOutlined', path: '/student/courses' },
  { key: '/student/tuition', label: 'Hóa đơn', icon: 'DollarOutlined', path: '/student/tuition' },
  { key: '/student/assignments', label: 'Bài tập', icon: 'ProfileOutlined', path: '/student/assignments' },
  { key: '/student/grades', label: 'Điểm số', icon: 'TrophyOutlined', path: '/student/grades' },
  { key: '/student/face-enroll', label: 'Đăng ký khuôn mặt', icon: 'CameraOutlined', path: '/student/face-enroll' },
  { key: '/student/profile', label: 'Hồ sơ', icon: 'UserOutlined', path: '/student/profile' },
];