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

/** Registers guarded Admin/Accountant endpoints for paid-invoice enrollment reconciliation. */
@Component
@RequiredArgsConstructor
@Slf4j
public class PaidEnrollmentReconciliationPermissionBootstrap implements ApplicationRunner {
    private static final List<EndpointPermission> ENDPOINTS = List.of(
            new EndpointPermission("GET", "/api/tuition/invoices/enrollment-reconciliation",
                    "Đối soát hóa đơn đã thanh toán nhưng chưa ghi danh", List.of("ADMIN", "ACCOUNTANT")),
            new EndpointPermission("POST", "/api/tuition/invoices/{invoiceId}/enrollment-reconciliation",
                    "Thử lại ghi danh từ hóa đơn đã thanh toán", List.of("ADMIN", "ACCOUNTANT"))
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
                        created.setModule("tuition");
                        created.setDescription(endpoint.description());
                        return permissionRepository.save(created);
                    });

            for (String roleCode : endpoint.roles()) {
                roleRepository.findByCode(roleCode).ifPresent(role -> {
                    RolePermission grant = rolePermissionRepository
                            .findByRole_IdAndPermission_Id(role.getId(), permission.getId())
                            .orElseGet(() -> {
                                RolePermission created = new RolePermission();
                                created.setRole(role);
                                created.setPermission(permission);
                                return created;
                            });
                    grant.setIsEnabled(true);
                    rolePermissionRepository.save(grant);
                });
            }
        }
        permissionManager.clearAllCache();
        log.info("[RBAC] Ensured {} paid enrollment reconciliation permissions", ENDPOINTS.size());
    }

    private record EndpointPermission(String method, String path, String description, List<String> roles) {}
}
