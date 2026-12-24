package com.ecms_web_application.OC01.service;

import com.ecms_web_application.OC01.dto.request.certificate.CertificateTypeCreateRequest;
import com.ecms_web_application.OC01.dto.request.certificate.CertificateTypeUpdateRequest;
import com.ecms_web_application.OC01.dto.response.certificate.CertificateTypeResponse;

import java.util.List;

public interface CertificateTypeService {
    List<CertificateTypeResponse> getAll(Boolean activeOnly, String family);
    CertificateTypeResponse getById(Long id);
    CertificateTypeResponse getByCode(String code);
    CertificateTypeResponse create(CertificateTypeCreateRequest request);
    CertificateTypeResponse update(Long id, CertificateTypeUpdateRequest request);
    CertificateTypeResponse toggleActive(Long id);
}