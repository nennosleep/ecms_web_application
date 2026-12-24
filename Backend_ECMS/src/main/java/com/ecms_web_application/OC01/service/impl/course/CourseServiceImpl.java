package com.ecms_web_application.OC01.service.impl.course;

import com.ecms_web_application.OC01.config.SecurityUtils;
import com.ecms_web_application.OC01.dto.request.NotificationRequest;
import com.ecms_web_application.OC01.dto.request.course.*;
import com.ecms_web_application.OC01.dto.request.request.RequestReviewRequest;
import com.ecms_web_application.OC01.dto.response.course.*;
import com.ecms_web_application.OC01.entity.*;
import com.ecms_web_application.OC01.entity.certificate.CertificateType;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.course.CourseResource;
import com.ecms_web_application.OC01.entity.course.Question;
import com.ecms_web_application.OC01.entity.enums.*;
import com.ecms_web_application.OC01.entity.request.Request;
import com.ecms_web_application.OC01.event.CourseCancellationEmailEvent;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import com.ecms_web_application.OC01.generic.mapper.CourseModuleMapper;
import com.ecms_web_application.OC01.generic.validator.CourseValidator;
import com.ecms_web_application.OC01.repository.*;
import com.ecms_web_application.OC01.service.AuditLogService;
import com.ecms_web_application.OC01.service.CourseConflictService;
import com.ecms_web_application.OC01.service.CourseService;
import com.ecms_web_application.OC01.service.NotificationService;
import com.ecms_web_application.OC01.service.SessionService;
import com.ecms_web_application.OC01.service.handler.RequestHandlerRegistry;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.text.Normalizer;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class CourseServiceImpl implements CourseService {

    private final CourseRepository courseRepository;
    private final CourseResourceRepository resourceRepository;
    private final AccountRepository accountRepository;
    private final CategoryRepository categoryRepository;
    private final RoomRepository roomRepository;
    private final QuestionRepository questionRepository;
    private final StudentRepository studentRepository;
    private final CertificateTypeRepository certificateTypeRepository;
    private final AuditLogService auditLogService;
    private final SessionService sessionService;
    private final SessionRepository sessionRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final EnrollmentStatusLogRepository enrollmentStatusLogRepository;
    private final ApplicationEventPublisher eventPublisher;
    private final CourseValidator courseValidator;
    private final CourseModuleMapper mapper;
    private final CourseConflictService courseConflictService;
    private final RequestRepository requestRepository;
    private final RequestHandlerRegistry requestHandlerRegistry;
    private final NotificationService notificationService;

    private static final Pattern NON_ALNUM = Pattern.compile("[^a-z0-9]+");

    /** Số học viên của khóa; giữ cả học viên bảo lưu và đã hoàn thành. */
    private static final List<EnrollmentStatus> STUDENT_COUNT_STATUSES = List.of(
            EnrollmentStatus.PENDING,
            EnrollmentStatus.ACTIVE,
            EnrollmentStatus.RESERVED,
            EnrollmentStatus.COMPLETED);

    // ============================================================
    // CREATE
    // ============================================================
    @Override
    @Transactional
    public CourseResponse create(CourseCreateRequest request) {
        courseValidator.validateForCreate(request);
        Account current = SecurityUtils.requireCurrentAccount();
        String typeCode = (request.getCourseType() == CourseType.OFFLINE) ? "OFF" : "ONL";
        String code = generateCode(typeCode);
        String slug = generateUniqueSlug(slugify(request.getTitle()), null);

        Course c = new Course();
        c.setCode(code);
        c.setSlug(slug);
        c.setDisplayCode(code);
        c.setTitle(request.getTitle().trim());
        c.setShortDescription(request.getShortDescription());
        c.setDescription(request.getDescription());
        c.setThumbnailUrl(request.getThumbnailUrl());
        c.setOutcomes(request.getOutcomes());

        if (request.getCertificateTypeId() != null) {
            CertificateType certType = validateActiveCertificateType(request.getCertificateTypeId());
            c.setCertificateTypeId(certType.getId());
            c.setCertificateConfig(request.getCertificateConfig());
        } else {
            c.setCertificateConfig(request.getCertificateConfig());
        }

        String learningMode = StringUtils.hasText(request.getLearningMode())
                ? request.getLearningMode()
                : (request.getCourseType() == CourseType.OFFLINE ? "SEQUENTIAL" : "AUTONOMOUS");
        c.setLearningMode(learningMode);

        c.setAllowedRoomIds(request.getAllowedRoomIds());
        c.setTotalSessionsExpected(request.getTotalSessionsExpected());
        c.setMaxAbsencePercent(request.getMaxAbsencePercent());
        c.setPrice(request.getPrice() == null ? BigDecimal.ZERO : request.getPrice());
        c.setOldPrice(request.getOldPrice());
        c.setIsFree(Boolean.TRUE.equals(request.getIsFree()));
        c.setCourseType(request.getCourseType());
        c.setProgressType(request.getCourseType() == CourseType.OFFLINE
                ? ProgressType.SESSION_BASED : ProgressType.COMPLETION_BASED);
        c.setStatus(CourseStatus.DRAFT);
        c.setTeacher(resolveTeacher(request.getTeacherId(), current));
        c.setCreatedBy(current);
        if (request.getCategoryId() != null) {
            c.setCategory(categoryRepository.findById(request.getCategoryId())
                    .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Danh mục không tồn tại")));
        }
        if (request.getRoomId() != null) {
            c.setRoom(roomRepository.findById(request.getRoomId())
                    .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Phòng không tồn tại")));
        }

        Course saved = courseRepository.save(c);
        auditLogService.log("CREATE", "COURSE", saved.getId(), "Tạo khóa: " + saved.getTitle());
        log.info("Tạo course id={}, code={}", saved.getId(), saved.getCode());

        // Nếu người tạo gán khóa học cho một giảng viên khác, thông báo cho giảng viên đó
        if (saved.getTeacher() != null && !saved.getTeacher().getId().equals(current.getId())) {
            notifyAccounts(
                    List.of(saved.getTeacher().getId()),
                    "COURSE_TEACHER_ASSIGNED",
                    "Bạn được gán phụ trách khóa học mới",
                    String.format("Khóa học \"%s\" (%s) vừa được tạo và phân công cho bạn phụ trách.",
                            saved.getTitle(), saved.getCode()),
                    saved,
                    "NORMAL",
                    false
            );
        }

        return mapper.toCourseResponse(saved);
    }

    // ============================================================
    // GET BY ID
    // ============================================================
    @Override
    @Transactional(readOnly = true)
    public CourseDetailResponse getById(Long id) {
        Course c = courseRepository.findByIdWithRelations(id)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
        List<CourseResource> resources = resourceRepository.findByCourse_IdOrderByOrderIndexAsc(id);
        CourseDetailResponse response = mapper.toCourseDetailResponse(c, resources);
        response.setSessions(sessionService.listByCourse(id));
        response.setCurrentStudents((int) enrollmentRepository.countByCourseIdAndStatusIn(
                id, STUDENT_COUNT_STATUSES));
        return response;
    }

    // ============================================================
    // SEARCH
    // ============================================================
    @Override
    @Transactional(readOnly = true)
    public Page<CourseResponse> search(String status, String type, Long teacherId,
                                       Long categoryId, String search, Pageable pageable) {
        CourseStatus st = StringUtils.hasText(status) ? CourseStatus.valueOf(status.toUpperCase()) : null;
        CourseType tp = StringUtils.hasText(type) ? CourseType.valueOf(type.toUpperCase()) : null;
        String kw = StringUtils.hasText(search) ? search.trim() : "";

        Page<Course> courses = courseRepository.searchCourses(st, tp, teacherId, categoryId, kw, pageable);
        if (courses.isEmpty()) return courses.map(mapper::toCourseResponse);

        List<Long> courseIds = courses.getContent().stream().map(Course::getId).toList();
        Map<Long, Integer> studentCounts = enrollmentRepository
                .countByCourseIdInAndStatusInGrouped(courseIds, STUDENT_COUNT_STATUSES)
                .stream()
                .collect(Collectors.toMap(row -> (Long) row[0], row -> ((Number) row[1]).intValue()));

        return courses.map(course -> {
            CourseResponse response = mapper.toCourseResponse(course);
            response.setCurrentStudents(studentCounts.getOrDefault(course.getId(), 0));
            return response;
        });
    }

    @Override
    @Transactional(readOnly = true)
    public List<CategoryCourseCountResponse> countByCategory(String status, String type) {
        CourseStatus st = StringUtils.hasText(status) ? CourseStatus.valueOf(status.toUpperCase()) : null;
        CourseType tp = StringUtils.hasText(type) ? CourseType.valueOf(type.toUpperCase()) : null;

        return courseRepository.countCoursesByCategory(st, tp).stream()
                .map(row -> new CategoryCourseCountResponse(
                        (Long) row[0],
                        (String) row[1],
                        ((Number) row[2]).longValue()))
                .toList();
    }

    // ============================================================
    // UPDATE (nội dung — DRAFT; hoặc chỉ field lịch — PLANNED)
    // ============================================================
    @Override
    @Transactional
    public CourseResponse update(Long id, CourseUpdateRequest request) {
        courseValidator.validateForUpdate(request);
        Course c = getCourseOrThrow(id);

        // ⚡ PLANNED: chỉ cho phép đổi field lịch (totalSessionsExpected, roomId)
        if (c.getStatus() == CourseStatus.PLANNED) {
            return updateScheduleFieldsInPlanned(c, request);
        }

        assertCanEditContent(c);

        if (StringUtils.hasText(request.getTitle())) {
            c.setTitle(request.getTitle().trim());
            c.setSlug(generateUniqueSlug(slugify(request.getTitle()), id));
        }
        if (request.getShortDescription() != null) {
            if (request.getShortDescription().length() > 500) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Mô tả ngắn không vượt quá 500 ký tự");
            }
            c.setShortDescription(request.getShortDescription());
        }
        if (request.getDescription() != null) c.setDescription(request.getDescription());
        if (request.getThumbnailUrl() != null) c.setThumbnailUrl(request.getThumbnailUrl());
        if (request.getOutcomes() != null) c.setOutcomes(request.getOutcomes());

        if (request.getCertificateTypeId() != null) {
            if (request.getCertificateTypeId() <= 0) {
                c.setCertificateTypeId(null);
                c.setCertificateConfig(null);
            } else {
                CertificateType certType = validateActiveCertificateType(request.getCertificateTypeId());
                c.setCertificateTypeId(certType.getId());
            }
        }
        if (request.getCertificateConfig() != null && c.getCertificateTypeId() != null) {
            c.setCertificateConfig(request.getCertificateConfig());
        }

        if (request.getLearningMode() != null) c.setLearningMode(request.getLearningMode());
        if (request.getAllowedRoomIds() != null) c.setAllowedRoomIds(request.getAllowedRoomIds());
        if (request.getTotalSessionsExpected() != null) c.setTotalSessionsExpected(request.getTotalSessionsExpected());
        if (request.getMaxAbsencePercent() != null) c.setMaxAbsencePercent(request.getMaxAbsencePercent());
        if (request.getPrice() != null) {
            if (request.getPrice().signum() < 0) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Giá phải >= 0");
            }
            c.setPrice(request.getPrice());
        }
        if (request.getOldPrice() != null) c.setOldPrice(request.getOldPrice());
        if (request.getIsFree() != null) c.setIsFree(request.getIsFree());
        if (request.getCategoryId() != null) {
            c.setCategory(categoryRepository.findById(request.getCategoryId())
                    .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Danh mục không tồn tại")));
        }
        if (request.getRoomId() != null) {
            c.setRoom(roomRepository.findById(request.getRoomId())
                    .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Phòng không tồn tại")));
        }

        Course saved = courseRepository.save(c);
        auditLogService.log("UPDATE", "COURSE", id, "Cập nhật khóa học");
        return mapper.toCourseResponse(saved);
    }

    /**
     * Xử lý trường hợp khóa đang PLANNED — chỉ cho phép cập nhật các field liên quan lịch:
     * - totalSessionsExpected (số buổi dự kiến)
     * - roomId (phòng học chính)
     * Nếu request cố gắng đổi bất kỳ field nội dung nào → báo 409.
     */
    private CourseResponse updateScheduleFieldsInPlanned(Course c, CourseUpdateRequest request) {
        Long id = c.getId();

        boolean contentChanged =
                (StringUtils.hasText(request.getTitle()) && !request.getTitle().trim().equals(c.getTitle())) ||
                        (request.getShortDescription() != null && !Objects.equals(request.getShortDescription(), c.getShortDescription())) ||
                        (request.getDescription() != null && !Objects.equals(request.getDescription(), c.getDescription())) ||
                        (request.getThumbnailUrl() != null && !Objects.equals(request.getThumbnailUrl(), c.getThumbnailUrl())) ||
                        (request.getOutcomes() != null && !Objects.equals(request.getOutcomes(), c.getOutcomes())) ||
                        (request.getPrice() != null && request.getPrice().compareTo(c.getPrice()) != 0) ||
                        (request.getOldPrice() != null && !Objects.equals(request.getOldPrice(), c.getOldPrice())) ||
                        (request.getIsFree() != null && !Objects.equals(request.getIsFree(), c.getIsFree())) ||
                        (request.getLearningMode() != null && !Objects.equals(request.getLearningMode(), c.getLearningMode())) ||
                        (request.getAllowedRoomIds() != null && !Objects.equals(request.getAllowedRoomIds(), c.getAllowedRoomIds())) ||
                        (request.getCategoryId() != null && (c.getCategory() == null || !request.getCategoryId().equals(c.getCategory().getId()))) ||
                        (request.getCertificateTypeId() != null && !Objects.equals(request.getCertificateTypeId(), c.getCertificateTypeId())) ||
                        (request.getCertificateConfig() != null && !Objects.equals(request.getCertificateConfig(), c.getCertificateConfig()));

        if (contentChanged) {
            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Khóa đã duyệt nội dung — không thể sửa nội dung. " +
                            "Chỉ có thể cập nhật thông tin lịch (số buổi dự kiến, phòng học). " +
                            "Nếu cần sửa nội dung, hãy tạo bản nháp mới từ chức năng Nhân bản.");
        }

        // Chỉ cập nhật field lịch
        if (request.getTotalSessionsExpected() != null) {
            if (request.getTotalSessionsExpected() <= 0) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST, "total_sessions_expected phải > 0");
            }
            c.setTotalSessionsExpected(request.getTotalSessionsExpected());
        }
        if (request.getRoomId() != null) {
            c.setRoom(roomRepository.findById(request.getRoomId())
                    .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Phòng không tồn tại")));
        }

        Course saved = courseRepository.save(c);
        auditLogService.log("UPDATE_SCHEDULE", "COURSE", id, "Cập nhật thông tin lịch (PLANNED)");
        log.info("[Course] updateScheduleFieldsInPlanned courseId={}, totalSessionsExpected={}",
                id, saved.getTotalSessionsExpected());
        return mapper.toCourseResponse(saved);
    }

    // ============================================================
    // UPDATE OFFLINE INFO (cấu hình lịch — DRAFT hoặc PLANNED)
    // ============================================================
    @Override
    @Transactional
    public CourseResponse updateOfflineInfo(Long id, CourseOfflineInfoRequest request) {
        courseValidator.validateForOfflineInfo(request);
        Course c = getCourseOrThrow(id);
        assertCanEditOfflineInfo(c);

        // ===== SNAPSHOT giá trị cũ để phát hiện thay đổi =====
        Long oldTeacherId = c.getTeacher() != null ? c.getTeacher().getId() : null;
        Long oldRoomId = c.getRoom() != null ? c.getRoom().getId() : null;
        Object oldScheduleDays = c.getScheduleDays() != null ? new HashSet<>(c.getScheduleDays()) : null;
        LocalTime oldSessionStartTime = c.getSessionStartTime();
        LocalTime oldSessionEndTime = c.getSessionEndTime();
        LocalDate oldStartDate = c.getStartDate();
        LocalDate oldEndDate = c.getEndDate();
        Integer oldTotalSessions = c.getTotalSessionsExpected();

        // ===== Validate (giữ nguyên) =====
        LocalDate startDate = request.getStartDate() != null ? request.getStartDate() : c.getStartDate();
        LocalDate endDate = request.getEndDate() != null ? request.getEndDate() : c.getEndDate();
        Integer minStudents = request.getMinStudents() != null ? request.getMinStudents() : c.getMinStudents();
        Integer maxStudents = request.getMaxStudents() != null ? request.getMaxStudents() : c.getMaxStudents();
        LocalTime startTime = request.getSessionStartTime() != null ? request.getSessionStartTime() : c.getSessionStartTime();
        LocalTime endTime = request.getSessionEndTime() != null ? request.getSessionEndTime() : c.getSessionEndTime();

        if (startDate != null && endDate != null && startDate.isAfter(endDate)) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Ngày bắt đầu phải <= ngày kết thúc");
        }
        if (minStudents != null && maxStudents != null && maxStudents < minStudents) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "max_students phải >= min_students");
        }
        if (startTime != null && endTime != null && !startTime.isBefore(endTime)) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "session_start_time phải < session_end_time");
        }

        // ===== Cập nhật course fields (giữ nguyên) =====
        if (request.getMinStudents() != null) c.setMinStudents(request.getMinStudents());
        if (request.getMaxStudents() != null) c.setMaxStudents(request.getMaxStudents());
        if (request.getStartDate() != null) c.setStartDate(request.getStartDate());
        if (request.getEndDate() != null) c.setEndDate(request.getEndDate());
        if (request.getScheduleDays() != null) c.setScheduleDays(request.getScheduleDays());
        if (request.getSessionStartTime() != null) c.setSessionStartTime(request.getSessionStartTime());
        if (request.getSessionEndTime() != null) c.setSessionEndTime(request.getSessionEndTime());
        if (request.getTotalSessionsExpected() != null) {
            if (request.getTotalSessionsExpected() <= 0) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST, "total_sessions_expected phải > 0");
            }
            c.setTotalSessionsExpected(request.getTotalSessionsExpected());
        }
        c.setCourseType(CourseType.OFFLINE);
        c.setProgressType(ProgressType.SESSION_BASED);
        if (c.getLearningMode() == null) c.setLearningMode("SEQUENTIAL");

        if (request.getTeacherId() != null) {
            c.setTeacher(accountRepository.findById(request.getTeacherId())
                    .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "GV không tồn tại")));
        }
        if (request.getRoomId() != null) {
            c.setRoom(roomRepository.findById(request.getRoomId())
                    .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Phòng không tồn tại")));
        }

        Course saved = courseRepository.save(c);
        auditLogService.log("UPDATE_OFFLINE", "COURSE", id, "Cập nhật cấu hình OFFLINE");

        // ==========================================================
        // 🔽 BỔ SUNG: ĐỒNG BỘ XUỐNG SESSION (để lịch thực sự có hiệu lực)
        // ==========================================================
        Long newTeacherId = saved.getTeacher() != null ? saved.getTeacher().getId() : null;
        Long newRoomId = saved.getRoom() != null ? saved.getRoom().getId() : null;

        // (1) Đồng bộ giảng viên chính xuống tất cả session
        if (!Objects.equals(oldTeacherId, newTeacherId) && newTeacherId != null) {
            sessionService.changeCourseMainTeacher(id, newTeacherId);
            log.info("[Course] updateOfflineInfo courseId={}: đồng bộ teacher {} → session", id, newTeacherId);
        }

        // (2) Đồng bộ phòng học xuống các session chưa CANCELLED
        //     Chỉ ghi đè nếu session chưa có room riêng hoặc room hiện tại = old room
        if (!Objects.equals(oldRoomId, newRoomId) && saved.getRoom() != null) {
            List<com.ecms_web_application.OC01.entity.course.Session> sessions =
                    sessionRepository.findByCourse_IdOrderBySessionNumberAsc(id);
            int updated = 0;
            for (var s : sessions) {
                if (s.getStatus() == SessionStatus.CANCELLED) continue;
                Long currentRoomId = s.getRoom() != null ? s.getRoom().getId() : null;
                if (currentRoomId == null || Objects.equals(currentRoomId, oldRoomId)) {
                    s.setRoom(saved.getRoom());
                    sessionRepository.save(s);
                    updated++;
                }
            }
            log.info("[Course] updateOfflineInfo courseId={}: đồng bộ room {} xuống {} session", id, newRoomId, updated);
        }

        // (3) Xử lý khi thông tin lịch (schedule) thay đổi
        Object newScheduleDays = c.getScheduleDays() != null ? new HashSet<>(c.getScheduleDays()) : null;
        boolean scheduleChanged =
                !Objects.equals(oldScheduleDays, newScheduleDays)
                        || !Objects.equals(oldSessionStartTime, c.getSessionStartTime())
                        || !Objects.equals(oldSessionEndTime, c.getSessionEndTime())
                        || !Objects.equals(oldStartDate, c.getStartDate())
                        || !Objects.equals(oldEndDate, c.getEndDate())
                        || !Objects.equals(oldTotalSessions, c.getTotalSessionsExpected());

        if (scheduleChanged) {
            List<com.ecms_web_application.OC01.entity.course.Session> sessions =
                    sessionRepository.findByCourse_IdOrderBySessionNumberAsc(id);

            // Không cho đổi lịch khi đã có buổi đã chốt
            boolean hasScheduled = sessions.stream()
                    .anyMatch(s -> s.getStatus() == SessionStatus.SCHEDULED);
            if (hasScheduled) {
                throw new ErrorHandler(HttpStatus.CONFLICT,
                        "Không thể đổi lịch học khi đã có buổi ở trạng thái SCHEDULED. " +
                                "Vui lòng hủy hoặc xử lý các buổi đã chốt trước khi đổi lịch.");
            }

            // Xóa các session DRAFT để chuẩn bị generate lại lịch mới
            List<com.ecms_web_application.OC01.entity.course.Session> draftSessions = sessions.stream()
                    .filter(s -> s.getStatus() == SessionStatus.DRAFT)
                    .toList();
            if (!draftSessions.isEmpty()) {
                try {
                    sessionRepository.deleteAll(draftSessions);
                    log.info("[Course] updateOfflineInfo courseId={}: đã xóa {} session DRAFT do thay đổi lịch. "
                                    + "Cần gọi API generate-sessions để tạo lại lịch mới.",
                            id, draftSessions.size());
                } catch (Exception ex) {
                    throw new ErrorHandler(HttpStatus.CONFLICT,
                            "Không thể xóa session DRAFT cũ do thay đổi lịch. Chi tiết: " + ex.getMessage());
                }
            }
        }

        // ===== Thông báo cho giảng viên mới (giữ nguyên) =====
        if (newTeacherId != null && !Objects.equals(oldTeacherId, newTeacherId)) {
            notifyAccounts(
                    List.of(newTeacherId),
                    "COURSE_TEACHER_ASSIGNED",
                    "Phân công giảng dạy khóa học",
                    String.format("Bạn vừa được phân công làm giảng viên chính cho khóa học OFFLINE \"%s\" (%s).",
                            saved.getTitle(), saved.getCode()),
                    saved,
                    "HIGH",
                    true
            );
        }

        return mapper.toCourseResponse(saved);
    }

    // ============================================================
    // SUBMIT FOR REVIEW
    // ============================================================
    @Override
    @Transactional
    public CourseResponse submitForReview(Long id) {
        Course c = getCourseOrThrow(id);
        if (c.getStatus() != CourseStatus.DRAFT) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Chỉ submit khóa ở DRAFT (hiện tại: " + c.getStatus() + ")");
        }
        boolean hasPending = requestRepository
                .existsByRequestTypeAndTargetEntityTypeAndTargetEntityIdAndStatus(
                        RequestType.COURSE_REVIEW, "COURSE", id, RequestStatus.PENDING);
        if (hasPending) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Đã có yêu cầu kiểm duyệt đang chờ cho khóa học này");
        }
        validateBeforeSubmit(c);
        c.setStatus(CourseStatus.PENDING_REVIEW);
        Course saved = courseRepository.save(c);
        auditLogService.log("SUBMIT_REVIEW", "COURSE", id, null);

        // Gửi thông báo cho toàn bộ ACADEMIC_ADMIN khi submit khóa học
        notifyAcademicAdmins(
                "COURSE_SUBMITTED",
                "Yêu cầu kiểm duyệt khóa học mới",
                String.format("Khóa học %s \"%s\" (%s) vừa được gửi yêu cầu kiểm duyệt.",
                        saved.getCourseType(), saved.getTitle(), saved.getCode()),
                saved,
                "HIGH"
        );

        return mapper.toCourseResponse(saved);
    }

    // ============================================================
    // WITHDRAW REVIEW
    // ============================================================
    @Override
    @Transactional
    public void withdrawReviewRequest(Long courseId) {
        Course c = getCourseOrThrow(courseId);
        if (c.getStatus() != CourseStatus.PENDING_REVIEW) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Chỉ thu hồi được khi COURSE đang PENDING_REVIEW (hiện tại: " + c.getStatus() + ")");
        }

        Request pendingRequest = requestRepository.findLatestByTargetAndTypeAndStatus(
                        "COURSE", courseId, RequestType.COURSE_REVIEW, RequestStatus.PENDING)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Không tìm thấy yêu cầu kiểm duyệt đang chờ cho khóa học này"));

        Long currentId = SecurityUtils.requireCurrentAccountId();
        boolean isRequester = currentId.equals(pendingRequest.getRequesterId());
        boolean isAdmin = SecurityUtils.hasRole("ADMIN");
        if (!isRequester && !isAdmin) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, "Chỉ người gửi yêu cầu hoặc ADMIN mới được thu hồi");
        }

        pendingRequest.setStatus(RequestStatus.CANCELLED);
        pendingRequest.setResolvedAt(LocalDateTime.now());
        pendingRequest.setResolvedBy(currentId);
        requestRepository.save(pendingRequest);

        requestHandlerRegistry.get(pendingRequest.getRequestType()).onCancel(pendingRequest);

        auditLogService.log("WITHDRAW_REVIEW", "COURSE", courseId, "Thu hồi yêu cầu kiểm duyệt code=" + pendingRequest.getRequestCode());
        log.info("[Course] Withdraw review courseId={}, requestId={}, by={}", courseId, pendingRequest.getId(), currentId);

        Course updated = getCourseOrThrow(courseId);
        notifyAcademicAdmins(
                "COURSE_REVIEW_WITHDRAWN",
                "Yêu cầu duyệt khóa học đã được thu hồi",
                String.format("Yêu cầu kiểm duyệt (%s) cho khóa học \"%s\" (%s) đã được thu hồi.",
                        pendingRequest.getRequestCode(), updated.getTitle(), updated.getCode()),
                updated,
                "NORMAL"
        );
    }

    // ============================================================
    // REVIEW (Đồng bộ cả bảng `courses` và bảng `requests`)
    // ============================================================
    @Override
    @Transactional
    public CourseResponse review(Long id, CourseReviewRequest request) {
        Course c = getCourseOrThrow(id);
        if (c.getStatus() != CourseStatus.PENDING_REVIEW) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Chỉ duyệt khóa ở PENDING_REVIEW");
        }

        boolean isApproved = Boolean.TRUE.equals(request.getApproved());
        if (!isApproved && !StringUtils.hasText(request.getRejectReason())) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Lý do từ chối là bắt buộc");
        }

        Long currentId = SecurityUtils.requireCurrentAccountId();

        // Tìm yêu cầu COURSE_REVIEW đang PENDING của khóa học này để đồng bộ
        Optional<Request> pendingRequestOpt = requestRepository.findLatestByTargetAndTypeAndStatus(
                "COURSE", id, RequestType.COURSE_REVIEW, RequestStatus.PENDING);

        if (pendingRequestOpt.isPresent()) {
            Request pendingRequest = pendingRequestOpt.get();
            pendingRequest.setStatus(isApproved ? RequestStatus.APPROVED : RequestStatus.REJECTED);
            pendingRequest.setResolvedAt(LocalDateTime.now());
            pendingRequest.setResolvedBy(currentId);
            if (!isApproved) {
                pendingRequest.setRejectReason(request.getRejectReason().trim());
            }
            requestRepository.save(pendingRequest);

            RequestReviewRequest reviewDto = new RequestReviewRequest();
            reviewDto.setApproved(isApproved);
            if (!isApproved) {
                reviewDto.setNote(request.getRejectReason().trim());
            }

            // Ủy quyền cho CourseReviewHandler cập nhật Course, check conflict & gửi thông báo
            if (isApproved) {
                requestHandlerRegistry.get(pendingRequest.getRequestType())
                        .onApprove(pendingRequest, reviewDto);
            } else {
                requestHandlerRegistry.get(pendingRequest.getRequestType())
                        .onReject(pendingRequest, reviewDto);
            }
        } else {
            // Fallback: chỉ chạy khi Course ở PENDING_REVIEW nhưng không có bản ghi trong bảng requests
            if (isApproved) {
                c.setStatus(c.getCourseType() == CourseType.OFFLINE
                        ? CourseStatus.PLANNED
                        : CourseStatus.PUBLISHED);
            } else {
                c.setStatus(CourseStatus.DRAFT);
            }
            Course fallbackSaved = courseRepository.save(c);

            List<Long> ownerIds = collectCourseOwnerIds(fallbackSaved);
            if (isApproved) {
                boolean isOffline = fallbackSaved.getCourseType() == CourseType.OFFLINE;
                notifyAccounts(
                        ownerIds,
                        "COURSE_APPROVED",
                        isOffline ? "Khóa học đã được duyệt nội dung" : "Khóa học đã được duyệt và xuất bản",
                        isOffline
                                ? String.format("Nội dung khóa học OFFLINE \"%s\" (%s) đã được phê duyệt và chuyển sang trạng thái chờ xếp lịch (PLANNED).",
                                fallbackSaved.getTitle(), fallbackSaved.getCode())
                                : String.format("Khóa học ONLINE \"%s\" (%s) đã được phê duyệt và xuất bản công khai.",
                                fallbackSaved.getTitle(), fallbackSaved.getCode()),
                        fallbackSaved,
                        "HIGH",
                        true
                );
            } else {
                notifyAccounts(
                        ownerIds,
                        "COURSE_REJECTED",
                        "Yêu cầu duyệt khóa học bị từ chối",
                        String.format("Khóa học \"%s\" (%s) bị từ chối duyệt và đã trả về bản nháp. Lý do: %s",
                                fallbackSaved.getTitle(), fallbackSaved.getCode(), request.getRejectReason().trim()),
                        fallbackSaved,
                        "HIGH",
                        true
                );
            }
        }

        Course saved = getCourseOrThrow(id);
        auditLogService.log(
                isApproved ? "APPROVE" : "REJECT",
                "COURSE",
                id,
                isApproved ? "Duyệt khóa học -> " + saved.getStatus() : request.getRejectReason().trim()
        );

        return mapper.toCourseResponse(saved);
    }

    // ============================================================
    // ARCHIVE
    // ============================================================
    @Override
    @Transactional
    public CourseResponse archive(Long id) {
        Course c = getCourseOrThrow(id);
        c.setStatus(CourseStatus.ARCHIVED);
        Course saved = courseRepository.save(c);
        auditLogService.log("ARCHIVE", "COURSE", id, null);

        notifyAccounts(
                collectCourseOwnerIds(saved),
                "COURSE_ARCHIVED",
                "Khóa học đã được lưu trữ",
                String.format("Khóa học \"%s\" (%s) đã được chuyển sang trạng thái lưu trữ (ARCHIVED).",
                        saved.getTitle(), saved.getCode()),
                saved,
                "NORMAL",
                false
        );

        return mapper.toCourseResponse(saved);
    }

    // ============================================================
    // CANCEL
    // ============================================================
    @Override
    @Transactional
    public CourseResponse cancel(Long id, String reason) {
        Course c = getCourseOrThrow(id);
        if (c.getStatus() == CourseStatus.CANCELLED) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Khóa đã bị hủy");
        }
        if (!StringUtils.hasText(reason)) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Lý do hủy là bắt buộc");
        }

        // Lấy danh sách accountId của học viên TRƯỚC khi chuyển enrollment sang TERMINATED
        List<Long> enrolledStudentAccountIds = studentRepository.findAccountIdsByCourseId(id);

        c.setStatus(CourseStatus.CANCELLED);
        Course saved = courseRepository.save(c);

        List<Enrollment> active = new ArrayList<>();
        active.addAll(enrollmentRepository.findByCourseIdAndStatus(id, EnrollmentStatus.PENDING));
        active.addAll(enrollmentRepository.findByCourseIdAndStatus(id, EnrollmentStatus.ACTIVE));
        active.addAll(enrollmentRepository.findByCourseIdAndStatus(id, EnrollmentStatus.RESERVED));

        List<Long> terminatedStudentIds = active.stream()
                .map(Enrollment::getStudentId)
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        eventPublisher.publishEvent(new CourseCancellationEmailEvent(id, reason, terminatedStudentIds));

        Long actorId = SecurityUtils.getCurrentAccountId();
        LocalDateTime now = LocalDateTime.now();

        for (Enrollment e : active) {
            EnrollmentStatus oldStatus = e.getStatus();
            e.setStatus(EnrollmentStatus.TERMINATED);
            e.setTerminationReason("Khóa học bị hủy: " + reason);
            e.setTerminatedAt(now);
            e.setTerminatedBy(actorId);
            enrollmentRepository.save(e);

            EnrollmentStatusLog logEntry = new EnrollmentStatusLog();
            logEntry.setEnrollmentId(e.getId());
            logEntry.setOldStatus(oldStatus);
            logEntry.setNewStatus(EnrollmentStatus.TERMINATED);
            logEntry.setReason("Khóa học bị hủy: " + reason);
            logEntry.setChangedBy(actorId);
            enrollmentStatusLogRepository.save(logEntry);
        }
        log.info("[Course] CANCELLED courseId={}, terminated {} enrollments", id, active.size());

        auditLogService.log("CANCEL", "COURSE", id, reason);

        // 1. Thông báo cho giảng viên & người tạo khóa học
        notifyAccounts(
                collectCourseOwnerIds(saved),
                "COURSE_CANCELLED",
                "Khóa học đã bị hủy",
                String.format("Khóa học \"%s\" (%s) đã bị hủy. Lý do: %s",
                        saved.getTitle(), saved.getCode(), reason),
                saved,
                "URGENT",
                true
        );

        // 2. Thông báo cho toàn bộ học viên đã ghi danh vào khóa học
        if (enrolledStudentAccountIds != null && !enrolledStudentAccountIds.isEmpty()) {
            notifyAccounts(
                    enrolledStudentAccountIds,
                    "COURSE_CANCELLED",
                    "Thông báo hủy khóa học",
                    String.format("Khóa học \"%s\" (%s) đã bị hủy. Lý do: %s. Vui lòng liên hệ trung tâm để được hỗ trợ bảo lưu hoặc hoàn học phí.",
                            saved.getTitle(), saved.getCode(), reason),
                    saved,
                    "URGENT",
                    false
            );
        }

        return mapper.toCourseResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public CourseConflictPreviewResponse previewConflictsForCourse(Long courseId) {
        Course c = getCourseOrThrow(courseId);
        List<CourseConflictDetail> conflicts = courseConflictService.checkCourseConflict(c);
        return CourseConflictPreviewResponse.builder()
                .hasConflicts(!conflicts.isEmpty())
                .conflictCount(conflicts.size())
                .conflicts(conflicts)
                .build();
    }

    // ============================================================
    // COPY
    // ============================================================
    @Override
    @Transactional
    public CourseDetailResponse copy(Long sourceCourseId, CourseCopyRequest request) {
        Course src = courseRepository.findByIdWithRelations(sourceCourseId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa gốc không tồn tại"));
        if (courseRepository.existsByDisplayCode(request.getNewDisplayCode())) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "display_code đã tồn tại");
        }
        Account current = SecurityUtils.requireCurrentAccount();
        String typeCode = src.getCourseType() == CourseType.OFFLINE ? "OFF" : "ONL";
        String code = generateCode(typeCode);
        String slug = generateUniqueSlug(slugify(request.getNewTitle()), null);

        Course copy = new Course();
        copy.setCode(code);
        copy.setSlug(slug);
        copy.setDisplayCode(request.getNewDisplayCode());
        copy.setTitle(request.getNewTitle());
        copy.setShortDescription(src.getShortDescription());
        copy.setDescription(src.getDescription());
        copy.setThumbnailUrl(src.getThumbnailUrl());
        copy.setOutcomes(src.getOutcomes());
        copy.setCertificateTypeId(src.getCertificateTypeId());
        copy.setCertificateConfig(src.getCertificateConfig() != null ? new LinkedHashMap<>(src.getCertificateConfig()) : null);
        copy.setLearningMode(src.getLearningMode());
        copy.setAllowedRoomIds(src.getAllowedRoomIds());
        copy.setTotalSessionsExpected(src.getTotalSessionsExpected());
        copy.setMaxAbsencePercent(src.getMaxAbsencePercent());
        copy.setPrice(Boolean.TRUE.equals(request.getResetPrice()) ? BigDecimal.ZERO : src.getPrice());
        copy.setOldPrice(src.getOldPrice());
        copy.setIsFree(src.getIsFree());
        copy.setCourseType(src.getCourseType());
        copy.setProgressType(src.getProgressType());
        copy.setStatus(CourseStatus.DRAFT);
        copy.setCategory(src.getCategory());
        copy.setTeacher(src.getTeacher());
        copy.setCreatedBy(current);
        copy.setCopiedFromCourseId(src.getId());
        Course savedCopy = courseRepository.save(copy);

        Map<Long, CourseResource> idMap = new HashMap<>();
        for (CourseResource srcR : resourceRepository.findByCourse_IdOrderByOrderIndexAsc(src.getId())) {
            CourseResource newParent = srcR.getParent() != null ? idMap.get(srcR.getParent().getId()) : null;
            CourseResource newR = mapper.cloneResource(srcR, savedCopy, newParent, current);
            idMap.put(srcR.getId(), resourceRepository.save(newR));
        }

        List<Question> srcQuestions = questionRepository.findByCourse_Id(src.getId());
        for (Question sq : srcQuestions) {
            CourseResource newLesson = sq.getLesson() != null ? idMap.get(sq.getLesson().getId()) : null;
            Question nq = mapper.cloneQuestion(sq, savedCopy, newLesson);
            questionRepository.save(nq);
        }
        auditLogService.log("COPY", "COURSE", savedCopy.getId(), "Copy từ course " + src.getId());
        log.info("Copy course {} → {}", src.getId(), savedCopy.getId());
        return getById(savedCopy.getId());
    }

    // ============================================================
    // SOFT / HARD DELETE
    // ============================================================
    @Override
    @Transactional
    public void softDelete(Long id) {
        Course c = getCourseOrThrow(id);
        if (c.getStatus() != CourseStatus.ARCHIVED && c.getStatus() != CourseStatus.DRAFT) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Chỉ xóa mềm khóa DRAFT/ARCHIVED");
        }
        c.setDeletedAt(LocalDateTime.now());
        courseRepository.save(c);
        auditLogService.log("SOFT_DELETE", "COURSE", id, null);
    }

    @Override
    @Transactional
    public void hardDelete(Long id) {
        Course c = getCourseOrThrow(id);
        if (c.getStatus() != CourseStatus.DRAFT) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Chỉ xóa cứng khóa DRAFT");
        }
        courseRepository.delete(c);
        auditLogService.log("HARD_DELETE", "COURSE", id, null);
    }

    // ============================================================
    // CHANGE TEACHER
    // ============================================================
    @Override
    @Transactional
    public CourseResponse changeTeacher(Long courseId, Long newTeacherId) {
        Course c = getCourseOrThrow(courseId);
        if (c.getCourseType() != CourseType.OFFLINE) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Chỉ đổi GV chính cho khóa OFFLINE");
        }
        assertCanChangeTeacher(c);

        Long oldTeacherId = c.getTeacher() != null ? c.getTeacher().getId() : null;

        sessionService.changeCourseMainTeacher(courseId, newTeacherId);
        Course updated = getCourseOrThrow(courseId);

        // Thông báo cho giảng viên mới được phân công
        if (newTeacherId != null && !Objects.equals(oldTeacherId, newTeacherId)) {
            notifyAccounts(
                    List.of(newTeacherId),
                    "COURSE_TEACHER_ASSIGNED",
                    "Phân công giảng dạy khóa học",
                    String.format("Bạn vừa được phân công làm giảng viên chính cho khóa học \"%s\" (%s).",
                            updated.getTitle(), updated.getCode()),
                    updated,
                    "HIGH",
                    true
            );
        }

        // Thông báo cho giảng viên cũ nếu bị thay thế
        if (oldTeacherId != null && !Objects.equals(oldTeacherId, newTeacherId)) {
            notifyAccounts(
                    List.of(oldTeacherId),
                    "COURSE_TEACHER_REPLACED",
                    "Thay đổi phân công giảng dạy",
                    String.format("Bạn không còn là giảng viên chính của khóa học \"%s\" (%s).",
                            updated.getTitle(), updated.getCode()),
                    updated,
                    "NORMAL",
                    true
            );
        }

        return mapper.toCourseResponse(updated);
    }

    // ============================================================
    // FINALIZE SCHEDULE
    // ============================================================
    @Transactional
    @Override
    public CourseResponse finalizeSchedule(Long courseId) {
        Course c = getCourseOrThrow(courseId);

        if (c.getCourseType() != CourseType.OFFLINE) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "finalizeSchedule chỉ áp dụng cho khóa OFFLINE");
        }
        if (c.getStatus() != CourseStatus.PLANNED) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Chỉ finalize khóa ở PLANNED (hiện tại: " + c.getStatus() + ")");
        }

        if (c.getTeacher() == null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Thiếu giảng viên chính");
        }
        boolean hasRoom = c.getRoom() != null
                || (c.getAllowedRoomIds() != null && !c.getAllowedRoomIds().isEmpty());
        if (!hasRoom) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Thiếu phòng học");
        }
        if (c.getStartDate() == null || c.getEndDate() == null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Thiếu start_date / end_date");
        }
        if (c.getScheduleDays() == null || c.getScheduleDays().isEmpty()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Thiếu schedule_days");
        }
        if (c.getSessionStartTime() == null || c.getSessionEndTime() == null
                || !c.getSessionStartTime().isBefore(c.getSessionEndTime())) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Giờ học không hợp lệ");
        }
        if (c.getMinStudents() == null || c.getMaxStudents() == null
                || c.getMaxStudents() < c.getMinStudents()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "min/max students không hợp lệ");
        }
        if (c.getTotalSessionsExpected() == null || c.getTotalSessionsExpected() <= 0) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Thiếu total_sessions_expected");
        }

        List<com.ecms_web_application.OC01.entity.course.Session> sessions =
                sessionRepository.findByCourse_IdOrderBySessionNumberAsc(courseId);

        if (sessions.isEmpty()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Chưa có session nào — cần generate-sessions trước");
        }

        List<Long> missingRoom = new ArrayList<>();
        List<Long> missingTeacher = new ArrayList<>();
        for (var s : sessions) {
            if (s.getStatus() == SessionStatus.CANCELLED) continue;
            boolean hasSessionRoom = s.getRoom() != null || s.getEffectiveRoomId() != null;
            if (!hasSessionRoom) missingRoom.add(s.getId());
            if (s.getTeacher() == null) missingTeacher.add(s.getId());
        }
        if (!missingRoom.isEmpty() || !missingTeacher.isEmpty()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "Thiếu room/teacher. missingRoom=" + missingRoom + ", missingTeacher=" + missingTeacher);
        }

        List<CourseConflictDetail> conflicts = courseConflictService.checkSessionConflict(courseId);

        if (!conflicts.isEmpty()) {
            String detail = conflicts.stream()
                    .limit(5)
                    .map(cf -> {
                        String types = String.join("+", cf.getConflictTypes());
                        return "Buổi " + cf.getConflictingSessionNumber() + " (" + types + "): trùng course '" + cf.getConflictingCourseTitle() + "'";
                    })
                    .collect(Collectors.joining(" | "));
            if (conflicts.size() > 5) {
                detail += " | ... và " + (conflicts.size() - 5) + " conflict khác";
            }

            throw new ErrorHandler(HttpStatus.CONFLICT,
                    "Không thể finalize → PUBLISHED. Có " + conflicts.size()
                            + " session bị TRÙNG lịch với course khác: " + detail
                            + ". Vui lòng điều chỉnh lịch (GV/phòng) trước khi finalize.");
        }

        int scheduled = 0;
        for (var s : sessions) {
            if (s.getStatus() == SessionStatus.DRAFT) {
                s.setStatus(SessionStatus.SCHEDULED);
                sessionRepository.save(s);
                scheduled++;
            }
        }

        c.setStatus(CourseStatus.PUBLISHED);
        Course saved = courseRepository.save(c);

        auditLogService.log("FINALIZE_SCHEDULE", "COURSE", courseId,
                "scheduled " + scheduled + "/" + sessions.size() + " sessions → PUBLISHED");
        log.info("[Course] finalizeSchedule courseId={}, {} sessions → SCHEDULED, course → PUBLISHED", courseId, scheduled);

        // Thông báo cho giảng viên & người tạo khóa học khi lịch đã được chốt và xuất bản
        notifyAccounts(
                collectCourseOwnerIds(saved),
                "COURSE_PUBLISHED",
                "Khóa học OFFLINE đã chốt lịch và xuất bản",
                String.format("Lịch học của khóa \"%s\" (%s) đã được cố định (%d buổi) và mở cổng đăng ký.",
                        saved.getTitle(), saved.getCode(), scheduled),
                saved,
                "HIGH",
                true
        );

        return mapper.toCourseResponse(saved);
    }

    // ============================================================
    // NOTIFICATION HELPERS
    // ============================================================
    private List<Long> collectCourseOwnerIds(Course c) {
        Set<Long> ids = new LinkedHashSet<>();
        if (c.getCreatedBy() != null && c.getCreatedBy().getId() != null) {
            ids.add(c.getCreatedBy().getId());
        }
        if (c.getTeacher() != null && c.getTeacher().getId() != null) {
            ids.add(c.getTeacher().getId());
        }
        Long actorId = SecurityUtils.getCurrentAccountId();
        if (actorId != null) {
            ids.remove(actorId);
        }
        return new ArrayList<>(ids);
    }

    private Map<String, Object> buildCourseExtraData(Course c) {
        Map<String, Object> extra = new LinkedHashMap<>();
        extra.put("courseId", c.getId());
        if (c.getCode() != null) extra.put("courseCode", c.getCode());
        if (c.getCourseType() != null) extra.put("courseType", c.getCourseType().name());
        if (c.getStatus() != null) extra.put("status", c.getStatus().name());
        return extra;
    }

    private void notifyAccounts(List<Long> rawReceiverIds, String type, String title,
                                String content, Course c, String priority, boolean sendEmail) {
        if (rawReceiverIds == null || rawReceiverIds.isEmpty()) return;

        Long actorId = SecurityUtils.getCurrentAccountId();
        List<Long> validIds = rawReceiverIds.stream()
                .filter(Objects::nonNull)
                .filter(id -> !Objects.equals(id, actorId))
                .filter(accountRepository::existsById)
                .distinct()
                .collect(Collectors.toList());

        if (validIds.isEmpty()) return;

        try {
            NotificationRequest req = new NotificationRequest();
            req.setSenderAccountId(actorId);
            req.setReceiverAccountIds(validIds);
            req.setNotificationType(type);
            req.setTitle(title);
            req.setContent(content);
            req.setReferenceType("COURSE");
            req.setReferenceId(c.getId());
            req.setExtraData(buildCourseExtraData(c));
            req.setPriority(priority);
            req.setSendEmail(sendEmail);
            notificationService.sendNotification(req);
        } catch (Exception e) {
            log.warn("[Course] Gửi thông báo '{}' thất bại cho courseId={}: {}", type, c.getId(), e.getMessage());
        }
    }

    private void notifyAcademicAdmins(String type, String title, String content, Course c, String priority) {
        Long actorId = SecurityUtils.getCurrentAccountId();
        List<Long> academicAdminIds = accountRepository.findByRoleCode("ACADEMIC_ADMIN").stream()
                .filter(a -> Boolean.TRUE.equals(a.getIsActive()) && a.getDeletedAt() == null)
                .map(Account::getId)
                .filter(id -> !Objects.equals(id, actorId))
                .distinct()
                .collect(Collectors.toList());

        if (academicAdminIds.isEmpty()) return;

        try {
            NotificationRequest req = new NotificationRequest();
            req.setSenderAccountId(actorId);
            req.setReceiverAccountIds(academicAdminIds);
            req.setNotificationType(type);
            req.setTitle(title);
            req.setContent(content);
            req.setReferenceType("COURSE");
            req.setReferenceId(c.getId());
            req.setExtraData(buildCourseExtraData(c));
            req.setPriority(priority);
            req.setSendEmail(false);
            notificationService.sendNotification(req);
        } catch (Exception e) {
            log.warn("[Course] Gửi thông báo '{}' tới ACADEMIC_ADMIN thất bại cho courseId={}: {}", type, c.getId(), e.getMessage());
        }
    }

    // ============================================================
    // PRIVATE HELPERS
    // ============================================================
    private CertificateType validateActiveCertificateType(Long certificateTypeId) {
        CertificateType certType = certificateTypeRepository.findById(certificateTypeId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Loại chứng chỉ không tồn tại"));
        if (!Boolean.TRUE.equals(certType.getIsActive())) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Loại chứng chỉ này đang ngừng áp dụng");
        }
        return certType;
    }

    private Course getCourseOrThrow(Long id) {
        return courseRepository.findById(id)
                .filter(c -> c.getDeletedAt() == null)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Khóa học không tồn tại"));
    }

    private void assertCanEditContent(Course c) {
        if (c.getStatus() != CourseStatus.DRAFT) {
            String hint = (c.getStatus() == CourseStatus.PENDING_REVIEW)
                    ? " Vui lòng thu hồi yêu cầu kiểm duyệt (POST /api/courses/" + c.getId() + "/withdraw-review) trước khi sửa."
                    : (c.getStatus() == CourseStatus.PLANNED
                    ? " Khóa đã duyệt nội dung — không thể sửa. Nếu cần sửa, hãy tạo bản nháp mới từ chức năng Nhân bản."
                    : "");
            throw new ErrorHandler(HttpStatus.CONFLICT, "Chỉ sửa nội dung khóa học ở trạng thái DRAFT (hiện tại: " + c.getStatus() + ")." + hint);
        }
    }

    private void assertCanEditOfflineInfo(Course c) {
        if (c.getStatus() != CourseStatus.DRAFT && c.getStatus() != CourseStatus.PLANNED) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Chỉ cấu hình lịch học ở DRAFT hoặc PLANNED (hiện tại: " + c.getStatus() + ")");
        }
    }

    private void assertCanChangeTeacher(Course c) {
        if (c.getStatus() != CourseStatus.DRAFT && c.getStatus() != CourseStatus.PLANNED && c.getStatus() != CourseStatus.PUBLISHED) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Chỉ đổi GV chính khi khóa ở DRAFT/PLANNED/PUBLISHED (hiện tại: " + c.getStatus() + ")");
        }
    }

    private Account resolveTeacher(Long teacherId, Account current) {
        if (teacherId != null) {
            return accountRepository.findById(teacherId)
                    .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Giảng viên không tồn tại"));
        }
        return current;
    }

    private void validateBeforeSubmit(Course c) {
        if (c.getPrice().signum() <= 0 && !Boolean.TRUE.equals(c.getIsFree())) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Giá phải > 0 hoặc is_free = true");
        }
        if (c.getCourseType() == CourseType.ONLINE) {
            long chapters = resourceRepository.countByCourse_IdAndResourceType(c.getId(), ResourceType.CHAPTER);
            if (chapters == 0) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Cần ít nhất 1 Chapter");
            }
        }
    }

    private String generateCode(String typeCode) {
        String ym = DateTimeFormatter.ofPattern("yyyyMM").format(LocalDate.now());
        long count = courseRepository.count() + 1;
        return String.format("CRS-%s-%s-%03d", typeCode, ym, count);
    }

    private String generateUniqueSlug(String base, Long excludeId) {
        String s = base;
        int i = 1;
        while (excludeId == null ? courseRepository.existsBySlug(s) : courseRepository.existsBySlugAndIdNot(s, excludeId)) {
            s = base + "-" + i++;
        }
        return s;
    }

    private String slugify(String input) {
        if (input == null) return "";
        String temp = Normalizer.normalize(input, Normalizer.Form.NFD);
        temp = temp.replaceAll("\\p{InCombiningDiacriticalMarks}+", "");
        temp = temp.replaceAll("đ", "d").replaceAll("Đ", "D");
        temp = temp.toLowerCase(Locale.ROOT);
        temp = NON_ALNUM.matcher(temp).replaceAll("-");
        return temp.replaceAll("^-+|-+$", "");
    }

    @Override
    public List<EnrolledCourseResponse> getMyEnrolledCourses(Long accountId) {
        List<Object[]> results = courseRepository.findMyEnrolledCourses(accountId);

        return results.stream().map(row -> {
            Long enrollmentId = row[0] != null ? ((Number) row[0]).longValue() : null;
            Long courseId = row[1] != null ? ((Number) row[1]).longValue() : null;

            String courseCode = (String) row[2];
            String courseTitle = (String) row[3];
            String thumbnailUrl = (String) row[4];
            String enrollmentStatus = (String) row[5];

            LocalDateTime enrolledAt = row[6] != null
                    ? ((Timestamp) row[6]).toLocalDateTime()
                    : null;

            Double progressPercentage = row[7] != null
                    ? ((Number) row[7]).doubleValue()
                    : 0.0;

            String courseType = row.length > 8 && row[8] != null
                    ? row[8].toString()
                    : null;
            LocalDate holdEndDate = row.length > 9 && row[9] != null
                    ? LocalDate.parse(row[9].toString())
                    : null;

            return EnrolledCourseResponse.builder()
                    .enrollmentId(enrollmentId)
                    .courseId(courseId)
                    .courseCode(courseCode)
                    .courseTitle(courseTitle)
                    .thumbnailUrl(thumbnailUrl)
                    .enrollmentStatus(enrollmentStatus)
                    .enrolledAt(enrolledAt)
                    .progressPercentage(progressPercentage)
                    .courseType(courseType)
                    .holdEndDate(holdEndDate)
                    .build();
        }).toList();
    }

    // ============================================================
    // UPDATE CURRENT STUDENTS (cho service khác gọi)
    // ============================================================

    @Override
    @Transactional
    public void incrementCurrentStudents(Long courseId) {
        updateCurrentStudents(courseId, 1);
    }

    @Override
    @Transactional
    public void decrementCurrentStudents(Long courseId) {
        updateCurrentStudents(courseId, -1);
    }

    @Override
    @Transactional
    public void updateCurrentStudents(Long courseId, int delta) {
        if (delta == 0) return;

        int updated = courseRepository.updateCurrentStudents(courseId, delta);
        if (updated == 0) {
            throw new ErrorHandler(HttpStatus.NOT_FOUND,
                    "Khóa học không tồn tại hoặc đã bị xóa (id=" + courseId + ")");
        }

        log.info("[Course] updateCurrentStudents courseId={}, delta={}", courseId, delta);
        auditLogService.log("UPDATE_CURRENT_STUDENTS", "COURSE", courseId,
                "delta=" + delta);
    }

}