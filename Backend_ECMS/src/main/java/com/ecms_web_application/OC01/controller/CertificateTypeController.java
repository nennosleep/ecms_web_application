package com.ecms_web_application.OC01.controller;

import com.ecms_web_application.OC01.dto.request.certificate.CertificateTypeCreateRequest;
import com.ecms_web_application.OC01.dto.request.certificate.CertificateTypeUpdateRequest;
import com.ecms_web_application.OC01.dto.response.certificate.CertificateTypeResponse;
import com.ecms_web_application.OC01.service.CertificateTypeService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/certificate-types")
@RequiredArgsConstructor
public class CertificateTypeController {

    private final CertificateTypeService certificateTypeService;

    @GetMapping
    public ResponseEntity<List<CertificateTypeResponse>> getAll(
            @RequestParam(defaultValue = "true") Boolean activeOnly,
            @RequestParam(required = false) String family) {
        return ResponseEntity.ok(certificateTypeService.getAll(activeOnly, family));
    }

    @GetMapping("/{id}")
    public ResponseEntity<CertificateTypeResponse> getById(@PathVariable Long id) {
        return ResponseEntity.ok(certificateTypeService.getById(id));
    }

    @GetMapping("/code/{code}")
    public ResponseEntity<CertificateTypeResponse> getByCode(@PathVariable String code) {
        return ResponseEntity.ok(certificateTypeService.getByCode(code));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<CertificateTypeResponse> create(
            @Valid @RequestBody CertificateTypeCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(certificateTypeService.create(request));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<CertificateTypeResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody CertificateTypeUpdateRequest request) {
        return ResponseEntity.ok(certificateTypeService.update(id, request));
    }

    @PatchMapping("/{id}/toggle-active")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<CertificateTypeResponse> toggleActive(@PathVariable Long id) {
        return ResponseEntity.ok(certificateTypeService.toggleActive(id));
    }
}