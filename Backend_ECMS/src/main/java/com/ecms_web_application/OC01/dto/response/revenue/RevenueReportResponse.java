package com.ecms_web_application.OC01.dto.response.revenue;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record RevenueReportResponse(
        String period,
        int year,
        int periodIndex,
        LocalDate fromDate,
        LocalDate toDate,
        BigDecimal grossRevenue,
        BigDecimal refunds,
        BigDecimal netRevenue,
        long paymentCount,
        long refundCount,
        List<PeriodRow> timeline,
        List<MethodRow> paymentMethods,
        List<CourseRow> topCourses,
        List<CategoryRow> categories
) {
    public record PeriodRow(String label, BigDecimal revenue, BigDecimal refunds,
                            BigDecimal netRevenue, long paymentCount, long refundCount) { }
    public record MethodRow(String method, BigDecimal revenue, long paymentCount) { }
    public record CourseRow(Long courseId, String courseTitle, String categoryName,
                            BigDecimal netRevenue, long paymentCount) { }
    public record CategoryRow(Long categoryId, String categoryName,
                              BigDecimal netRevenue, long paymentCount) { }
}
