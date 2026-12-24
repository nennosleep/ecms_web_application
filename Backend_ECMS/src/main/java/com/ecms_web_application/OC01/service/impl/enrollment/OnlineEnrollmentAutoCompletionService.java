package com.ecms_web_application.OC01.service.impl.enrollment;

import com.ecms_web_application.OC01.entity.Enrollment;
import com.ecms_web_application.OC01.entity.EnrollmentStatusLog;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.course.CourseResource;
import com.ecms_web_application.OC01.entity.course.Progress;
import com.ecms_web_application.OC01.entity.enums.CourseStatus;
import com.ecms_web_application.OC01.entity.enums.CourseType;
import com.ecms_web_application.OC01.entity.enums.CompletionResult;
import com.ecms_web_application.OC01.entity.enums.EnrollmentStatus;
import com.ecms_web_application.OC01.entity.enums.ProgressScope;
import com.ecms_web_application.OC01.entity.enums.QuizCategory;
import com.ecms_web_application.OC01.entity.enums.ResourceType;
import com.ecms_web_application.OC01.event.EnrollmentCompletedEvent;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.CourseResourceRepository;
import com.ecms_web_application.OC01.repository.EnrollmentRepository;
import com.ecms_web_application.OC01.repository.EnrollmentStatusLogRepository;
import com.ecms_web_application.OC01.repository.ProgressRepository;
import com.ecms_web_application.OC01.repository.QuizAttemptRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/** Automatically marks ONLINE enrollments PASSED when every required learning unit is complete. */
@Service
@RequiredArgsConstructor
@Slf4j
public class OnlineEnrollmentAutoCompletionService {
    private static final String COMPLETION_REASON =
            "Tự động hoàn thành khóa ONLINE khi học viên hoàn tất học liệu bắt buộc và đạt quiz bắt buộc";

    private final EnrollmentRepository enrollmentRepository;
    private final CourseRepository courseRepository;
    private final CourseResourceRepository courseResourceRepository;
    private final ProgressRepository progressRepository;
    private final QuizAttemptRepository quizAttemptRepository;
    private final EnrollmentStatusLogRepository statusLogRepository;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional
    public void completeIfEligible(Long enrollmentId, Long courseId) {
        Enrollment enrollment = enrollmentRepository.findByIdForUpdate(enrollmentId).orElse(null);
        if (enrollment == null || enrollment.getStatus() != EnrollmentStatus.ACTIVE
                || !courseId.equals(enrollment.getCourseId())) {
            return;
        }

        Course course = courseRepository.findById(courseId).orElse(null);
        if (course == null || course.getCourseType() != CourseType.ONLINE
                || (course.getStatus() != CourseStatus.PUBLISHED && course.getStatus() != CourseStatus.ONGOING)) {
            return;
        }

        Progress courseProgress = progressRepository
                .findByEnrollment_IdAndCourse_IdAndProgressTypeAndReferenceId(
                        enrollmentId, courseId, ProgressScope.COURSE, null)
                .orElse(null);
        if (!isAllRequiredProgressComplete(courseProgress)) {
            return;
        }

        List<CourseResource> requiredQuizzes = courseResourceRepository
                .findByCourse_IdOrderByOrderIndexAsc(courseId).stream()
                .filter(resource -> resource.getResourceType() == ResourceType.QUIZ)
                .filter(resource -> Boolean.TRUE.equals(resource.getIsRequired())
                        || resource.getQuizCategory() == QuizCategory.MANDATORY)
                .toList();
        for (CourseResource quiz : requiredQuizzes) {
            if (quizAttemptRepository.findPassedAttempts(quiz.getId(), enrollmentId).isEmpty()) {
                return;
            }
        }

        LocalDateTime now = LocalDateTime.now();
        enrollment.setStatus(EnrollmentStatus.COMPLETED);
        enrollment.setCompletionResult(CompletionResult.PASSED);
        enrollment.setCompletedAt(now);
        // completedBy is null for a system generated completion.
        enrollment.setCompletedBy(null);
        enrollment.setUpdatedAt(now);
        enrollment.setUpdatedBy(null);
        enrollmentRepository.save(enrollment);

        EnrollmentStatusLog logEntry = new EnrollmentStatusLog();
        logEntry.setEnrollmentId(enrollmentId);
        logEntry.setOldStatus(EnrollmentStatus.ACTIVE);
        logEntry.setNewStatus(EnrollmentStatus.COMPLETED);
        logEntry.setReason(COMPLETION_REASON);
        logEntry.setChangedBy(null);
        statusLogRepository.save(logEntry);

        eventPublisher.publishEvent(new EnrollmentCompletedEvent(enrollmentId, CompletionResult.PASSED));
        log.info("Automatically completed ONLINE enrollment {} for course {}", enrollmentId, courseId);
    }

    private boolean isAllRequiredProgressComplete(Progress progress) {
        return progress != null
                && progress.getTotalItems() != null
                && progress.getTotalItems() > 0
                && progress.getCompletedItems() != null
                && progress.getCompletedItems() >= progress.getTotalItems()
                && progress.getProgressPercentage() != null
                && progress.getProgressPercentage().compareTo(BigDecimal.valueOf(100)) >= 0
                && !Boolean.TRUE.equals(progress.getHasUncompletedNewContent());
    }
}
