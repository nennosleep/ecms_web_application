package com.ecms_web_application.OC01.config.security;

import com.ecms_web_application.OC01.entity.Permission;
import com.ecms_web_application.OC01.entity.RolePermission;
import com.ecms_web_application.OC01.repository.PermissionRepository;
import com.ecms_web_application.OC01.repository.RolePermissionRepository;
import com.ecms_web_application.OC01.repository.RoleRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/** Registers course viewing permissions on existing installations. */
@Component
@RequiredArgsConstructor
public class AcademicCourseViewPermissionBootstrap implements ApplicationRunner {
    private record ViewPermission(String path, String module, String description) {}

    private static final List<ViewPermission> PERMISSIONS = List.of(
            new ViewPermission("/api/enrollments", "enrollment", "Xem danh sách ghi danh"),
            new ViewPermission("/api/enrollments/summary", "enrollment", "Xem tổng quan ghi danh"),
            new ViewPermission("/api/enrollments/{enrollmentId}", "enrollment", "Xem chi tiết ghi danh"),
            new ViewPermission("/api/enrollments/{enrollmentId}/attendance", "attendance", "Xem lịch sử điểm danh học viên"),
            new ViewPermission("/api/enrollments/{enrollmentId}/status-history", "enrollment", "Xem lịch sử ghi danh"),
            new ViewPermission("/api/enrollments/course/{courseId}/roster/export", "enrollment", "Xuất danh sách học viên"),
            new ViewPermission("/api/enrollments/course/{courseId}/grade-review-status", "enrollment", "Xem trạng thái duyệt bảng điểm"),
            new ViewPermission("/api/courses/{courseId}/attendance", "attendance", "Xem danh sách điểm danh khóa học"),
            new ViewPermission("/api/courses/{courseId}/attendance/export", "attendance", "Xuất danh sách điểm danh"),
            new ViewPermission("/api/courses/{courseId}/sessions/{sessionId}/attendance", "attendance", "Xem điểm danh buổi học"),
            new ViewPermission("/api/courses/{courseId}/sessions/{sessionId}/attendance/history", "attendance", "Xem lịch sử điểm danh buổi học"),
            new ViewPermission("/api/issued-documents/courses/{courseId}", "certificate", "Xem bảng điểm và chứng chỉ theo khóa học"),
            new ViewPermission("/api/issued-documents/{id}", "certificate", "Xem chi tiết bảng điểm và chứng chỉ"),
            new ViewPermission("/api/issued-documents/{id}/preview", "certificate", "Xem trước PDF bảng điểm và chứng chỉ"),
            new ViewPermission("/api/issued-documents/{id}/download", "certificate", "Tải PDF bảng điểm và chứng chỉ")
    );

    private final PermissionRepository permissionRepository;
    private final RoleRepository roleRepository;
    private final RolePermissionRepository rolePermissionRepository;
    private final PermissionManager permissionManager;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        var role = roleRepository.findByCode("ACADEMIC_ADMIN");
        if (role.isEmpty()) return;
        for (ViewPermission item : PERMISSIONS) {
            Permission permission = permissionRepository.findByMethodAndEndpointPattern("GET", item.path())
                    .orElseGet(() -> {
                        Permission created = new Permission();
                        created.setMethod("GET");
                        created.setEndpointPattern(item.path());
                        created.setModule(item.module());
                        created.setDescription(item.description());
                        return permissionRepository.save(created);
                    });
            RolePermission grant = rolePermissionRepository
                    .findByRole_IdAndPermission_Id(role.get().getId(), permission.getId())
                    .orElseGet(() -> {
                        RolePermission created = new RolePermission();
                        created.setRole(role.get());
                        created.setPermission(permission);
                        created.setIsEnabled(true);
                        return created;
                    });
            rolePermissionRepository.save(grant);
        }
        permissionManager.clearAllCache();
    }
}
