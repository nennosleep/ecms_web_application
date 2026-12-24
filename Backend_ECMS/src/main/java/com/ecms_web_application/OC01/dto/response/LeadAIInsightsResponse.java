package com.ecms_web_application.OC01.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.util.List;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LeadAIInsightsResponse {

    private Long leadId;
    private Integer leadScore;
    private String leadScoreTier;       // HOT | WARM | COLD
    private String leadScoreTierLabel;  // Nóng | Ấm | Lạnh
    private List<String> scoreReasons;

    /** Tóm tắt nhanh tình trạng khách hàng trong 2-3 dòng. */
    private String summary;

    /** Gợi ý câu mở đầu & lập luận tư vấn trước khi gọi lại (Next-Best-Action). */
    private String nextBestAction;

    /** 1-2 khóa học PUBLISHED phù hợp nhất với nhu cầu / điểm đầu vào của khách. */
    private List<RecommendedCourse> recommendedCourses;

    /** true nếu sinh bởi Gemini AI, false nếu dùng fallback rule-based. */
    private boolean aiGenerated;

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RecommendedCourse {
        private Long courseId;
        private String courseCode;
        private String courseTitle;
        private BigDecimal price;
        private String reason;
    }
}
