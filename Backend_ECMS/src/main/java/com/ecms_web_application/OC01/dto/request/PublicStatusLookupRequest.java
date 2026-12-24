package com.ecms_web_application.OC01.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class PublicStatusLookupRequest {

    @NotBlank(message = "Vui lòng nhập email hoặc số điện thoại")
    @Size(max = 255, message = "Thông tin tra cứu quá dài")
    private String identifier;
}
