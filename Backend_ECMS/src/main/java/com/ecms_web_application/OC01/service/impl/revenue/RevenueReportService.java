package com.ecms_web_application.OC01.service.impl.revenue;

import com.ecms_web_application.OC01.config.SecurityUtils;
import com.ecms_web_application.OC01.dto.response.revenue.RevenueReportResponse;
import com.ecms_web_application.OC01.repository.InvoiceRepository;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Service
public class RevenueReportService {
    public enum Period { MONTH, QUARTER, YEAR }
    private final InvoiceRepository invoiceRepository;

    public RevenueReportService(InvoiceRepository invoiceRepository) {
        this.invoiceRepository = invoiceRepository;
    }

    @Transactional(readOnly = true)
    public RevenueReportResponse getReport(Period period, int year, int periodIndex) {
        requireFinanceRole();
        if (year < 2000 || year > 2100 || period == null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Chu kỳ báo cáo không hợp lệ");
        }
        int maxIndex = switch (period) { case MONTH -> 12; case QUARTER -> 4; case YEAR -> 1; };
        if (periodIndex < 1 || periodIndex > maxIndex) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Tháng hoặc quý báo cáo không hợp lệ");
        }
        LocalDate fromDate = switch (period) {
            case MONTH -> LocalDate.of(year, periodIndex, 1);
            case QUARTER -> LocalDate.of(year, (periodIndex - 1) * 3 + 1, 1);
            case YEAR -> LocalDate.of(year, 1, 1);
        };
        LocalDate toDate = switch (period) {
            case MONTH -> fromDate.plusMonths(1);
            case QUARTER -> fromDate.plusMonths(3);
            case YEAR -> fromDate.plusYears(1);
        };
        LocalDateTime fromAt = fromDate.atStartOfDay();
        LocalDateTime toAt = toDate.atStartOfDay();
        String bucket = period == Period.MONTH ? "day" : "month";

