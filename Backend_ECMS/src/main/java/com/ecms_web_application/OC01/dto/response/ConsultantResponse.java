package com.ecms_web_application.OC01.dto.response;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ConsultantResponse {
    private Long id;
    private String name;
    private String email;
    private String workStatus;

    public ConsultantResponse(Long id, String name, String email) {
        this.id = id;
        this.name = name;
        this.email = email;
    }
}

