package com.ecms_web_application.OC01.controller;

import com.ecms_web_application.OC01.config.SecurityUtils;
import com.ecms_web_application.OC01.dto.request.GuardianRequest;
import com.ecms_web_application.OC01.dto.request.StudentAccountLockRequest;
import com.ecms_web_application.OC01.dto.request.StudentConvertFromLeadRequest;
import com.ecms_web_application.OC01.dto.request.StudentCreateRequest;
import com.ecms_web_application.OC01.dto.request.StudentStatusChangeRequest;
import com.ecms_web_application.OC01.dto.request.StudentUpdateRequest;
import com.ecms_web_application.OC01.dto.response.AcademicHistoryResponse;
import com.ecms_web_application.OC01.dto.response.GuardianResponse;
import com.ecms_web_application.OC01.dto.response.RequestResponse;
import com.ecms_web_application.OC01.dto.response.StudentDetailResponse;
import com.ecms_web_application.OC01.dto.response.StudentResponse;
import com.ecms_web_application.OC01.service.StudentService;
import com.ecms_web_application.OC01.repository.EnrollmentRepository;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Objects;

@RestController
@RequestMapping("/api/students")
@RequiredArgsConstructor
@Slf4j
public class StudentController {

    private final StudentService studentService;
    private final EnrollmentRepository enrollmentRepository;

    /**
     * GET /api/students/enrolled-course-ids — Danh sách courseId có ít nhất 1 học viên ACTIVE
     * Dùng cho bộ lọc khóa học trên trang danh sách học viên (loại bỏ khóa trống)
     */
    @GetMapping("/enrolled-course-ids")
    public ResponseEntity<RequestResponse> getEnrolledCourseIds() {
        java.util.List<Long> ids = enrollmentRepository.findDistinctCourseIdByStatusActive();
        return ResponseEntity.ok(new RequestResponse(ids, "Lấy danh sách courseId có học viên thành công"));
    }

    /**
     * POST /api/students — Tạo mới học viên thủ công
     */
    @PostMapping
    public ResponseEntity<RequestResponse> create(@Valid @RequestBody StudentCreateRequest request) {
        StudentResponse data = studentService.create(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new RequestResponse(data, "Tạo học viên thành công"));
    }

    /**
     * POST /api/students/convert-lead — Chuyển đổi Lead thành Student (Idempotent)
     */
    @PostMapping("/convert-lead")
    public ResponseEntity<RequestResponse> convertFromLead(@Valid @RequestBody StudentConvertFromLeadRequest request) {
        StudentResponse data = studentService.convertFromLead(request);
        return ResponseEntity.ok(new RequestResponse(data, "Chuyển đổi Lead sang Student thành công"));
    }

