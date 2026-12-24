package com.ecms_web_application.OC01.dto.response.revenue;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record FinancialDashboardResponse(
        LocalDate asOfDate,
        BigDecimal revenueToday,
        BigDecimal revenueThisWeek,
        BigDecimal revenueThisMonth,
        BigDecimal pendingDebt,
        long pendingInvoiceCount,
        BigDecimal overdueDebt,
        long overdueInvoiceCount,
        BigDecimal totalDebt,
        BigDecimal totalRefunded,
        long refundCount,
        List<DailyRevenue> lastSevenDays
) {
    public record DailyRevenue(LocalDate date, BigDecimal revenue) { }
}
