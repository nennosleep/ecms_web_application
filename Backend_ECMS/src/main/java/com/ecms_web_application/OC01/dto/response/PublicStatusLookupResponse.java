package com.ecms_web_application.OC01.dto.response;

import java.time.LocalDateTime;
import java.util.List;

public record PublicStatusLookupResponse(
        List<LeadRecord> leads,
        List<StudentRecord> students) {

    public record LeadRecord(Long id, String fullName, String status, LocalDateTime createdAt) {}

    public record StudentRecord(Long id, String studentCode, String fullName, String status,
            boolean hasAccount, LocalDateTime createdAt) {}
}
