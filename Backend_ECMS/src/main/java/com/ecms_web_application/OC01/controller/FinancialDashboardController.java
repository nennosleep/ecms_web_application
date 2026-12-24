package com.ecms_web_application.OC01.controller;

import com.ecms_web_application.OC01.dto.response.RequestResponse;
import com.ecms_web_application.OC01.service.impl.revenue.FinancialDashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/reports/finance-dashboard")
@RequiredArgsConstructor
public class FinancialDashboardController {
    private final FinancialDashboardService financialDashboardService;

    @GetMapping
    public ResponseEntity<RequestResponse> getDashboard() {
        return ResponseEntity.ok(new RequestResponse(financialDashboardService.getDashboard(),
                "Lấy tổng quan tài chính thành công"));
    }
}
