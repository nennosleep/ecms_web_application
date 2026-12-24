package com.ecms_web_application.OC01.repository;

import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.enums.CourseStatus;
import com.ecms_web_application.OC01.entity.enums.CourseType;
import com.ecms_web_application.OC01.generic.IRepository;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface CourseRepository extends IRepository<Course, Long> {

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("SELECT c FROM Course c WHERE c.id = :id AND c.deletedAt IS NULL")
  Optional<Course> findByIdForUpdate(@Param("id") Long id);

  Optional<Course> findByCode(String code);

  Optional<Course> findBySlug(String slug);

  Optional<Course> findByDisplayCode(String displayCode);

  boolean existsByCode(String code);

  boolean existsBySlug(String slug);

  boolean existsByDisplayCode(String displayCode);

  boolean existsBySlugAndIdNot(String slug, Long id);

  boolean existsByDisplayCodeAndIdNot(String displayCode, Long id);

  // ══════════════════════════════════════════════════════════════
  // SEARCH — phân trang
  // ══════════════════════════════════════════════════════════════
  @Query(value = """
        SELECT c FROM Course c
        LEFT JOIN FETCH c.teacher t
        LEFT JOIN FETCH t.userProfile
        LEFT JOIN FETCH c.category cat
        LEFT JOIN FETCH c.room r
        WHERE c.deletedAt IS NULL
          AND (:status IS NULL OR c.status = :status)
          AND (:type IS NULL OR c.courseType = :type)
          AND (:teacherId IS NULL OR t.id = :teacherId)
          AND (:categoryId IS NULL OR cat.id = :categoryId)
          AND (
              :search = ''
              OR LOWER(c.title) LIKE LOWER(CONCAT('%', :search, '%'))
              OR LOWER(c.code) LIKE LOWER(CONCAT('%', :search, '%'))
              OR LOWER(COALESCE(c.displayCode, '')) LIKE LOWER(CONCAT('%', :search, '%'))
              OR LOWER(COALESCE(c.shortDescription, '')) LIKE LOWER(CONCAT('%', :search, '%'))
          )
    """, countQuery = """
        SELECT COUNT(c) FROM Course c
        LEFT JOIN c.teacher t
        LEFT JOIN c.category cat
        LEFT JOIN c.room r
        WHERE c.deletedAt IS NULL
          AND (:status IS NULL OR c.status = :status)
          AND (:type IS NULL OR c.courseType = :type)
          AND (:teacherId IS NULL OR t.id = :teacherId)
          AND (:categoryId IS NULL OR cat.id = :categoryId)
          AND (
              :search = ''
              OR LOWER(c.title) LIKE LOWER(CONCAT('%', :search, '%'))
              OR LOWER(c.code) LIKE LOWER(CONCAT('%', :search, '%'))
              OR LOWER(COALESCE(c.displayCode, '')) LIKE LOWER(CONCAT('%', :search, '%'))
              OR LOWER(COALESCE(c.shortDescription, '')) LIKE LOWER(CONCAT('%', :search, '%'))
          )
    """)
  Page<Course> searchCourses(
          @Param("status") CourseStatus status,
          @Param("type") CourseType type,
          @Param("teacherId") Long teacherId,
          @Param("categoryId") Long categoryId,
          @Param("search") String search,
          Pageable pageable);

  /**
   * Đếm số khóa học theo danh mục (dùng cho badge bộ lọc ở trang danh mục).
   * Trả về các row: [categoryId, categoryName, count].
   */
  @Query("""
          SELECT c.category.id, c.category.name, COUNT(c)
          FROM Course c
          WHERE c.deletedAt IS NULL
            AND c.category IS NOT NULL
            AND (:status IS NULL OR c.status = :status)
            AND (:type IS NULL OR c.courseType = :type)
          GROUP BY c.category.id, c.category.name
          ORDER BY c.category.name ASC
      """)
  List<Object[]> countCoursesByCategory(
          @Param("status") CourseStatus status,
          @Param("type") CourseType type);

  @Query("""
          SELECT c FROM Course c
          LEFT JOIN FETCH c.teacher t
          LEFT JOIN FETCH t.userProfile
          LEFT JOIN FETCH c.category cat
          LEFT JOIN FETCH c.room r
          WHERE c.id = :id AND c.deletedAt IS NULL
      """)
  Optional<Course> findByIdWithRelations(@Param("id") Long id);

  long countByTeacherId(Long teacherId);

  List<Course> findByStatus(CourseStatus status);

  // ══════════════════════════════════════════════════════════════
  // CONFLICT — tìm course OFFLINE active overlap thời gian
  // ══════════════════════════════════════════════════════════════

  /*
   * Tìm course OFFLINE active (PLANNED/PUBLISHED/ONGOING) trùng GV + overlap
   * khoảng ngày.
   */
  @Query("""
          SELECT c FROM Course c
          LEFT JOIN FETCH c.teacher t
          LEFT JOIN FETCH c.room r
          WHERE c.id <> :excludeId
            AND c.deletedAt IS NULL
            AND c.courseType = com.ecms_web_application.OC01.entity.enums.CourseType.OFFLINE
            AND c.status IN (com.ecms_web_application.OC01.entity.enums.CourseStatus.PLANNED,
                             com.ecms_web_application.OC01.entity.enums.CourseStatus.PUBLISHED,
                             com.ecms_web_application.OC01.entity.enums.CourseStatus.ONGOING)
            AND c.startDate <= :endDate
            AND c.endDate >= :startDate
            AND t.id = :teacherId
      """)
  List<Course> findOverlappingByTeacher(
      @Param("excludeId") Long excludeId,
      @Param("startDate") LocalDate startDate,
      @Param("endDate") LocalDate endDate,
      @Param("teacherId") Long teacherId);

  /** Tìm course OFFLINE active trùng phòng + overlap khoảng ngày. */
  @Query("""
          SELECT c FROM Course c
          LEFT JOIN FETCH c.teacher t
          LEFT JOIN FETCH c.room r
          WHERE c.id <> :excludeId
            AND c.deletedAt IS NULL
            AND c.courseType = com.ecms_web_application.OC01.entity.enums.CourseType.OFFLINE
            AND c.status IN (com.ecms_web_application.OC01.entity.enums.CourseStatus.PLANNED,
                             com.ecms_web_application.OC01.entity.enums.CourseStatus.PUBLISHED,
                             com.ecms_web_application.OC01.entity.enums.CourseStatus.ONGOING)
            AND c.startDate <= :endDate
            AND c.endDate >= :startDate
            AND r.id = :roomId
      """)
  List<Course> findOverlappingByRoom(
      @Param("excludeId") Long excludeId,
      @Param("startDate") LocalDate startDate,
      @Param("endDate") LocalDate endDate,
      @Param("roomId") Long roomId);

  @Query("""
          SELECT c FROM Course c
          LEFT JOIN FETCH c.teacher t
          LEFT JOIN FETCH c.room r
          WHERE c.id <> :excludeId
            AND c.deletedAt IS NULL
            AND c.courseType = com.ecms_web_application.OC01.entity.enums.CourseType.OFFLINE
            AND c.status IN (com.ecms_web_application.OC01.entity.enums.CourseStatus.PLANNED,
                             com.ecms_web_application.OC01.entity.enums.CourseStatus.PUBLISHED,
                             com.ecms_web_application.OC01.entity.enums.CourseStatus.ONGOING)
            AND c.startDate <= :endDate
            AND c.endDate >= :startDate
      """)
  List<Course> findAllOverlappingOfflineCourses(
      @Param("excludeId") Long excludeId,
      @Param("startDate") LocalDate startDate,
      @Param("endDate") LocalDate endDate);

  @Query(value = """
    SELECT 
        e.enrollment_id AS enrollmentId,
        c.id AS courseId,
        c.code AS courseCode,
        c.title AS courseTitle,
        c.thumbnail_url AS thumbnailUrl,
        e.status AS enrollmentStatus,
        e.enrolled_at AS enrolledAt,
        p.progress_percentage AS progressPercentage,
        c.course_type AS courseType,
        e.hold_end_date AS holdEndDate
    FROM enrollments e
    JOIN course c ON e.course_id = c.id
    JOIN students s ON e.student_id = s.id
    LEFT JOIN progress p ON p.enrollment_id = e.enrollment_id AND p.progress_type = 'COURSE'
    WHERE s.user_id = :accountId
      AND e.status IN ('PENDING', 'ACTIVE', 'RESERVED', 'COMPLETED')
    ORDER BY e.enrolled_at DESC
""", nativeQuery = true)
  List<Object[]> findMyEnrolledCourses(@Param("accountId") Long accountId);

  // ══════════════════════════════════════════════════════════════
  // UPDATE current_students (atomic — an toàn khi concurrent)
  // ══════════════════════════════════════════════════════════════
  /**
   * Cộng/trừ số học viên hiện tại một cách atomic ở DB.
   * Clamp không cho xuống dưới 0.
   *
   * @param id    course id
   * @param delta số lượng thay đổi (+1 / -1)
   * @return số row bị ảnh hưởng (0 = không tìm thấy course hoặc đã xóa mềm)
   */
  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("""
        UPDATE Course c
        SET c.currentStudents = CASE
                WHEN COALESCE(c.currentStudents, 0) + :delta < 0 THEN 0
                ELSE COALESCE(c.currentStudents, 0) + :delta
            END,
            c.updatedAt = CURRENT_TIMESTAMP
        WHERE c.id = :id
          AND c.deletedAt IS NULL
    """)
  int updateCurrentStudents(@Param("id") Long id, @Param("delta") int delta);
}
