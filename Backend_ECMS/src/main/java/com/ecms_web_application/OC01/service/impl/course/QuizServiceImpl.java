package com.ecms_web_application.OC01.service.impl.course;

import com.ecms_web_application.OC01.config.SecurityUtils;
import com.ecms_web_application.OC01.dto.request.course.QuizCreateRequest;
import com.ecms_web_application.OC01.dto.response.course.QuizDetailResponse;
import com.ecms_web_application.OC01.dto.response.course.QuizQuestionView;
import com.ecms_web_application.OC01.dto.response.course.QuizResponse;
import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.course.CourseResource;
import com.ecms_web_application.OC01.entity.course.Question;
import com.ecms_web_application.OC01.entity.enums.CourseStatus;
import com.ecms_web_application.OC01.entity.enums.QuestionStatus;
import com.ecms_web_application.OC01.entity.enums.QuizCategory;
import com.ecms_web_application.OC01.entity.enums.ResourceStatus;
import com.ecms_web_application.OC01.entity.enums.ResourceType;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import com.ecms_web_application.OC01.generic.mapper.CourseModuleMapper;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.CourseResourceRepository;
import com.ecms_web_application.OC01.repository.QuestionRepository;
import com.ecms_web_application.OC01.service.AuditLogService;
import com.ecms_web_application.OC01.service.QuizService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class QuizServiceImpl implements QuizService {

    private static final String SETTINGS_QUESTION_IDS_KEY = "questionIds";

    private final CourseRepository courseRepository;
    private final CourseResourceRepository resourceRepository;
    private final QuestionRepository questionRepository;
    private final AuditLogService auditLogService;
    private final CourseModuleMapper mapper;

    @Override
    @Transactional
    public QuizResponse createQuiz(Long courseId, QuizCreateRequest req) {
        Course course = loadCourse(courseId);
        Account current = SecurityUtils.requireCurrentAccount();
        assertCanEdit(course, current);

        CourseResource quiz = new CourseResource();
        quiz.setCourse(course);
        quiz.setResourceType(ResourceType.QUIZ);
        quiz.setTitle(req.getTitle());
        quiz.setQuizCategory(req.getQuizType());
        quiz.setPassingScore(BigDecimal.valueOf(req.getPassingScore() != null ? req.getPassingScore() : 70));
        quiz.setMaxAttempts(req.getMaxAttempts());
        quiz.setTimeLimit(req.getTimeLimit());
        quiz.setShuffleQuestions(Boolean.TRUE.equals(req.getShuffleQuestions()));
        quiz.setTotalQuestions(req.getTotalQuestions());
        quiz.setHashtagFilter(req.getHashtagFilter());
        quiz.setAvailableFrom(req.getAvailableFrom());
        quiz.setAvailableUntil(req.getAvailableUntil());
        quiz.setStatus(ResourceStatus.PUBLISHED);
        quiz.setIsRequired(req.getQuizType() == QuizCategory.MANDATORY);
        quiz.setIsFreePreview(false);
        quiz.setOrderIndex(0);

        if (req.getParentId() != null) {
            CourseResource parent = resourceRepository.findById(req.getParentId())
                    .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Parent không tồn tại"));
            if (!parent.getCourse().getId().equals(courseId)) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Parent thuộc khóa học khác");
            }
            quiz.setParent(parent);
        }

        if (req.getQuestionIds() != null) {
            List<Long> validatedIds = validateAndNormalizeQuestionIds(course, current, req.getQuestionIds());
            writeFixedQuestionIds(quiz, validatedIds);
        }

        quiz.setCreatedBy(current);
        CourseResource saved = resourceRepository.save(quiz);
        auditLogService.log("CREATE", "QUIZ", saved.getId(), "Tạo quiz: " + saved.getTitle());
        return mapper.toQuizResponse(saved);
    }

    @Override
    @Transactional
    public QuizResponse updateQuiz(Long courseId, Long quizId, QuizCreateRequest req) {
        CourseResource quiz = loadQuiz(courseId, quizId);
        Account current = SecurityUtils.requireCurrentAccount();
        assertCanEdit(quiz.getCourse(), current);

        if (req.getTitle() != null && !req.getTitle().isBlank()) quiz.setTitle(req.getTitle().trim());
        if (req.getQuizType() != null) {
            quiz.setQuizCategory(req.getQuizType());
            quiz.setIsRequired(req.getQuizType() == QuizCategory.MANDATORY);
        }
        if (req.getPassingScore() != null) quiz.setPassingScore(BigDecimal.valueOf(req.getPassingScore()));
        if (req.getMaxAttempts() != null) quiz.setMaxAttempts(req.getMaxAttempts());
        if (req.getTimeLimit() != null) quiz.setTimeLimit(req.getTimeLimit());
        if (req.getShuffleQuestions() != null) quiz.setShuffleQuestions(req.getShuffleQuestions());
        if (req.getTotalQuestions() != null) quiz.setTotalQuestions(req.getTotalQuestions());
        if (req.getHashtagFilter() != null) quiz.setHashtagFilter(req.getHashtagFilter());
        if (req.getAvailableFrom() != null) quiz.setAvailableFrom(req.getAvailableFrom());
        if (req.getAvailableUntil() != null) quiz.setAvailableUntil(req.getAvailableUntil());

        if (req.getParentId() != null) {
            CourseResource parent = resourceRepository.findById(req.getParentId())
                    .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Parent không tồn tại"));
            if (!parent.getCourse().getId().equals(courseId)) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Parent thuộc khóa học khác");
            }
            quiz.setParent(parent);
        }

        if (req.getQuestionIds() != null) {
            List<Long> validatedIds = validateAndNormalizeQuestionIds(quiz.getCourse(), current, req.getQuestionIds());
            writeFixedQuestionIds(quiz, validatedIds);
        }

        CourseResource saved = resourceRepository.save(quiz);
        auditLogService.log("UPDATE", "QUIZ", quizId, null);
        return mapper.toQuizResponse(saved);
    }

    @Override
    @Transactional
    public void deleteQuiz(Long courseId, Long quizId) {
        CourseResource quiz = loadQuiz(courseId, quizId);
        Account current = SecurityUtils.requireCurrentAccount();
        assertCanEdit(quiz.getCourse(), current);
        resourceRepository.delete(quiz);
        auditLogService.log("DELETE", "QUIZ", quizId, null);
    }

    @Override
    @Transactional(readOnly = true)
    public List<QuizResponse> listQuizzes(Long courseId) {
        Course course = loadCourse(courseId);
        Account current = SecurityUtils.requireCurrentAccount();
        if (!isInstructorOrAdmin(current, course)) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, "Chỉ chủ khóa học mới có quyền xem danh sách quiz");
        }

        List<CourseResource> quizzes = resourceRepository
                .findByCourse_IdAndResourceTypeOrderByOrderIndexAsc(courseId, ResourceType.QUIZ);
        return quizzes.stream().map(mapper::toQuizResponse).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public QuizDetailResponse getQuizDetail(Long courseId, Long quizId) {
        CourseResource quiz = loadQuiz(courseId, quizId);
        Account current = SecurityUtils.requireCurrentAccount();
        boolean staff = isInstructorOrAdmin(current, quiz.getCourse());

        if (!staff && quiz.getStatus() != ResourceStatus.PUBLISHED) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, "Quiz chưa được công bố");
        }

        List<Question> pool = pickQuestions(quiz);
        List<QuizQuestionView> views = pool.stream().map(q -> mapper.toQuizQuestionView(q, staff)).toList();

        QuizDetailResponse res = new QuizDetailResponse();
        mapper.copyToQuizResponse(quiz, res);
        res.setQuestions(views);
        return res;
    }

    private Course loadCourse(Long courseId) {
        return courseRepository.findById(courseId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
    }

    private CourseResource loadQuiz(Long courseId, Long quizId) {
        CourseResource quiz = resourceRepository.findById(quizId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Quiz không tồn tại"));
        if (quiz.getResourceType() != ResourceType.QUIZ) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Resource không phải QUIZ");
        }
        if (!quiz.getCourse().getId().equals(courseId)) {
            throw new ErrorHandler(HttpStatus.NOT_FOUND, "Quiz không tồn tại trong khóa này");
        }
        return quiz;
    }

    /**
     * Cho phép sửa Quiz khi khóa học ở DRAFT hoặc ONGOING.
     * Các trạng thái khác (PENDING_REVIEW, PLANNED, PUBLISHED, FINISHED,
     * CANCELLED, ARCHIVED) vẫn bị khoá như trước.
     */
    private void assertCanEdit(Course course, Account current) {
        if (!current.isAdmin()) {
            boolean isTeacher = course.getTeacher() != null && course.getTeacher().getId().equals(current.getId());
            boolean isCreator = course.getCreatedBy() != null && course.getCreatedBy().getId().equals(current.getId());
            if (!isTeacher && !isCreator) {
                throw new ErrorHandler(HttpStatus.FORBIDDEN, "Bạn không có quyền chỉnh sửa quiz của khóa này");
            }
        }

        CourseStatus st = course.getStatus();
        boolean editable = st == CourseStatus.DRAFT || st == CourseStatus.ONGOING;
        if (!editable) {
            String hint = (st == CourseStatus.PENDING_REVIEW)
                    ? " Vui lòng thu hồi yêu cầu kiểm duyệt (POST /api/courses/" + course.getId() + "/withdraw-review) trước khi sửa."
                    : (st == CourseStatus.PLANNED
                    ? " Khóa đã duyệt nội dung — không thể sửa. Nếu cần sửa, hãy tạo bản nháp mới từ chức năng Nhân bản."
                    : "");
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Chỉ có thể chỉnh sửa QUIZ khi khóa học ở trạng thái DRAFT hoặc ONGOING (hiện tại: "
                            + st + ")." + hint);
        }
    }

    private boolean isInstructorOrAdmin(Account a, Course c) {
        if (a == null) return false;
        if (a.isAdmin()) return true;
        if (c.getTeacher() != null && c.getTeacher().getId().equals(a.getId())) return true;
        if (c.getCreatedBy() != null && c.getCreatedBy().getId().equals(a.getId())) return true;
        return false;
    }

    private List<Question> pickQuestions(CourseResource quiz) {
        Long courseId = quiz.getCourse().getId();
        boolean shuffle = Boolean.TRUE.equals(quiz.getShuffleQuestions());
        Map<Long, Question> selected = new LinkedHashMap<>();

        List<Long> fixedIds = extractFixedQuestionIds(quiz);
        if (!fixedIds.isEmpty()) {
            addPool(selected, loadQuestionsOrderedByIds(fixedIds), shuffle);
        }

        List<Question> activeCourseQuestions = questionRepository.findByCourse_Id(courseId).stream()
                .filter(q -> q.getStatus() == QuestionStatus.ACTIVE)
                .toList();

        String filter = quiz.getHashtagFilter();
        if (filter != null && !filter.isBlank()) {
            List<String> hashtags = Arrays.stream(filter.split(","))
                    .map(String::trim)
                    .filter(s -> !s.isEmpty())
                    .toList();
            if (!hashtags.isEmpty()) {
                List<Question> hashtagPool = questionRepository.findActiveByCourseAndHashtags(courseId, hashtags);
                addPool(selected, hashtagPool, shuffle);
            }
        }

        CourseResource parent = quiz.getParent();
        if (parent != null && parent.getResourceType() == ResourceType.LESSON) {
            Long lessonId = parent.getId();
            List<Question> lessonPool = activeCourseQuestions.stream()
                    .filter(q -> q.getLesson() != null && lessonId.equals(q.getLesson().getId()))
                    .toList();
            addPool(selected, lessonPool, shuffle);
        }

        addPool(selected, activeCourseQuestions, shuffle);

        return new ArrayList<>(selected.values());
    }

    private void addPool(Map<Long, Question> target, List<Question> pool, boolean shuffle) {
        if (pool == null || pool.isEmpty()) return;
        List<Question> copy = new ArrayList<>(pool);
        if (shuffle) Collections.shuffle(copy);
        for (Question q : copy) {
            target.putIfAbsent(q.getId(), q);
        }
    }

    private List<Long> validateAndNormalizeQuestionIds(Course targetCourse, Account current, List<Long> rawIds) {
        if (rawIds == null || rawIds.isEmpty()) return List.of();
        Set<Long> uniqueIds = rawIds.stream()
                .filter(Objects::nonNull)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        if (uniqueIds.isEmpty()) return List.of();

        List<Question> found = questionRepository.findAllById(uniqueIds);
        Map<Long, Question> byId = found.stream().collect(Collectors.toMap(Question::getId, q -> q));

        List<Long> validOrdered = new ArrayList<>();
        for (Long id : uniqueIds) {
            Question q = byId.get(id);
            if (q == null) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Câu hỏi ID " + id + " không tồn tại");
            }
            Course questionCourse = q.getCourse();
            boolean sameCourse = questionCourse != null && questionCourse.getId().equals(targetCourse.getId());
            if (!sameCourse && (questionCourse == null || !isInstructorOrAdmin(current, questionCourse))) {
                throw new ErrorHandler(HttpStatus.FORBIDDEN,
                        "Câu hỏi ID " + id + " thuộc khóa học của giảng viên khác");
            }
            if (q.getStatus() != QuestionStatus.ACTIVE) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Câu hỏi ID " + id + " không ở trạng thái ACTIVE");
            }
            validOrdered.add(id);
        }
        return validOrdered;
    }

    private List<Long> extractFixedQuestionIds(CourseResource quiz) {
        Map<String, Object> settings = quiz.getSettings();
        if (settings == null) return List.of();
        Object raw = settings.get(SETTINGS_QUESTION_IDS_KEY);
        if (!(raw instanceof List<?> list)) return List.of();

        Set<Long> unique = new LinkedHashSet<>();
        for (Object item : list) {
            if (item instanceof Number num) {
                unique.add(num.longValue());
            } else if (item != null) {
                try {
                    unique.add(Long.parseLong(item.toString().trim()));
                } catch (NumberFormatException ignored) {
                    // Bỏ qua phần tử không phải ID hợp lệ trong JSONB
                }
            }
        }
        return new ArrayList<>(unique);
    }

    private void writeFixedQuestionIds(CourseResource quiz, List<Long> questionIds) {
        Map<String, Object> settings = quiz.getSettings() != null
                ? new LinkedHashMap<>(quiz.getSettings())
                : new LinkedHashMap<>();
        settings.put(SETTINGS_QUESTION_IDS_KEY, questionIds);
        quiz.setSettings(settings);
    }

    private List<Question> loadQuestionsOrderedByIds(List<Long> ids) {
        if (ids == null || ids.isEmpty()) return List.of();
        List<Long> uniqueIds = ids.stream().filter(Objects::nonNull).distinct().toList();
        if (uniqueIds.isEmpty()) return List.of();

        Map<Long, Question> byId = questionRepository.findAllById(uniqueIds).stream()
                .collect(Collectors.toMap(Question::getId, q -> q));

        List<Question> ordered = new ArrayList<>(ids.size());
        for (Long id : ids) {
            Question q = byId.get(id);
            if (q != null) {
                ordered.add(q);
            }
        }
        return ordered;
    }
}