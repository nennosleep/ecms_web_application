package com.ecms_web_application.OC01.service.impl.revenue;

import com.ecms_web_application.OC01.config.SecurityUtils;
import com.ecms_web_application.OC01.dto.response.revenue.FinancialDashboardResponse;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import com.ecms_web_application.OC01.repository.InvoiceRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class FinancialDashboardService {
    private final InvoiceRepository invoiceRepository;

    public FinancialDashboardService(InvoiceRepository invoiceRepository) {
        this.invoiceRepository = invoiceRepository;
    }

    @Transactional(readOnly = true)
    public FinancialDashboardResponse getDashboard() {
        if (!SecurityUtils.hasRole("ADMIN") && !SecurityUtils.hasRole("ACCOUNTANT")) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, "Chỉ ADMIN hoặc ACCOUNTANT được xem tổng quan tài chính");
        }
        LocalDate today = LocalDate.now();
        LocalDate weekStart = today.with(DayOfWeek.MONDAY);
        LocalDate monthStart = today.withDayOfMonth(1);
        LocalDateTime now = LocalDateTime.now();
        Object[] revenue = aggregate(invoiceRepository.getFinanceDashboardRevenue(today.atStartOfDay(), weekStart.atStartOfDay(),
                monthStart.atStartOfDay(), today.plusDays(1).atStartOfDay()));
        Object[] debt = aggregate(invoiceRepository.getFinanceDashboardDebt(now));
        Object[] refunds = aggregate(invoiceRepository.getFinanceDashboardRefundTotal());

        LocalDate trendStart = today.minusDays(6);
        Map<LocalDate, BigDecimal> dailyAmounts = new HashMap<>();
        for (Object[] row : invoiceRepository.getFinanceDashboardDailyTrend(trendStart.atStartOfDay(), today.plusDays(1).atStartOfDay())) {
            LocalDate date = row[0] instanceof Timestamp ts ? ts.toLocalDateTime().toLocalDate()
                    : row[0] instanceof LocalDateTime dateTime ? dateTime.toLocalDate()
                    : LocalDate.parse(String.valueOf(row[0]).substring(0, 10));
            dailyAmounts.put(date, decimal(row[1]));
        }
        List<FinancialDashboardResponse.DailyRevenue> trend = new ArrayList<>();
        for (LocalDate date = trendStart; !date.isAfter(today); date = date.plusDays(1)) {
            trend.add(new FinancialDashboardResponse.DailyRevenue(date, dailyAmounts.getOrDefault(date, BigDecimal.ZERO)));
        }
        BigDecimal pending = decimal(debt[0]);
        BigDecimal overdue = decimal(debt[2]);
        return new FinancialDashboardResponse(today, decimal(revenue[0]), decimal(revenue[1]), decimal(revenue[2]),
                pending, number(debt[1]), overdue, number(debt[3]), pending.add(overdue),
                decimal(refunds[0]), number(refunds[1]), trend);
    }

    private BigDecimal decimal(Object value) {
        if (value == null) return BigDecimal.ZERO;
        if (value instanceof BigDecimal amount) return amount;
        return value instanceof Number number
                ? new BigDecimal(number.toString())
                : new BigDecimal(String.valueOf(value));
    }

    private Object[] aggregate(Object[] result) {
        return result != null && result.length == 1 && result[0] instanceof Object[] nested ? nested : result;
    }

    private long number(Object value) {
        return value instanceof Number n ? n.longValue() : Long.parseLong(String.valueOf(value));
    }
}
