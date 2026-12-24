// ============================================================
// FILE: ./src/main/java/com/ecms_web_application/OC01/service/CourseService.java
// ============================================================
package com.ecms_web_application.OC01.service;

import com.ecms_web_application.OC01.dto.request.course.*;
import com.ecms_web_application.OC01.dto.response.course.*;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

public interface CourseService {
    CourseResponse create(CourseCreateRequest request);
    CourseDetailResponse getById(Long id);
    Page<CourseResponse> search(String status, String type, Long teacherId,
                                Long categoryId, String search, Pageable pageable);

    /**
     * Đếm số khóa học theo danh mục, có thể lọc theo status và type.
     * Dùng cho badge số lượng ở bộ lọc trang danh mục công khai.
     */
    List<CategoryCourseCountResponse> countByCategory(String status, String type);
    CourseResponse update(Long id, CourseUpdateRequest request);
    CourseResponse updateOfflineInfo(Long id, CourseOfflineInfoRequest request);
    CourseResponse submitForReview(Long id);
    CourseResponse review(Long id, CourseReviewRequest request);
    CourseResponse archive(Long id);
    CourseResponse cancel(Long id, String reason);
    CourseDetailResponse copy(Long sourceCourseId, CourseCopyRequest request);
    void softDelete(Long id);
    void hardDelete(Long id);
    CourseResponse changeTeacher(Long courseId, Long newTeacherId);

    @Transactional
    CourseResponse finalizeSchedule(Long courseId);

    /**
     * Thu hồi yêu cầu kiểm duyệt đang PENDING cho COURSE.
     * Người gửi (requester) hoặc ADMIN được phép gọi.
     * Sau khi thu hồi: request → CANCELLED, COURSE → DRAFT, có thể chỉnh sửa tiếp.
     */
    void withdrawReviewRequest(Long courseId);
    List<EnrolledCourseResponse> getMyEnrolledCourses(Long accountId);
    CourseConflictPreviewResponse previewConflictsForCourse(Long courseId);

    /**
     * Cập nhật số học viên hiện tại (delta có thể âm hoặc dương).
     * Atomic — an toàn cho concurrent call. Không cho giá trị < 0.
     *
     * @param courseId ID khóa học
     * @param delta    số lượng thay đổi (+1 khi thêm, -1 khi bớt)
     */
    void updateCurrentStudents(Long courseId, int delta);

    /** Tiện ích: +1 (thường gọi khi tạo Enrollment mới) */
    void incrementCurrentStudents(Long courseId);

    /** Tiện ích: -1 (thường gọi khi hủy / rời Enrollment) */
    void decrementCurrentStudents(Long courseId);
}