    /**
     * GET /api/students — Lấy danh sách học viên (phân trang + lọc theo status + tìm kiếm)
     */
    @GetMapping
    public ResponseEntity<RequestResponse> getAll(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) Long courseId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String direction
    ) {
        Sort sort = "asc".equalsIgnoreCase(direction)
                ? Sort.by(sortBy).ascending()
                : Sort.by(sortBy).descending();
        Pageable pageable = PageRequest.of(page, size, sort);

        Page<StudentResponse> data = studentService.search(search, status, courseId, pageable);
        return ResponseEntity.ok(new RequestResponse(data, "Lấy danh sách học viên thành công"));
    }

    /**
     * GET /api/students/{id} — Lấy thông tin cơ bản học viên theo ID
     */
    @GetMapping("/{id}")
    public ResponseEntity<RequestResponse> getById(@PathVariable Long id) {
        StudentResponse data = studentService.getById(id);
        return ResponseEntity.ok(new RequestResponse(data, "Lấy thông tin học viên thành công"));
    }

    /**
     * GET /api/students/{id}/detail — Lấy thông tin chi tiết học viên kèm người giám hộ và lịch sử học
     */
    @GetMapping("/{id}/detail")
    public ResponseEntity<RequestResponse> getDetailById(@PathVariable Long id) {
        StudentDetailResponse data = studentService.getDetailById(id);
        return ResponseEntity.ok(new RequestResponse(data, "Lấy chi tiết học viên thành công"));
    }

    /**
     * GET /api/students/code/{studentCode} — Lấy thông tin học viên theo mã
     */
    @GetMapping("/code/{studentCode}")
    public ResponseEntity<RequestResponse> getByStudentCode(@PathVariable String studentCode) {
        StudentResponse data = studentService.getByStudentCode(studentCode);
        return ResponseEntity.ok(new RequestResponse(data, "Lấy thông tin học viên thành công"));
    }

    /**
     * PUT /api/students/{id} — Cập nhật thông tin học viên (Mã học viên bất biến không được sửa)
     */
    @PutMapping("/{id}")
    public ResponseEntity<RequestResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody StudentUpdateRequest request
    ) {
        StudentResponse data = studentService.update(id, request);
        return ResponseEntity.ok(new RequestResponse(data, "Cập nhật học viên thành công"));
    }

    /**
     * PATCH /api/students/{id}/status — Đổi trạng thái học viên (kèm lý do)
     */
    @PatchMapping("/{id}/status")
    public ResponseEntity<RequestResponse> updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody StudentStatusChangeRequest request
    ) {
        StudentResponse data = studentService.updateStatus(id, request);
        return ResponseEntity.ok(new RequestResponse(data, "Cập nhật trạng thái học viên thành công"));
    }

    /**
     * PATCH /api/students/{id}/lock-account — Khóa / Mở khóa tài khoản đăng nhập của học viên
     */
    @PatchMapping("/{id}/lock-account")
    public ResponseEntity<RequestResponse> lockAccount(
            @PathVariable Long id,
            @Valid @RequestBody StudentAccountLockRequest request
    ) {
        StudentResponse data = studentService.lockAccount(id, request);
        String msg = Boolean.TRUE.equals(request.getIsLocked())
                ? "Khóa tài khoản học viên thành công"
                : "Mở khóa tài khoản học viên thành công";
        return ResponseEntity.ok(new RequestResponse(data, msg));
    }

    /**
     * POST /api/students/{id}/guardians — Thêm người giám hộ cho học viên
     */
    @PostMapping("/{id}/guardians")
    public ResponseEntity<RequestResponse> addGuardian(
            @PathVariable Long id,
            @Valid @RequestBody GuardianRequest request
    ) {
        GuardianResponse data = studentService.addGuardian(id, request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new RequestResponse(data, "Thêm người giám hộ thành công"));
    }

    /**
     * GET /api/students/{id}/guardians — Danh sách người giám hộ của học viên
     */
    @GetMapping("/{id}/guardians")
    public ResponseEntity<RequestResponse> getGuardians(@PathVariable Long id) {
        List<GuardianResponse> data = studentService.getGuardians(id);
        return ResponseEntity.ok(new RequestResponse(data, "Lấy danh sách người giám hộ thành công"));
    }

    /**
     * DELETE /api/students/{id}/guardians/{guardianId} — Xóa người giám hộ
     */
    @DeleteMapping("/{id}/guardians/{guardianId}")
    public ResponseEntity<RequestResponse> deleteGuardian(
            @PathVariable Long id,
            @PathVariable Long guardianId
    ) {
        studentService.deleteGuardian(id, guardianId);
        return ResponseEntity.ok(new RequestResponse("Xóa người giám hộ thành công"));
    }

    /**
     * GET /api/students/{id}/academic-histories — Lấy lịch sử học tập của học viên
     */
    @GetMapping("/{id}/academic-histories")
    public ResponseEntity<RequestResponse> getAcademicHistories(@PathVariable Long id) {
        List<AcademicHistoryResponse> data = studentService.getAcademicHistories(id);
        return ResponseEntity.ok(new RequestResponse(data, "Lấy lịch sử học tập thành công"));
    }

    /**
     * POST /api/students/{id}/notify-guardians — Gửi báo cáo học tập / điểm danh / học phí cho phụ huynh
     */
    @PostMapping("/{id}/notify-guardians")
    @PreAuthorize("hasAnyRole('ADMIN', 'LEAD', 'CONSULTANT', 'CONSULTANT_MANAGER', 'INSTRUCTOR')")
    public ResponseEntity<RequestResponse> notifyGuardians(
            @PathVariable Long id,
            @RequestBody(required = false) java.util.Map<String, String> body
    ) {
        String reportType = body != null ? body.getOrDefault("reportType", "FULL_REPORT") : "FULL_REPORT";
        String customSubject = body != null ? body.get("customSubject") : null;
        String customNote = body != null ? body.get("customNote") : null;
        var data = studentService.notifyGuardians(id, reportType, customSubject, customNote);
        return ResponseEntity.ok(new RequestResponse(data, "Đã gửi thông báo tới email phụ huynh"));
    }

    /**
     * POST /api/students/notify-bulk — Gửi email hàng loạt cho toàn bộ học viên theo khóa học
     */
    @PostMapping("/notify-bulk")
    @PreAuthorize("hasAnyRole('ADMIN', 'LEAD', 'CONSULTANT', 'CONSULTANT_MANAGER', 'INSTRUCTOR')")
    public ResponseEntity<RequestResponse> notifyBulk(
            @RequestBody java.util.Map<String, Object> body
    ) {
        Long courseId = body.get("courseId") != null
                ? Long.valueOf(body.get("courseId").toString()) : null;
        if (courseId == null) {
            return ResponseEntity.badRequest()
                    .body(new RequestResponse("courseId là bắt buộc"));
        }
        String reportType = body.getOrDefault("reportType", "CUSTOM").toString();
        String customSubject = body.get("customSubject") != null ? body.get("customSubject").toString() : null;
        String customNote = body.get("customNote") != null ? body.get("customNote").toString() : null;
        var data = studentService.notifyBulkByCourse(courseId, reportType, customSubject, customNote);
        return ResponseEntity.ok(new RequestResponse(data, "Đã gửi email hàng loạt thành công"));
    }

    /**
     * DELETE /api/students/{id} — Xóa mềm học viên (chuyển status thành INACTIVE)
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<RequestResponse> delete(@PathVariable Long id) {
        studentService.delete(id);
        return ResponseEntity.ok(new RequestResponse("Xóa học viên thành công"));
    }
    /**
     * GET /api/students/me — Học viên hiện tại tự lấy thông tin cơ bản
     */
    @GetMapping("/me")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<RequestResponse> getMyProfile() {
        Long currentAccountId = SecurityUtils.getCurrentAccountId();
        if (currentAccountId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(new RequestResponse("Không xác định được tài khoản đăng nhập"));
        }
        StudentResponse data = studentService.getByAccountId(currentAccountId);
        return ResponseEntity.ok(new RequestResponse(data, "Lấy thông tin học viên thành công"));
    }

    /**
     * GET /api/students/me/detail — Học viên hiện tại tự lấy thông tin chi tiết 360°
     */
    @GetMapping("/me/detail")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<RequestResponse> getMyDetail() {
        Long currentAccountId = SecurityUtils.getCurrentAccountId();
        if (currentAccountId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(new RequestResponse("Không xác định được tài khoản đăng nhập"));
        }
        StudentDetailResponse data = studentService.getDetailByAccountId(currentAccountId);
        return ResponseEntity.ok(new RequestResponse(data, "Lấy chi tiết học viên thành công"));
    }

    /**
     * GET /api/students/by-account/{accountId} — Lấy thông tin học viên theo accountId
     * Học viên chỉ được xem chính mình; nhân sự/quản trị có thể xem theo accountId.
     */
    @GetMapping("/by-account/{accountId}")
    @PreAuthorize("hasAnyRole('STUDENT', 'ADMIN', 'LEAD', 'CONSULTANT', 'CONSULTANT_MANAGER', 'INSTRUCTOR')")
    public ResponseEntity<RequestResponse> getByAccountId(
            @PathVariable Long accountId,
            org.springframework.security.core.Authentication authentication
    ) {
        Long currentAccountId = SecurityUtils.getCurrentAccountId();
        boolean isStaffOrAdmin = authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> java.util.Set.of(
                        "ROLE_ADMIN", "ROLE_LEAD", "ROLE_CONSULTANT",
                        "ROLE_CONSULTANT_MANAGER", "ROLE_INSTRUCTOR"
                ).contains(a.getAuthority()));

        if (!isStaffOrAdmin && !Objects.equals(currentAccountId, accountId)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(new RequestResponse("Bạn không có quyền xem thông tin của tài khoản này"));
        }

        StudentResponse data = studentService.getByAccountId(accountId);
        return ResponseEntity.ok(new RequestResponse(data, "Lấy thông tin học viên thành công"));
    }
}
