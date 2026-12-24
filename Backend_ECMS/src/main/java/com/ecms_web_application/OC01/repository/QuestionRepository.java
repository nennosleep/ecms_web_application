package com.ecms_web_application.OC01.repository;

import com.ecms_web_application.OC01.entity.course.Question;
import com.ecms_web_application.OC01.entity.enums.QuestionStatus;
import com.ecms_web_application.OC01.entity.enums.QuestionType;
import com.ecms_web_application.OC01.generic.IRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface QuestionRepository extends IRepository<Question, Long> {

    List<Question> findByLesson_Id(Long lessonId);
    List<Question> findByCourse_Id(Long courseId);
    long countByLesson_Id(Long lessonId);
    long countByCourse_Id(Long courseId);

    @Query("""
        SELECT q FROM Question q
        WHERE q.course.id = :courseId
          AND (:lessonId IS NULL OR q.lesson.id = :lessonId)
          AND (:questionType IS NULL OR q.questionType = :questionType)
          AND (:status IS NULL OR q.status = :status)
          AND (:hashtag = '' OR LOWER(q.hashtag) = LOWER(:hashtag))
          AND (:search = '' OR LOWER(q.content) LIKE LOWER(CONCAT('%', :search, '%')))
        ORDER BY q.orderIndex ASC, q.createdAt DESC
    """)
    Page<Question> searchQuestions(
            @Param("courseId") Long courseId, @Param("lessonId") Long lessonId,
            @Param("questionType") QuestionType questionType, @Param("status") QuestionStatus status,
            @Param("hashtag") String hashtag, @Param("search") String search, Pageable pageable);

    @Query("SELECT q FROM Question q WHERE q.course.id = :courseId AND q.hashtag IN :hashtags AND q.status = 'ACTIVE'")
    List<Question> findActiveByCourseAndHashtags(@Param("courseId") Long courseId, @Param("hashtags") List<String> hashtags);

    // ============================================================
    // Lấy danh sách câu hỏi theo giảng viên
    // (mọi khóa mà giảng viên là teacher HOẶC createdBy)
    // courseId = null -> tất cả khóa; courseId != null -> riêng khóa đó
    // ============================================================
    @Query(
            value = """
        SELECT q FROM Question q
        JOIN q.course c
        LEFT JOIN c.teacher t
        LEFT JOIN c.createdBy cb
        LEFT JOIN q.lesson l
        WHERE (t.id = :accountId OR cb.id = :accountId)
          AND (:courseId IS NULL OR c.id = :courseId)
          AND (:lessonId IS NULL OR l.id = :lessonId)
          AND (:questionType IS NULL OR q.questionType = :questionType)
          AND (:status IS NULL OR q.status = :status)
          AND (:hashtag = '' OR LOWER(COALESCE(q.hashtag, '')) = LOWER(:hashtag))
          AND (
              :search = ''
              OR LOWER(q.content) LIKE LOWER(CONCAT('%', :search, '%'))
              OR LOWER(COALESCE(q.hashtag, '')) LIKE LOWER(CONCAT('%', :search, '%'))
          )
        ORDER BY c.id ASC, q.orderIndex ASC, q.createdAt DESC
    """,
            countQuery = """
        SELECT COUNT(q) FROM Question q
        JOIN q.course c
        LEFT JOIN c.teacher t
        LEFT JOIN c.createdBy cb
        LEFT JOIN q.lesson l
        WHERE (t.id = :accountId OR cb.id = :accountId)
          AND (:courseId IS NULL OR c.id = :courseId)
          AND (:lessonId IS NULL OR l.id = :lessonId)
          AND (:questionType IS NULL OR q.questionType = :questionType)
          AND (:status IS NULL OR q.status = :status)
          AND (:hashtag = '' OR LOWER(COALESCE(q.hashtag, '')) = LOWER(:hashtag))
          AND (
              :search = ''
              OR LOWER(q.content) LIKE LOWER(CONCAT('%', :search, '%'))
              OR LOWER(COALESCE(q.hashtag, '')) LIKE LOWER(CONCAT('%', :search, '%'))
          )
    """
    )
    Page<Question> searchQuestionsByLecturer(
            @Param("accountId") Long accountId,
            @Param("courseId") Long courseId,
            @Param("lessonId") Long lessonId,
            @Param("questionType") QuestionType questionType,
            @Param("status") QuestionStatus status,
            @Param("hashtag") String hashtag,
            @Param("search") String search,
            Pageable pageable);

    /**
     * Lấy câu hỏi ACTIVE theo nhiều hashtag trong toàn bộ khóa của 1 giảng viên
     * — dùng khi quiz của một khóa kéo câu hỏi từ các khóa khác cùng giảng viên.
     */
    @Query("""
        SELECT q FROM Question q
        JOIN q.course c
        LEFT JOIN c.teacher t
        LEFT JOIN c.createdBy cb
        WHERE (t.id = :accountId OR cb.id = :accountId)
          AND q.hashtag IN :hashtags
          AND q.status = com.ecms_web_application.OC01.entity.enums.QuestionStatus.ACTIVE
    """)
    List<Question> findActiveByLecturerAndHashtags(
            @Param("accountId") Long accountId,
            @Param("hashtags") List<String> hashtags);
}