package com.ecms_web_application.OC01.service.impl.course;

import com.ecms_web_application.OC01.config.SecurityUtils;
import com.ecms_web_application.OC01.dto.request.course.QuizSubmitRequest;
import com.ecms_web_application.OC01.dto.response.course.QuizAttemptResponse;
import com.ecms_web_application.OC01.entity.Account;
import com.ecms_web_application.OC01.entity.Enrollment;
import com.ecms_web_application.OC01.entity.Student;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.course.CourseResource;
import com.ecms_web_application.OC01.entity.course.Progress;
import com.ecms_web_application.OC01.entity.course.Question;
import com.ecms_web_application.OC01.entity.course.QuizAttempt;
import com.ecms_web_application.OC01.entity.enums.EnrollmentStatus;
import com.ecms_web_application.OC01.entity.enums.ProgressScope;
import com.ecms_web_application.OC01.entity.enums.ProgressStatus;
import com.ecms_web_application.OC01.entity.enums.QuestionStatus;
import com.ecms_web_application.OC01.entity.enums.QuestionType;
import com.ecms_web_application.OC01.entity.enums.QuizAttemptStatus;
import com.ecms_web_application.OC01.entity.enums.QuizCategory;
import com.ecms_web_application.OC01.entity.enums.ResourceStatus;
import com.ecms_web_application.OC01.entity.enums.ResourceType;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import com.ecms_web_application.OC01.generic.mapper.CourseModuleMapper;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.CourseResourceRepository;
import com.ecms_web_application.OC01.repository.EnrollmentRepository;
import com.ecms_web_application.OC01.repository.ProgressRepository;
import com.ecms_web_application.OC01.repository.QuestionRepository;
import com.ecms_web_application.OC01.repository.QuizAttemptRepository;
import com.ecms_web_application.OC01.repository.StudentRepository;
import com.ecms_web_application.OC01.service.AuditLogService;
import com.ecms_web_application.OC01.service.ProgressCalculationService;
import com.ecms_web_application.OC01.service.QuizAttemptService;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.Normalizer;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class QuizAttemptServiceImpl implements QuizAttemptService {

    private static final BigDecimal DEFAULT_PASSING_SCORE = BigDecimal.valueOf(70);
    private static final String SETTINGS_QUESTION_IDS_KEY = "questionIds";

    private final CourseRepository courseRepository;
    private final CourseResourceRepository resourceRepository;
    private final QuestionRepository questionRepository;
    private final QuizAttemptRepository quizAttemptRepository;
    private final ProgressRepository progressRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final StudentRepository studentRepository;
    private final ProgressCalculationService progressCalculationService;
    private final AuditLogService auditLogService;
    private final ObjectMapper objectMapper;
    private final CourseModuleMapper mapper;

    @Override
    @Transactional
    public QuizAttemptResponse startAttempt(Long courseId, Long quizId) {
        CourseResource quiz = loadQuiz(courseId, quizId);
        Account current = SecurityUtils.requireCurrentAccount();
        boolean staff = isInstructorOrAdmin(current, quiz.getCourse());

        Enrollment enrollment = staff ? null : getActiveEnrollment(current.getId(), courseId);
        Long accountId = resolveAccountId(enrollment, current.getId());

        LocalDateTime now = LocalDateTime.now();
        if (quiz.getAvailableFrom() != null && now.isBefore(quiz.getAvailableFrom())) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Quiz chưa mở");
        }
        if (quiz.getAvailableUntil() != null && now.isAfter(quiz.getAvailableUntil())) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Quiz đã đóng");
        }

        if (enrollment != null) {
            Optional<QuizAttempt> existingOpt = quizAttemptRepository
                    .findFirstByResource_IdAndEnrollment_IdOrderByAttemptNumberDesc(quizId, enrollment.getId())
                    .filter(a -> a.getStatus() == QuizAttemptStatus.IN_PROGRESS);
            if (existingOpt.isPresent()) {
                QuizAttempt ex = existingOpt.get();
                if (isTimedOut(ex.getStartedAt(), now, quiz.getTimeLimit())) {
                    log.info("[QuizStart] Attempt {} đã hết giờ, auto-submit trước khi tạo mới", ex.getId());
                    autoSubmitTimedOutAttempt(ex.getId());
                } else {
                    List<Question> qs = loadQuestionsOrderedByIds(ex.getQuestionIds());
                    return mapper.toQuizAttemptResponse(ex, qs, false, accountId);
                }
            }

            long attemptsCount = quizAttemptRepository.countByResource_IdAndEnrollment_Id(quizId, enrollment.getId());
            if (quiz.getMaxAttempts() != null && attemptsCount >= quiz.getMaxAttempts()) {
                throw new ErrorHandler(HttpStatus.CONFLICT, "Đã đạt số lần làm tối đa");
            }

            if (quiz.getQuizCategory() == QuizCategory.MANDATORY
                    && !quizAttemptRepository.findPassedAttempts(quizId, enrollment.getId()).isEmpty()) {
                throw new ErrorHandler(HttpStatus.CONFLICT, "Bạn đã pass quiz này");
            }
        }

        List<Question> pool = pickQuestionsForAttempt(quiz);
        if (pool.isEmpty()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Quiz chưa có câu hỏi");
        }

        int total = quiz.getTotalQuestions() != null ? quiz.getTotalQuestions() : pool.size();
        total = Math.min(Math.max(1, total), pool.size());
        List<Question> selected = new ArrayList<>(pool.subList(0, total));

        Integer nextAttempt = enrollment != null
                ? quizAttemptRepository.maxAttemptNumber(quizId, enrollment.getId()) + 1
                : 1;

        QuizAttempt attempt = new QuizAttempt();
        attempt.setEnrollment(enrollment);
        attempt.setAccountId(accountId);
        attempt.setCourse(quiz.getCourse());
        attempt.setResource(quiz);
        attempt.setAttemptNumber(nextAttempt);
        attempt.setQuestionIds(selected.stream().map(Question::getId).toList());
        attempt.setMaxScore(selected.stream()
                .map(q -> q.getPoints() != null ? q.getPoints() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add));
        attempt.setPassingScore(quiz.getPassingScore() != null ? quiz.getPassingScore() : DEFAULT_PASSING_SCORE);
        attempt.setStatus(QuizAttemptStatus.IN_PROGRESS);
        attempt.setStartedAt(now);

        QuizAttempt saved = quizAttemptRepository.save(attempt);
        auditLogService.log(
                "START_QUIZ",
                "QUIZ",
                quizId,
                "enrollmentId=" + (enrollment != null ? enrollment.getId() : "staff") + ", attempt=" + nextAttempt
        );

        return mapper.toQuizAttemptResponse(saved, selected, false, accountId);
    }

    @Override
    @Transactional
    public QuizAttemptResponse submitAttempt(Long courseId, Long quizId, QuizSubmitRequest req) {
        Account current = SecurityUtils.requireCurrentAccount();
        QuizAttempt attempt = quizAttemptRepository.findById(req.getAttemptId())
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Attempt không tồn tại"));

        if (!isAttemptOwnedByAccount(attempt.getEnrollment(), current.getId())) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, "Attempt không thuộc về bạn");
        }
        if (!attempt.getResource().getId().equals(quizId) || !attempt.getCourse().getId().equals(courseId)) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Attempt không khớp quiz");
        }
        if (attempt.getStatus() != QuizAttemptStatus.IN_PROGRESS) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Attempt đã kết thúc");
        }

        LocalDateTime now = LocalDateTime.now();
        Integer timeLimit = attempt.getResource().getTimeLimit();
        if (isTimedOut(attempt.getStartedAt(), now, timeLimit)) {
            log.info("[QuizSubmit] Attempt {} vượt quá timeLimit ({} phút), đánh TIMEOUT", attempt.getId(), timeLimit);
            autoSubmitTimedOutAttempt(attempt.getId());
            QuizAttempt updated = quizAttemptRepository.findById(attempt.getId())
                    .orElseThrow(() -> new ErrorHandler(HttpStatus.INTERNAL_SERVER_ERROR, "Lỗi xử lý timeout"));
            List<Question> qs = loadQuestionsOrderedByIds(updated.getQuestionIds());
            return mapper.toQuizAttemptResponse(updated, qs, true, resolveAccountId(updated.getEnrollment(), current.getId()));
        }

        Map<String, Object> answersMap;
        try {
            answersMap = objectMapper.readValue(
                    req.getAnswers(),
                    objectMapper.getTypeFactory().constructMapType(Map.class, String.class, Object.class)
            );
        } catch (Exception e) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Định dạng answers không hợp lệ (JSON object required)");
        }

        List<Question> questions = loadQuestionsOrderedByIds(attempt.getQuestionIds());
        GradingResult result = gradeAnswers(questions, attempt.getQuestionIds(), answersMap);

        BigDecimal passing = attempt.getPassingScore() != null ? attempt.getPassingScore() : DEFAULT_PASSING_SCORE;
        attempt.setAnswers(answersMap);
        attempt.setScore(result.earned());
        attempt.setMaxScore(result.total());
        attempt.setIsPassed(result.scorePercent().compareTo(passing) >= 0);
        attempt.setStatus(QuizAttemptStatus.GRADED);
        attempt.setSubmittedAt(now);
        attempt.setTimeSpent((int) Math.max(0, Duration.between(attempt.getStartedAt(), now).getSeconds()));

        QuizAttempt saved = quizAttemptRepository.save(attempt);
        if (saved.getEnrollment() != null) {
            updateProgressAfterAttempt(saved, saved.getResource());
        }

        auditLogService.log("SUBMIT_QUIZ", "QUIZ", quizId, "attemptId=" + saved.getId() + ", score=" + result.scorePercent() + "%");
        return mapper.toQuizAttemptResponse(saved, questions, true, resolveAccountId(saved.getEnrollment(), current.getId()));
    }

    @Override
    @Transactional(readOnly = true)
    public List<QuizAttemptResponse> getMyAttempts(Long courseId, Long quizId) {
        Account current = SecurityUtils.requireCurrentAccount();
        loadQuiz(courseId, quizId);

        Enrollment enrollment = getActiveEnrollment(current.getId(), courseId);
        Long accountId = resolveAccountId(enrollment, current.getId());
        return quizAttemptRepository
                .findByResource_IdAndEnrollment_IdOrderByAttemptNumberDesc(quizId, enrollment.getId())
                .stream()
                .map(a -> {
                    List<Question> qs = loadQuestionsOrderedByIds(a.getQuestionIds());
                    return mapper.toQuizAttemptResponse(a, qs, a.getStatus() == QuizAttemptStatus.GRADED, accountId);
                })
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public QuizAttemptResponse getAttemptDetail(Long courseId, Long quizId, Long attemptId) {
        Account current = SecurityUtils.requireCurrentAccount();
        loadQuiz(courseId, quizId);
        QuizAttempt a = quizAttemptRepository.findById(attemptId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Attempt không tồn tại"));

        if (!isAttemptViewableByAccount(a.getEnrollment(), courseId, current.getId())) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, "Bạn không có quyền xem attempt này");
        }
        List<Question> qs = loadQuestionsOrderedByIds(a.getQuestionIds());
        boolean showAnswer = a.getStatus() == QuizAttemptStatus.GRADED || a.getStatus() == QuizAttemptStatus.TIMEOUT;
        return mapper.toQuizAttemptResponse(a, qs, showAnswer, resolveAccountId(a.getEnrollment(), current.getId()));
    }

    @Override
    @Transactional
    public void autoSubmitTimedOutAttempt(Long attemptId) {
        QuizAttempt attempt = quizAttemptRepository.findById(attemptId).orElse(null);
        if (attempt == null || attempt.getStatus() != QuizAttemptStatus.IN_PROGRESS) {
            return;
        }

        Map<String, Object> answers = attempt.getAnswers() != null ? attempt.getAnswers() : new HashMap<>();
        List<Question> questions = loadQuestionsOrderedByIds(attempt.getQuestionIds());
        GradingResult result = gradeAnswers(questions, attempt.getQuestionIds(), answers);

        BigDecimal passing = attempt.getPassingScore() != null ? attempt.getPassingScore() : DEFAULT_PASSING_SCORE;
        LocalDateTime now = LocalDateTime.now();

        attempt.setAnswers(answers);
        attempt.setScore(result.earned());
        attempt.setMaxScore(result.total());
        attempt.setIsPassed(result.scorePercent().compareTo(passing) >= 0);
        attempt.setStatus(QuizAttemptStatus.TIMEOUT);
        attempt.setSubmittedAt(now);
        attempt.setTimeSpent((int) Math.max(0, Duration.between(attempt.getStartedAt(), now).getSeconds()));

        QuizAttempt saved = quizAttemptRepository.save(attempt);
        if (saved.getEnrollment() != null) {
            updateProgressAfterAttempt(saved, saved.getResource());
        }

        auditLogService.log(
                "AUTO_SUBMIT_TIMEOUT",
                "QUIZ",
                saved.getResource().getId(),
                "attemptId=" + saved.getId() + ", score=" + result.scorePercent() + "%"
        );
        log.info(
                "[QuizTimeout] Auto-submitted attemptId={}, enrollmentId={}, score={}%",
                saved.getId(),
                saved.getEnrollment() != null ? saved.getEnrollment().getId() : null,
                result.scorePercent()
        );
    }

    private GradingResult gradeAnswers(List<Question> questions, List<Long> questionIds, Map<String, Object> answersMap) {
        Map<Long, Question> qMap = questions.stream().collect(Collectors.toMap(Question::getId, q -> q));
        BigDecimal earned = BigDecimal.ZERO;
        BigDecimal total = BigDecimal.ZERO;

        List<Long> orderedIds = questionIds != null ? questionIds : List.of();
        for (Long qid : orderedIds) {
            Question q = qMap.get(qid);
            if (q == null) continue;
            BigDecimal qPoints = q.getPoints() != null ? q.getPoints() : BigDecimal.ZERO;
            total = total.add(qPoints);

            List<String> studentAns = normalizeAnswers(answersMap.get(qid.toString()));
            List<String> correct = q.getCorrectAnswer() != null ? q.getCorrectAnswer() : List.of();
            if (isCorrect(studentAns, correct, q.getQuestionType())) {
                earned = earned.add(qPoints);
            }
        }

        BigDecimal scorePercent = total.signum() > 0
                ? earned.multiply(BigDecimal.valueOf(100)).divide(total, 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;
        return new GradingResult(earned, total, scorePercent);
    }

    private record GradingResult(BigDecimal earned, BigDecimal total, BigDecimal scorePercent) {}

    private boolean isTimedOut(LocalDateTime startedAt, LocalDateTime now, Integer timeLimitMinutes) {
        if (startedAt == null || timeLimitMinutes == null || timeLimitMinutes <= 0) {
            return false;
        }
        return Duration.between(startedAt, now).getSeconds() > timeLimitMinutes * 60L;
    }

    private Long resolveAccountId(Enrollment enrollment, Long fallbackAccountId) {
        if (enrollment == null) return fallbackAccountId;
        return studentRepository.findById(enrollment.getStudentId())
                .map(Student::getUserId)
                .orElse(fallbackAccountId);
    }

    private Long requireAccountIdFromEnrollment(Enrollment enrollment) {
        if (enrollment == null || enrollment.getStudentId() == null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Enrollment không hợp lệ để xác định account_id");
        }
        return studentRepository.findById(enrollment.getStudentId())
                .map(Student::getUserId)
                .orElseThrow(() -> new ErrorHandler(
                        HttpStatus.BAD_REQUEST,
                        "Không tìm thấy account_id cho enrollmentId=" + enrollment.getId()
                ));
    }

    private List<Question> pickQuestionsForAttempt(CourseResource quiz) {
        Long courseId = quiz.getCourse().getId();
        boolean shuffle = Boolean.TRUE.equals(quiz.getShuffleQuestions());
        Map<Long, Question> selected = new LinkedHashMap<>();

        List<Long> fixedIds = extractFixedQuestionIds(quiz);
        if (!fixedIds.isEmpty()) {
            addPool(selected, loadQuestionsOrderedByIds(fixedIds), shuffle);
            return new ArrayList<>(selected.values());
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
                addPool(selected, questionRepository.findActiveByCourseAndHashtags(courseId, hashtags), shuffle);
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

        if (selected.isEmpty()) {
            addPool(selected, activeCourseQuestions, shuffle);
        }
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

    private List<Question> loadQuestionsOrderedByIds(List<Long> ids) {
        if (ids == null || ids.isEmpty()) return List.of();
        List<Long> uniqueIds = ids.stream().filter(Objects::nonNull).distinct().toList();
        if (uniqueIds.isEmpty()) return List.of();

        Map<Long, Question> byId = questionRepository.findAllById(uniqueIds).stream()
                .collect(Collectors.toMap(Question::getId, q -> q));

        List<Question> ordered = new ArrayList<>(ids.size());
        for (Long id : ids) {
            Question q = byId.get(id);
            if (q != null) ordered.add(q);
        }
        return ordered;
    }

    private List<String> normalizeAnswers(Object raw) {
        if (raw == null) return List.of();
        if (raw instanceof List<?> list) {
            return list.stream()
                    .filter(Objects::nonNull)
                    .map(Object::toString)
                    .map(String::trim)
                    .filter(s -> !s.isEmpty())
                    .toList();
        }
        String s = raw.toString().trim();
        return s.isEmpty() ? List.of() : List.of(s);
    }

    private boolean isCorrect(List<String> a, List<String> c, QuestionType type) {
        if (a.isEmpty() || c.isEmpty()) return false;
        return switch (type) {
            case MULTIPLE_CHOICE -> {
                Set<String> sa = a.stream().map(this::normalizeForCompare).collect(Collectors.toSet());
                Set<String> sc = c.stream().map(this::normalizeForCompare).collect(Collectors.toSet());
                yield sa.equals(sc);
            }
            case SINGLE_CHOICE, TRUE_FALSE ->
                    normalizeForCompare(a.get(0)).equalsIgnoreCase(normalizeForCompare(c.get(0)));
            case SHORT_ANSWER -> {
                String ans = normalizeForCompare(a.get(0));
                yield c.stream().anyMatch(correct -> normalizeForCompare(correct).equalsIgnoreCase(ans));
            }
            default -> false;
        };
    }

    private String normalizeForCompare(String s) {
        if (s == null) return "";
        String normalized = Normalizer.normalize(s.trim(), Normalizer.Form.NFC);
        return normalized.replaceAll("\\s+", " ");
    }

    private void updateProgressAfterAttempt(QuizAttempt attempt, CourseResource quiz) {
        Long enrollmentId = attempt.getEnrollment().getId();
        Long courseId = attempt.getCourse().getId();
        Long quizId = quiz.getId();
        Long accountId = requireAccountIdFromEnrollment(attempt.getEnrollment());

        Progress p = progressRepository
                .findByEnrollment_IdAndCourse_IdAndProgressTypeAndReferenceId(
                        enrollmentId, courseId, ProgressScope.RESOURCE, quizId)
                .orElseGet(() -> {
                    Progress np = new Progress();
                    np.setEnrollment(attempt.getEnrollment());
                    np.setAccountId(accountId);
                    np.setCourse(attempt.getCourse());
                    np.setProgressType(ProgressScope.RESOURCE);
                    np.setReferenceId(quizId);
                    np.setReferenceType("QUIZ");
                    return np;
                });

        if (p.getAccountId() == null) {
            p.setAccountId(accountId);
        }

        p.setAttempts(attempt.getAttemptNumber());
        p.setLastAccessedAt(LocalDateTime.now());
        if (p.getStartedAt() == null) p.setStartedAt(attempt.getStartedAt());
        if (attempt.getTimeSpent() != null) {
            int cur = p.getTotalTimeSpent() != null ? p.getTotalTimeSpent() : 0;
            p.setTotalTimeSpent(cur + attempt.getTimeSpent());
        }

        BigDecimal attemptScore = attempt.getScore() != null ? attempt.getScore() : BigDecimal.ZERO;
        if (Boolean.TRUE.equals(attempt.getIsPassed())) {
            boolean alreadyPassed = p.getStatus() == ProgressStatus.PASSED;
            boolean isHigherOrUnset = p.getScore() == null || attemptScore.compareTo(p.getScore()) >= 0;
            if (!alreadyPassed || isHigherOrUnset) {
                p.setScore(attempt.getScore());
                p.setMaxScore(attempt.getMaxScore());
            }
            p.setIsPassed(true);
            p.setStatus(ProgressStatus.PASSED);
            if (p.getProgressPercentage() == null || p.getProgressPercentage().compareTo(BigDecimal.valueOf(100)) < 0) {
                p.setProgressPercentage(BigDecimal.valueOf(100));
            }
            if (p.getCompletedAt() == null) p.setCompletedAt(LocalDateTime.now());
        } else {
            boolean everPassed = p.getStatus() == ProgressStatus.PASSED
                    || !quizAttemptRepository.findPassedAttempts(quizId, enrollmentId).isEmpty();
            if (!everPassed) {
                p.setScore(attempt.getScore());
                p.setMaxScore(attempt.getMaxScore());
                p.setIsPassed(false);
                p.setStatus(ProgressStatus.FAILED);
            }
        }

        progressRepository.save(p);

        if (Boolean.TRUE.equals(attempt.getIsPassed())
                && quiz.getStatus() == ResourceStatus.PUBLISHED) {
            progressCalculationService.onQuizGraded(enrollmentId, courseId);
        }
    }

    private Enrollment getActiveEnrollment(Long accountId, Long courseId) {
        Student student = studentRepository.findByUserId(accountId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.FORBIDDEN, "Tài khoản chưa được liên kết với hồ sơ học viên"));
        return enrollmentRepository.findByCourseIdAndStudentId(courseId, student.getId()).stream()
                .filter(e -> e.getStatus() == EnrollmentStatus.ACTIVE || e.getStatus() == EnrollmentStatus.COMPLETED)
                .findFirst()
                .orElseThrow(() -> new ErrorHandler(HttpStatus.FORBIDDEN, "Bạn không thuộc khóa học này hoặc chưa được kích hoạt"));
    }

    private boolean isAttemptOwnedByAccount(Enrollment enrollment, Long accountId) {
        if (enrollment == null) return SecurityUtils.hasRole("ADMIN") || SecurityUtils.hasRole("INSTRUCTOR");
        return studentRepository.findById(enrollment.getStudentId())
                .map(Student::getUserId)
                .filter(Objects::nonNull)
                .map(accountId::equals)
                .orElse(false);
    }

    private boolean isAttemptViewableByAccount(Enrollment enrollment, Long courseId, Long accountId) {
        if (enrollment == null) return SecurityUtils.hasRole("ADMIN") || SecurityUtils.hasRole("INSTRUCTOR");
        boolean isOwner = studentRepository.findById(enrollment.getStudentId())
                .map(Student::getUserId)
                .filter(Objects::nonNull)
                .map(accountId::equals)
                .orElse(false);
        if (isOwner) return true;
        if (SecurityUtils.hasRole("ADMIN")) return true;
        if (SecurityUtils.hasRole("INSTRUCTOR")) {
            Course course = courseRepository.findById(courseId).orElse(null);
            return course != null && course.getTeacher() != null && course.getTeacher().getId().equals(accountId);
        }
        return false;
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

    private boolean isInstructorOrAdmin(Account a, Course c) {
        if (a == null || c == null) return false;
        if (a.isAdmin()) return true;
        if (c.getTeacher() != null && c.getTeacher().getId().equals(a.getId())) return true;
        if (c.getCreatedBy() != null && c.getCreatedBy().getId().equals(a.getId())) return true;
        return false;
    }
}