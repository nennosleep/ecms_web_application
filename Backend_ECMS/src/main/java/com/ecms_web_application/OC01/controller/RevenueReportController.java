package com.ecms_web_application.OC01.controller;

import com.ecms_web_application.OC01.dto.response.RequestResponse;
import com.ecms_web_application.OC01.service.impl.revenue.RevenueReportService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/reports/revenue")
@RequiredArgsConstructor
public class RevenueReportController {
    private final RevenueReportService revenueReportService;

    @GetMapping
    public ResponseEntity<RequestResponse> getReport(
            @RequestParam(defaultValue = "MONTH") RevenueReportService.Period period,
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer periodIndex) {
        int selectedYear = year != null ? year : LocalDate.now().getYear();
        int index = periodIndex != null ? periodIndex : (period == RevenueReportService.Period.MONTH ? LocalDate.now().getMonthValue() : 1);
        return ResponseEntity.ok(new RequestResponse(revenueReportService.getReport(period, selectedYear, index),
                "Lấy báo cáo doanh thu thành công"));
    }

    @GetMapping("/excel")
    public ResponseEntity<byte[]> exportExcel(
            @RequestParam(defaultValue = "MONTH") RevenueReportService.Period period,
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer periodIndex) {
        int selectedYear = year != null ? year : LocalDate.now().getYear();
        int index = periodIndex != null ? periodIndex : (period == RevenueReportService.Period.MONTH ? LocalDate.now().getMonthValue() : 1);
        byte[] file = revenueReportService.exportExcel(period, selectedYear, index);
        String filename = "bao-cao-doanh-thu-" + period.name().toLowerCase() + "-" + selectedYear + "-" + index + ".xlsx";
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .body(file);
    }
}
