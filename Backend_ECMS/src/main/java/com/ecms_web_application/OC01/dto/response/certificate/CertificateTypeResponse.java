package com.ecms_web_application.OC01.dto.response.certificate;

import lombok.Builder;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Getter
@Setter
@Builder
public class CertificateTypeResponse {
    private Long id;
    private String code;
    private String name;
    private String family;
    private Map<String, Object> scoreSchema;
    private List<Map<String, Object>> cefrMapping;
    private Integer validityMonths;
    private String issuerName;
    private Boolean isActive;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}