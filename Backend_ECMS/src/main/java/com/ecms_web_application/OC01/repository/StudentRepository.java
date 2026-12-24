package com.ecms_web_application.OC01.repository;

import com.ecms_web_application.OC01.entity.Student;
import com.ecms_web_application.OC01.generic.IRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface StudentRepository extends IRepository<Student, Long> {

    Optional<Student> findByStudentCode(String studentCode);

    Optional<Student> findByLeadId(Long leadId);

    Optional<Student> findByEmailIgnoreCase(String email);

    Optional<Student> findByUserId(Long userId);
    List<Student> findByUserIdIn(java.util.Collection<Long> userIds);

    Optional<Student> findByEmail(String email);

    Optional<Student> findByPhone(String phone);

    @Query(value = """
        SELECT * FROM students
        WHERE (:email <> '' AND LOWER(email) = LOWER(:email))
           OR (:phoneLast9 <> '' AND RIGHT(REGEXP_REPLACE(phone, '[^0-9]', '', 'g'), 9) = :phoneLast9)
        ORDER BY created_at DESC
        LIMIT 10
        """, nativeQuery = true)
    List<Student> findPublicLookupMatches(@Param("email") String email, @Param("phoneLast9") String phoneLast9);

    boolean existsByStudentCode(String studentCode);

    boolean existsByStudentCodeAndIdNot(String studentCode, Long id);

    boolean existsByEmail(String email);

    boolean existsByEmailAndIdNot(String email, Long id);

    boolean existsByPhone(String phone);

    boolean existsByLeadId(Long leadId);

    @Query("""
        SELECT s FROM Student s
        WHERE (:status IS NULL OR :status = '' OR s.status = :status)
          AND (:courseId IS NULL OR EXISTS (
              SELECT 1 FROM AcademicHistory ah WHERE ah.studentId = s.id AND ah.courseId = :courseId
          ))
          AND (:search IS NULL OR :search = ''
               OR LOWER(s.fullName) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(s.studentCode) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(s.email) LIKE LOWER(CONCAT('%', :search, '%'))
               OR s.phone LIKE CONCAT('%', :search, '%'))
        ORDER BY s.createdAt DESC
    """)
    Page<Student> searchStudents(
            @Param("status") String status,
            @Param("courseId") Long courseId,
            @Param("search") String search,
            Pageable pageable
    );

    // ==================== NOTIFICATION SUPPORT ====================

    /**
     * Lấy danh sách accountId của các học viên đã có tài khoản
     * thuộc 1 khóa học (qua academic_histories).
     */
    @Query(value = """
        SELECT DISTINCT s.user_id
        FROM academic_histories ah
        JOIN students s ON s.id = ah.student_id
        WHERE ah.course_id = :courseId
          AND s.user_id IS NOT NULL
    """, nativeQuery = true)
    List<Long> findAccountIdsByCourseId(@Param("courseId") Long courseId);
}
