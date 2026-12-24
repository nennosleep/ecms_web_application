package com.ecms_web_application.OC01.repository;

import com.ecms_web_application.OC01.entity.course.Progress;
import com.ecms_web_application.OC01.entity.enums.ProgressScope;
import com.ecms_web_application.OC01.generic.IRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.Modifying;

@Repository
public interface ProgressRepository extends IRepository<Progress, Long> {

    @Query("""
        SELECT p FROM Progress p LEFT JOIN FETCH p.course c
        WHERE p.enrollment.studentId = :studentId AND p.progressType = 'COURSE'
        ORDER BY p.lastAccessedAt DESC NULLS LAST
    """)
    Page<Progress> findCourseProgressByStudent(@Param("studentId") Long studentId, Pageable pageable);

    // ==========================================
    // DÀNH CHO QUIZ & PROGRESS SERVICE MỚI (Dùng Enrollment)
    // ==========================================
    Optional<Progress> findByEnrollment_IdAndCourse_IdAndProgressTypeAndReferenceId(
            Long enrollmentId, Long courseId, ProgressScope type, Long referenceId);

    List<Progress> findByEnrollment_IdAndCourse_Id(Long enrollmentId, Long courseId);
    List<Progress> findByEnrollment_IdAndCourse_IdAndProgressType(Long enrollmentId, Long courseId, ProgressScope type);

    long countByCourse_IdAndProgressType(Long courseId, ProgressScope type);
    List<Progress> findByCourse_IdAndProgressType(Long courseId, ProgressScope type);

    @Query("""
        SELECT p FROM Progress p LEFT JOIN FETCH p.course c
        WHERE p.enrollment.id = :enrollmentId AND p.progressType = 'COURSE'
        ORDER BY p.lastAccessedAt DESC NULLS LAST
    """)
    Page<Progress> findCourseProgressByEnrollment(@Param("enrollmentId") Long enrollmentId, Pageable pageable);

    @Query("""
        SELECT p FROM Progress p
        WHERE p.course.id = :courseId
          AND p.progressType = com.ecms_web_application.OC01.entity.enums.ProgressScope.COURSE
          AND p.progressPercentage >= 100
    """)
    List<Progress> findCompletedCourseProgresses(@Param("courseId") Long courseId);

    @Modifying
    @Query("""
        UPDATE Progress p
        SET p.hasUncompletedNewContent = true
        WHERE p.course.id = :courseId
          AND p.progressType = com.ecms_web_application.OC01.entity.enums.ProgressScope.COURSE
          AND p.progressPercentage >= 100
    """)
    int markHasUncompletedNewContent(@Param("courseId") Long courseId);
    @Query("""
    SELECT COUNT(DISTINCT p.referenceId) FROM Progress p, CourseResource r
    WHERE p.enrollment.id = :enrollmentId
      AND p.course.id = :courseId
      AND p.progressType = :videoScope
      AND p.status = com.ecms_web_application.OC01.entity.enums.ProgressStatus.COMPLETED
      AND r.id = p.referenceId
      AND r.course.id = :courseId
      AND r.status = com.ecms_web_application.OC01.entity.enums.ResourceStatus.PUBLISHED
      AND r.resourceType = com.ecms_web_application.OC01.entity.enums.ResourceType.VIDEO
""")
    long countCompletedPublishedVideos(
            @Param("enrollmentId") Long enrollmentId,
            @Param("courseId") Long courseId,
            @Param("videoScope") ProgressScope videoScope);
    @Query("""
    SELECT COUNT(DISTINCT p.referenceId) FROM Progress p, CourseResource r
    WHERE p.enrollment.id = :enrollmentId
      AND p.course.id = :courseId
      AND p.progressType = com.ecms_web_application.OC01.entity.enums.ProgressScope.RESOURCE
      AND p.status IN (
          com.ecms_web_application.OC01.entity.enums.ProgressStatus.COMPLETED,
          com.ecms_web_application.OC01.entity.enums.ProgressStatus.PASSED
      )
      AND r.id = p.referenceId
      AND r.course.id = :courseId
      AND r.status = com.ecms_web_application.OC01.entity.enums.ResourceStatus.PUBLISHED
      AND r.resourceType = com.ecms_web_application.OC01.entity.enums.ResourceType.VIDEO
""")
    long countCompletedPublishedVideos(
            @Param("enrollmentId") Long enrollmentId,
            @Param("courseId") Long courseId);
}
