import { useEffect, useState } from 'react';
import { courseApi } from '@/services/api/course';
import type { CourseResponse } from '@/services/types/course';
import StudentReviewsSection from '@/components/landing/StudentReviewsSection';

export default function ReviewsPage() {
  const [courses, setCourses] = useState<CourseResponse[]>([]);

  useEffect(() => {
    let active = true;
    courseApi
      .search({ status: 'PUBLISHED', size: 50 })
      .then((res) => {
        if (active && res?.content) {
          setCourses(res.content);
        }
      })
      .catch(() => {
        // Fallback smoothly if courses fail to load
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '16px 16px 64px' }}>
      <StudentReviewsSection courses={courses} />
    </div>
  );
}
