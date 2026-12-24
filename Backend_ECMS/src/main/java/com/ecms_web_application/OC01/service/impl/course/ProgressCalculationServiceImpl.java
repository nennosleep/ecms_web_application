package com.ecms_web_application.OC01.service.impl.course;

import com.ecms_web_application.OC01.entity.Enrollment;
import com.ecms_web_application.OC01.entity.Student;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.course.Progress;
import com.ecms_web_application.OC01.entity.enums.CourseType;
import com.ecms_web_application.OC01.entity.enums.ProgressScope;
import com.ecms_web_application.OC01.entity.enums.ProgressStatus;
import com.ecms_web_application.OC01.event.OnlineEnrollmentCompletionCheckEvent;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import com.ecms_web_application.OC01.repository.AttendanceRecordRepository;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.CourseResourceRepository;
import com.ecms_web_application.OC01.repository.EnrollmentRepository;
import com.ecms_web_application.OC01.repository.ProgressRepository;
import com.ecms_web_application.OC01.repository.QuizAttemptRepository;
import com.ecms_web_application.OC01.repository.StudentRepository;
import com.ecms_web_application.OC01.service.ProgressCalculationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;

@Service
@RequiredArgsConstructor
@Slf4j
public class ProgressCalculationServiceImpl implements ProgressCalculationService {

    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    private final ProgressRepository progressRepository;
    private final CourseRepository courseRepository;
    private final CourseResourceRepository resourceRepository;
    private final QuizAttemptRepository quizAttemptRepository;
    private final AttendanceRecordRepository attendanceRecordRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final StudentRepository studentRepository;
    private final ApplicationEventPublisher eventPublisher;

    @Override
    @Transactional
    public void recalculateForCourse(Long courseId) {
        Course course = courseRepository.findById(courseId).orElse(null);
        if (course == null)
            return;

        List<Progress> list = progressRepository.findByCourse_IdAndProgressType(courseId, ProgressScope.COURSE);
        for (Progress p : list) {
            recalcInternal(p, course);
            eventPublisher.publishEvent(new OnlineEnrollmentCompletionCheckEvent(
                    p.getEnrollment().getId(), courseId));
        }
    }

    @Override
    @Transactional
    public void recalculateForEnrollment(Long enrollmentId, Long courseId) {
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Course không tồn tại"));
        Enrollment enrollment = enrollmentRepository.findById(enrollmentId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Enrollment không tồn tại"));

        Long accountId = requireAccountIdFromEnrollment(enrollment);

        Progress p = progressRepository
                .findByEnrollment_IdAndCourse_IdAndProgressTypeAndReferenceId(
                        enrollmentId, courseId, ProgressScope.COURSE, null)
                .orElseGet(() -> {
                    Progress np = new Progress();
                    np.setEnrollment(enrollment);
                    np.setAccountId(accountId);
                    np.setCourse(course);
                    np.setProgressType(ProgressScope.COURSE);
                    np.setReferenceId(null);
                    np.setReferenceType(null);
                    np.setStatus(ProgressStatus.NOT_STARTED);
                    np.setProgressPercentage(BigDecimal.ZERO);
                    np.setStartedAt(LocalDateTime.now());
                    return np;
                });

        recalcInternal(p, course);
        eventPublisher.publishEvent(new OnlineEnrollmentCompletionCheckEvent(enrollmentId, courseId));
    }

    @Override
    @Transactional
    public void onResourceChanged(Long courseId) {
        recalculateForCourse(courseId);
    }

    @Override
    @Transactional
    public void onSessionChanged(Long courseId) {
        recalculateForCourse(courseId);
    }

    @Override
    @Transactional
    public void onQuizGraded(Long enrollmentId, Long courseId) {
        recalculateForEnrollment(enrollmentId, courseId);
    }

    private void recalcInternal(Progress courseProg, Course course) {
        if (courseProg.getAccountId() == null) {
            courseProg.setAccountId(requireAccountIdFromEnrollment(courseProg.getEnrollment()));
        }

        Long enrollmentId = courseProg.getEnrollment().getId();
        Long courseId = course.getId();

        int total;
        int completed;

        if (course.getCourseType() == CourseType.OFFLINE) {
            Integer expected = course.getTotalSessionsExpected();
            total = (expected != null && expected > 0) ? expected : 0;
            completed = (total > 0)
                    ? (int) attendanceRecordRepository.countPresentSessions(enrollmentId, courseId)
                    : 0;
        } else {
            // ONLINE: Toàn bộ VIDEO và QUIZ đang PUBLISHED (quiz phải isPassed = true)
            total = (int) resourceRepository.countPublishedVideoAndQuiz(courseId);
            if (total > 0) {
                long completedVideos = progressRepository.countCompletedPublishedVideos(enrollmentId, courseId);
                long passedQuizzes = quizAttemptRepository.countPassedPublishedQuizzes(enrollmentId, courseId);
                completed = (int) (completedVideos + passedQuizzes);
            } else {
                completed = 0;
            }
        }

        int clampedCompleted = total > 0 ? Math.min(completed, total) : 0;

        BigDecimal finalPct = (total > 0)
                ? BigDecimal.valueOf(clampedCompleted)
                        .multiply(HUNDRED)
                        .divide(BigDecimal.valueOf(total), 2, RoundingMode.HALF_UP)
                        .min(HUNDRED)
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        BigDecimal prevPct = courseProg.getProgressPercentage() != null
                ? courseProg.getProgressPercentage()
                : BigDecimal.ZERO;
        boolean was100 = prevPct.compareTo(HUNDRED) >= 0;

        ProgressStatus newStatus;
        if (total > 0 && clampedCompleted >= total) {
            newStatus = ProgressStatus.COMPLETED;
        } else if (clampedCompleted > 0) {
            newStatus = ProgressStatus.IN_PROGRESS;
        } else {
            newStatus = ProgressStatus.NOT_STARTED;
        }

        courseProg.setTotalItems(total);
        courseProg.setCompletedItems(clampedCompleted);
        courseProg.setProgressPercentage(finalPct);
        courseProg.setStatus(newStatus);
        courseProg.setLastAccessedAt(LocalDateTime.now());

        if (newStatus == ProgressStatus.COMPLETED) {
            if (courseProg.getCompletedAt() == null) {
                courseProg.setCompletedAt(LocalDateTime.now());
            }
            courseProg.setHasUncompletedNewContent(false);
        } else {
            courseProg.setCompletedAt(null);
            boolean hasNewOnlineContent = course.getCourseType() == CourseType.ONLINE
                    && total > 0
                    && was100;
            courseProg.setHasUncompletedNewContent(hasNewOnlineContent);
        }

        progressRepository.save(courseProg);
    }

    private Long requireAccountIdFromEnrollment(Enrollment enrollment) {
        if (enrollment == null || enrollment.getStudentId() == null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Enrollment không hợp lệ để xác định account_id");
        }
        return studentRepository.findById(enrollment.getStudentId())
                .map(Student::getUserId)
                .filter(Objects::nonNull)
                .orElseThrow(() -> new ErrorHandler(
                        HttpStatus.BAD_REQUEST,
                        "Không tìm thấy account_id cho enrollmentId=" + enrollment.getId()));
    }
}
