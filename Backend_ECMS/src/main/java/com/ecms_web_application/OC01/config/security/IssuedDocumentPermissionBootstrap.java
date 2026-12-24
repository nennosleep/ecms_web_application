package com.ecms_web_application.OC01.config.security;

import com.ecms_web_application.OC01.entity.Permission;
import com.ecms_web_application.OC01.entity.Role;
import com.ecms_web_application.OC01.entity.RolePermission;
import com.ecms_web_application.OC01.repository.PermissionRepository;
import com.ecms_web_application.OC01.repository.RolePermissionRepository;
import com.ecms_web_application.OC01.repository.RoleRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/** Ensures certificate workflow endpoints are registered in RBAC on existing installations. */
@Component
@RequiredArgsConstructor
@Slf4j
public class IssuedDocumentPermissionBootstrap implements ApplicationRunner {

    private static final List<EndpointPermission> ENDPOINTS = List.of(
            new EndpointPermission("POST", "/api/issued-documents/draft",
                    "Tạo bản nháp bảng điểm hoặc chứng chỉ",
                    List.of("ADMIN", "ACADEMIC_ADMIN", "STAFF", "INSTRUCTOR")),
            new EndpointPermission("POST", "/api/issued-documents/courses/{courseId}/import-scores",
                    "Nhập điểm chứng chỉ từ Excel",
                    List.of("ACADEMIC_ADMIN", "STAFF", "INSTRUCTOR")),
            new EndpointPermission("PUT", "/api/issued-documents/{id}/draft",
                    "Cập nhật bản nháp bảng điểm hoặc chứng chỉ",
                    List.of("ADMIN", "ACADEMIC_ADMIN", "STAFF", "INSTRUCTOR")),
            new EndpointPermission("DELETE", "/api/issued-documents/{id}/draft",
                    "Xóa bản nháp chứng chỉ", List.of("INSTRUCTOR", "ACADEMIC_ADMIN", "STAFF")),
            new EndpointPermission("POST", "/api/issued-documents/courses/{courseId}/issue-bulk",
                    "Cấp văn bằng hàng loạt theo khóa học", List.of("INSTRUCTOR", "ACADEMIC_ADMIN", "STAFF")),
            new EndpointPermission("POST", "/api/issued-documents/courses/{courseId}/submit-approval",
                    "Gửi duyệt danh sách chứng chỉ theo khóa học", List.of("INSTRUCTOR", "ACADEMIC_ADMIN", "STAFF")),
            new EndpointPermission("GET", "/api/issued-documents/{id}/preview",
                    "Xem trước PDF văn bằng", List.of("INSTRUCTOR", "ACADEMIC_ADMIN", "STAFF")),
            new EndpointPermission("GET", "/api/issued-documents/{id}/download",
                    "Tải PDF văn bằng", List.of("INSTRUCTOR", "ACADEMIC_ADMIN", "STAFF", "STUDENT")),
            new EndpointPermission("GET", "/api/issued-documents/my",
                    "Xem văn bằng của học viên đang đăng nhập", List.of("STUDENT"))
    );

    private final PermissionRepository permissionRepository;
    private final RoleRepository roleRepository;
    private final RolePermissionRepository rolePermissionRepository;
    private final PermissionManager permissionManager;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        for (EndpointPermission endpoint : ENDPOINTS) {
            Permission permission = permissionRepository
                    .findByMethodAndEndpointPattern(endpoint.method(), endpoint.path())
                    .orElseGet(() -> {
                        Permission created = new Permission();
                        created.setMethod(endpoint.method());
                        created.setEndpointPattern(endpoint.path());
                        created.setModule("certificate");
                        created.setDescription(endpoint.description());
                        return permissionRepository.save(created);
                    });

            for (String roleCode : endpoint.roles()) {
                roleRepository.findByCode(roleCode).ifPresent(role -> grant(role, permission));
            }
        }

        permissionManager.clearAllCache();
        log.info("[RBAC] Ensured {} certificate workflow permissions for configured document roles",
                ENDPOINTS.size());
    }

    private void grant(Role role, Permission permission) {
        RolePermission rolePermission = rolePermissionRepository
                .findByRole_IdAndPermission_Id(role.getId(), permission.getId())
                .orElseGet(() -> {
                    RolePermission created = new RolePermission();
                    created.setRole(role);
                    created.setPermission(permission);
                    return created;
                });
        rolePermission.setIsEnabled(true);
        rolePermissionRepository.save(rolePermission);
    }

    private record EndpointPermission(String method, String path, String description, List<String> roles) {}
}
