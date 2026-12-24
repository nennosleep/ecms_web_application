package com.ecms_web_application.OC01.dto.request.certificate;

import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.util.List;
import java.util.Map;

@Getter
@Setter
public class CertificateTypeUpdateRequest {

    @Size(max = 50, message = "Mã loại chứng chỉ tối đa 50 ký tự")
    private String code;

    @Size(max = 255, message = "Tên loại chứng chỉ tối đa 255 ký tự")
    private String name;

    @Size(max = 50, message = "Nhóm chứng chỉ tối đa 50 ký tự")
    private String family;

    private Map<String, Object> scoreSchema;

    private List<Map<String, Object>> cefrMapping;

    private Integer validityMonths;

    @Size(max = 255, message = "Tên đơn vị cấp tối đa 255 ký tự")
    private String issuerName;

    private Boolean isActive;
}