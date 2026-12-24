package com.ecms_web_application.OC01.dto.request.certificate;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.util.List;
import java.util.Map;

@Getter
@Setter
public class CertificateTypeCreateRequest {

    @NotBlank(message = "Mã loại chứng chỉ không được để trống")
    @Size(max = 50, message = "Mã loại chứng chỉ tối đa 50 ký tự")
    private String code;

    @NotBlank(message = "Tên loại chứng chỉ không được để trống")
    @Size(max = 255, message = "Tên loại chứng chỉ tối đa 255 ký tự")
    private String name;

    @NotBlank(message = "Nhóm chứng chỉ (family) không được để trống")
    @Size(max = 50, message = "Nhóm chứng chỉ tối đa 50 ký tự")
    private String family;

    @NotNull(message = "Cấu trúc điểm (scoreSchema) không được để trống")
    private Map<String, Object> scoreSchema;

    private List<Map<String, Object>> cefrMapping;

    private Integer validityMonths;

    @Size(max = 255, message = "Tên đơn vị cấp tối đa 255 ký tự")
    private String issuerName;

    private Boolean isActive = true;
}