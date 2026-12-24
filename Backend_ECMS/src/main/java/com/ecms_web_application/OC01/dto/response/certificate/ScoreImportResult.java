package com.ecms_web_application.OC01.dto.response.certificate;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ScoreImportResult {
    private int totalRows;
    private int successCount;
    private int failedCount;
    private List<RowError> errors;

    @Data
    @AllArgsConstructor
    @NoArgsConstructor
    public static class RowError {
        private int row;
        private Long enrollmentId;
        private String studentName;
        private String message;
    }
}