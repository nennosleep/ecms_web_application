package com.ecms_web_application.OC01.generic.mapper;

import com.ecms_web_application.OC01.dto.response.auth.LoginResponse;
import org.springframework.stereotype.Component;


import java.time.LocalDateTime;

/**
 * Mapper chuyển đổi giữa Entity ↔ DTO cho module Authentication.
 * Chỉ mapping dữ liệu, không chứa business logic.
 */
@Component
public class AuthenticationMapper {

    // ============================================================
    // LOGIN: Tokens → Response (chỉ token)
    // ============================================================
    public LoginResponse toLoginResponse(String accessToken,
                                         String refreshToken,
                                         int accessTokenTtlSeconds) {
        LoginResponse response = new LoginResponse();
        response.setAccessToken(accessToken);
        response.setRefreshToken(refreshToken);
        response.setExpiresAt(LocalDateTime.now().plusSeconds(accessTokenTtlSeconds));
        return response;
    }
}