        List<RevenueReportResponse.PeriodRow> timeline = new ArrayList<>();
        BigDecimal gross = BigDecimal.ZERO;
        BigDecimal refunds = BigDecimal.ZERO;
        long paymentCount = 0;
        long refundCount = 0;
        for (Object[] row : invoiceRepository.aggregatePaidRevenueByPeriod(bucket, fromAt, toAt)) {
            BigDecimal paid = decimal(row[1]);
            BigDecimal returned = decimal(row[2]);
            long paidCount = number(row[3]);
            long returnedCount = number(row[4]);
            gross = gross.add(paid);
            refunds = refunds.add(returned);
            paymentCount += paidCount;
            refundCount += returnedCount;
            timeline.add(new RevenueReportResponse.PeriodRow(bucketLabel(row[0]), paid, returned,
                    paid.subtract(returned), paidCount, returnedCount));
        }
        List<RevenueReportResponse.MethodRow> methods = invoiceRepository.aggregatePaidRevenueByMethod(fromAt, toAt)
                .stream().map(row -> new RevenueReportResponse.MethodRow(String.valueOf(row[0]), decimal(row[2]), number(row[1])))
                .toList();
        List<RevenueReportResponse.CourseRow> courses = invoiceRepository.aggregatePaidRevenueByCourse(fromAt, toAt)
                .stream().map(row -> new RevenueReportResponse.CourseRow(number(row[0]), String.valueOf(row[1]),
                        String.valueOf(row[2]), decimal(row[3]), number(row[4])))
                .toList();
        List<RevenueReportResponse.CategoryRow> categories = invoiceRepository.aggregatePaidRevenueByCategory(fromAt, toAt)
                .stream().map(row -> new RevenueReportResponse.CategoryRow(number(row[0]), String.valueOf(row[1]),
                        decimal(row[2]), number(row[3])))
                .toList();
        return new RevenueReportResponse(period.name(), year, periodIndex, fromDate, toDate.minusDays(1),
                gross, refunds, gross.subtract(refunds), paymentCount, refundCount,
                timeline, methods, courses, categories);
    }

    @Transactional(readOnly = true)
    public byte[] exportExcel(Period period, int year, int periodIndex) {
        RevenueReportResponse report = getReport(period, year, periodIndex);
        try (Workbook workbook = new XSSFWorkbook(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            CellStyle header = workbook.createCellStyle();
            Font font = workbook.createFont(); font.setBold(true); header.setFont(font);
            Sheet overview = workbook.createSheet("Tổng quan");
            String[][] summary = {
                    {"Báo cáo doanh thu", report.period() + " " + report.periodIndex() + "/" + report.year()},
                    {"Từ ngày", report.fromDate().toString()}, {"Đến ngày", report.toDate().toString()},
                    {"Tổng thu", report.grossRevenue().toPlainString()}, {"Hoàn tiền", report.refunds().toPlainString()},
                    {"Doanh thu thuần", report.netRevenue().toPlainString()},
                    {"Số hóa đơn đã thu", String.valueOf(report.paymentCount())},
                    {"Số giao dịch hoàn", String.valueOf(report.refundCount())}
            };
            for (int i = 0; i < summary.length; i++) {
                Row row = overview.createRow(i);
                row.createCell(0).setCellValue(summary[i][0]);
                row.createCell(1).setCellValue(summary[i][1]);
                if (i == 0) { row.getCell(0).setCellStyle(header); row.getCell(1).setCellStyle(header); }
            }
            addSheet(workbook, "Theo chu kỳ", new String[]{"Kỳ", "Doanh thu", "Hoàn tiền", "Doanh thu thuần", "Số hóa đơn", "Số lần hoàn"},
                    report.timeline().stream().map(r -> new Object[]{r.label(), r.revenue(), r.refunds(), r.netRevenue(), r.paymentCount(), r.refundCount()}).toList(), header);
            addSheet(workbook, "Phương thức", new String[]{"Phương thức", "Doanh thu", "Số hóa đơn"},
                    report.paymentMethods().stream().map(r -> new Object[]{r.method(), r.revenue(), r.paymentCount()}).toList(), header);
            addSheet(workbook, "Khóa học", new String[]{"Khóa học", "Danh mục", "Doanh thu thuần", "Số hóa đơn"},
                    report.topCourses().stream().map(r -> new Object[]{r.courseTitle(), r.categoryName(), r.netRevenue(), r.paymentCount()}).toList(), header);
            addSheet(workbook, "Danh mục", new String[]{"Danh mục", "Doanh thu thuần", "Số hóa đơn"},
                    report.categories().stream().map(r -> new Object[]{r.categoryName(), r.netRevenue(), r.paymentCount()}).toList(), header);
            for (int i = 0; i < workbook.getNumberOfSheets(); i++) {
                Sheet sheet = workbook.getSheetAt(i);
                for (int col = 0; col < 8; col++) sheet.autoSizeColumn(col);
            }
            workbook.write(output);
            return output.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Không thể tạo file Excel báo cáo doanh thu", e);
        }
    }

    private void addSheet(Workbook workbook, String name, String[] columns, List<Object[]> rows, CellStyle header) {
        Sheet sheet = workbook.createSheet(name);
        Row headerRow = sheet.createRow(0);
        for (int i = 0; i < columns.length; i++) { Cell cell = headerRow.createCell(i); cell.setCellValue(columns[i]); cell.setCellStyle(header); }
        for (int i = 0; i < rows.size(); i++) {
            Row row = sheet.createRow(i + 1);
            for (int j = 0; j < rows.get(i).length; j++) {
                Object value = rows.get(i)[j]; Cell cell = row.createCell(j);
                if (value instanceof BigDecimal decimal) cell.setCellValue(decimal.doubleValue());
                else if (value instanceof Number number) cell.setCellValue(number.doubleValue());
                else cell.setCellValue(value == null ? "" : value.toString());
            }
        }
    }

    private void requireFinanceRole() {
        if (!SecurityUtils.hasRole("ADMIN") && !SecurityUtils.hasRole("ACCOUNTANT")) {
            throw new ErrorHandler(HttpStatus.FORBIDDEN, "Chỉ ADMIN hoặc ACCOUNTANT được xem báo cáo doanh thu");
        }
    }

    private BigDecimal decimal(Object value) { return value instanceof BigDecimal d ? d : new BigDecimal(String.valueOf(value)); }
    private long number(Object value) { return value instanceof Number n ? n.longValue() : Long.parseLong(String.valueOf(value)); }
    private String bucketLabel(Object value) {
        if (value instanceof Timestamp timestamp) return timestamp.toLocalDateTime().toLocalDate().toString();
        if (value instanceof LocalDateTime dateTime) return dateTime.toLocalDate().toString();
        if (value instanceof LocalDate date) return date.toString();
        return String.valueOf(value);
    }
}
