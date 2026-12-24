package com.ecms_web_application.OC01.service.impl.certificate;

import com.ecms_web_application.OC01.dto.request.certificate.CertificateTypeCreateRequest;
import com.ecms_web_application.OC01.dto.request.certificate.CertificateTypeUpdateRequest;
import com.ecms_web_application.OC01.dto.response.certificate.CertificateTypeResponse;
import com.ecms_web_application.OC01.entity.certificate.CertificateType;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import com.ecms_web_application.OC01.repository.CertificateTypeRepository;
import com.ecms_web_application.OC01.service.AuditLogService;
import com.ecms_web_application.OC01.service.CertificateTypeService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class CertificateTypeServiceImpl implements CertificateTypeService {

    private final CertificateTypeRepository certificateTypeRepository;
    private final AuditLogService auditLogService;

    private static final Set<String> ALLOWED_FAMILIES =
            Set.of("TOEIC", "IELTS", "TOEFL", "VSTEP", "INTERNAL");

    @Override
    @Transactional(readOnly = true)
    public List<CertificateTypeResponse> getAll(Boolean activeOnly, String family) {
        List<CertificateType> entities;
        if (Boolean.TRUE.equals(activeOnly)) {
            if (StringUtils.hasText(family)) {
                entities = certificateTypeRepository
                        .findByFamilyIgnoreCaseAndIsActiveTrueOrderByNameAsc(family.trim());
            } else {
                entities = certificateTypeRepository.findByIsActiveTrueOrderByNameAsc();
            }
        } else {
            entities = certificateTypeRepository.findAllByOrderByCreatedAtDesc();
            if (StringUtils.hasText(family)) {
                String fam = family.trim();
                entities = entities.stream()
                        .filter(ct -> ct.getFamily() != null && ct.getFamily().equalsIgnoreCase(fam))
                        .toList();
            }
        }
        return entities.stream().map(this::toResponse).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public CertificateTypeResponse getById(Long id) {
        CertificateType entity = findOrThrow(id);
        return toResponse(entity);
    }

    @Override
    @Transactional(readOnly = true)
    public CertificateTypeResponse getByCode(String code) {
        if (!StringUtils.hasText(code)) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Mã chứng chỉ không được để trống");
        }
        CertificateType entity = certificateTypeRepository.findByCode(code.trim().toUpperCase(Locale.ROOT))
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Loại chứng chỉ không tồn tại"));
        return toResponse(entity);
    }

    @Override
    @Transactional
    public CertificateTypeResponse create(CertificateTypeCreateRequest request) {
        String normalizedCode = request.getCode().trim().toUpperCase(Locale.ROOT);
        if (certificateTypeRepository.existsByCode(normalizedCode)) {
            throw new ErrorHandler(HttpStatus.CONFLICT, "Mã loại chứng chỉ '" + normalizedCode + "' đã tồn tại");
        }

        String normalizedFamily = validateAndNormalizeFamily(request.getFamily());
        validateValidityMonths(request.getValidityMonths());
        if (request.getScoreSchema() == null || request.getScoreSchema().isEmpty()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "score_schema không được rỗng");
        }

        CertificateType entity = new CertificateType();
        entity.setCode(normalizedCode);
        entity.setName(request.getName().trim());
        entity.setFamily(normalizedFamily);
        entity.setScoreSchema(request.getScoreSchema());
        entity.setCefrMapping(request.getCefrMapping());
        entity.setValidityMonths(request.getValidityMonths());
        entity.setIssuerName(StringUtils.hasText(request.getIssuerName()) ? request.getIssuerName().trim() : null);
        entity.setIsActive(request.getIsActive() != null ? request.getIsActive() : true);

        CertificateType saved = certificateTypeRepository.save(entity);
        auditLogService.log("CREATE", "CERTIFICATE_TYPE", saved.getId(), "Tạo loại chứng chỉ: " + saved.getCode());
        return toResponse(saved);
    }

    @Override
    @Transactional
    public CertificateTypeResponse update(Long id, CertificateTypeUpdateRequest request) {
        CertificateType entity = findOrThrow(id);

        if (StringUtils.hasText(request.getCode())) {
            String normalizedCode = request.getCode().trim().toUpperCase(Locale.ROOT);
            if (certificateTypeRepository.existsByCodeAndIdNot(normalizedCode, id)) {
                throw new ErrorHandler(HttpStatus.CONFLICT, "Mã loại chứng chỉ '" + normalizedCode + "' đã tồn tại");
            }
            entity.setCode(normalizedCode);
        }
        if (StringUtils.hasText(request.getName())) {
            entity.setName(request.getName().trim());
        }
        if (StringUtils.hasText(request.getFamily())) {
            entity.setFamily(validateAndNormalizeFamily(request.getFamily()));
        }
        if (request.getScoreSchema() != null) {
            if (request.getScoreSchema().isEmpty()) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST, "score_schema không được rỗng");
            }
            entity.setScoreSchema(request.getScoreSchema());
        }
        if (request.getCefrMapping() != null) {
            entity.setCefrMapping(request.getCefrMapping());
        }
        if (request.getValidityMonths() != null) {
            validateValidityMonths(request.getValidityMonths());
            entity.setValidityMonths(request.getValidityMonths() <= 0 ? null : request.getValidityMonths());
        }
        if (request.getIssuerName() != null) {
            entity.setIssuerName(StringUtils.hasText(request.getIssuerName()) ? request.getIssuerName().trim() : null);
        }
        if (request.getIsActive() != null) {
            entity.setIsActive(request.getIsActive());
        }

        CertificateType saved = certificateTypeRepository.save(entity);
        auditLogService.log("UPDATE", "CERTIFICATE_TYPE", saved.getId(), "Cập nhật loại chứng chỉ: " + saved.getCode());
        return toResponse(saved);
    }

    @Override
    @Transactional
    public CertificateTypeResponse toggleActive(Long id) {
        CertificateType entity = findOrThrow(id);
        entity.setIsActive(!Boolean.TRUE.equals(entity.getIsActive()));
        CertificateType saved = certificateTypeRepository.save(entity);
        auditLogService.log("TOGGLE_ACTIVE", "CERTIFICATE_TYPE", saved.getId(),
                "Đổi trạng thái isActive=" + saved.getIsActive());
        return toResponse(saved);
    }

    private CertificateType findOrThrow(Long id) {
        return certificateTypeRepository.findById(id)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Loại chứng chỉ không tồn tại"));
    }

    private String validateAndNormalizeFamily(String family) {
        String normalized = family.trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_FAMILIES.contains(normalized)) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "family chỉ chấp nhận: TOEIC, IELTS, TOEFL, VSTEP, INTERNAL");
        }
        return normalized;
    }

    private void validateValidityMonths(Integer months) {
        if (months != null && months < 0) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "validity_months phải >= 0 (0 = vô thời hạn)");
        }
    }

    private CertificateTypeResponse toResponse(CertificateType entity) {
        return CertificateTypeResponse.builder()
                .id(entity.getId())
                .code(entity.getCode())
                .name(entity.getName())
                .family(entity.getFamily())
                .scoreSchema(entity.getScoreSchema())
                .cefrMapping(entity.getCefrMapping())
                .validityMonths(entity.getValidityMonths())
                .issuerName(entity.getIssuerName())
                .isActive(entity.getIsActive())
                .createdAt(entity.getCreatedAt())
                .updatedAt(entity.getUpdatedAt())
                .build();
    }
}