package com.ecms_web_application.OC01.service.ai;

import com.ecms_web_application.OC01.entity.Lead;
import com.ecms_web_application.OC01.entity.LeadInteraction;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Objects;

/**
 * Bộ chấm điểm tiềm năng Lead (HOT / WARM / COLD) dựa trên tín hiệu hành vi & tương tác.
 */
public final class LeadScoringHelper {

    private LeadScoringHelper() {}

    public record ScoreResult(int score, String tier, String tierLabel, List<String> reasons) {}

    public static ScoreResult evaluate(Lead lead, boolean hasOpenInvoice, Long matchedStudentId) {
        int score = 20;
        List<String> reasons = new ArrayList<>();

        String source = lead.getSourceName() != null ? lead.getSourceName().toLowerCase(Locale.ROOT) : "";
        if (hasOpenInvoice || source.contains("mua ngay") || source.contains("checkout")) {
            score += 30;
            reasons.add("Từ luồng Mua ngay / có hóa đơn chờ thanh toán (+30)");
        }

        int regCount = lead.getRegistrationCount() != null ? lead.getRegistrationCount() : 1;
        if (regCount >= 3) {
            score += 25;
            reasons.add("Đăng ký quan tâm lại " + regCount + " lần (+25)");
        } else if (regCount == 2) {
            score += 20;
            reasons.add("Đăng ký quan tâm lại 2 lần (+20)");
        }

        if (matchedStudentId != null || lead.getStudentId() != null) {
            score += 15;
            reasons.add("Học viên cũ / đã có hồ sơ học viên (+15)");
        }

        String testStatus = lead.getPlacementTestStatus() != null
                ? lead.getPlacementTestStatus().trim().toUpperCase(Locale.ROOT)
                : "";
        if ("COMPLETED".equals(testStatus) || lead.getPlacementTestScore() != null) {
            score += 15;
            reasons.add("Đã hoàn thành đánh giá đầu vào (+15)");
        } else if ("SCHEDULED".equals(testStatus) || "PENDING".equals(testStatus)) {
            score += 10;
            reasons.add("Đã đặt lịch kiểm tra đầu vào (+10)");
        } else if ("REFUSED".equals(testStatus) || "NO_SHOW".equals(testStatus)) {
            score -= 10;
            reasons.add("Từ chối hoặc vắng kiểm tra đầu vào (-10)");
        }

        String latestResult = extractLatestResult(lead);
        if ("INTERESTED".equals(latestResult)) {
            score += 25;
            reasons.add("Tương tác gần nhất: Quan tâm (+25)");
        } else if ("CONSIDERING".equals(latestResult)) {
            score += 10;
            reasons.add("Tương tác gần nhất: Đang cân nhắc (+10)");
        } else if ("CANNOT_CONTACT".equals(latestResult)) {
            score -= 5;
            reasons.add("Chưa liên lạc được ở lần gọi gần nhất (-5)");
        } else if ("REJECTED".equals(latestResult) || (lead.getLostReason() != null && !lead.getLostReason().isBlank())) {
            score -= 30;
            reasons.add("Khách đã từ chối / có lý do từ chối (-30)");
        }

        if (lead.getNote() != null && lead.getNote().trim().length() > 15) {
            score += 5;
            reasons.add("Có ghi chú nhu cầu học tập cụ thể (+5)");
        }

        score = Math.max(0, Math.min(100, score));

        String tier;
        String tierLabel;
        if (score >= 65) {
            tier = "HOT";
            tierLabel = "Nóng";
        } else if (score >= 35) {
            tier = "WARM";
            tierLabel = "Ấm";
        } else {
            tier = "COLD";
            tierLabel = "Lạnh";
        }

        if (reasons.isEmpty()) {
            reasons.add("Lead mới tiếp nhận, chưa có nhiều tín hiệu tương tác");
        }
        return new ScoreResult(score, tier, tierLabel, reasons);
    }

    private static String extractLatestResult(Lead lead) {
        if (lead.getInteractions() == null || lead.getInteractions().isEmpty()) {
            return null;
        }
        return lead.getInteractions().stream()
                .filter(Objects::nonNull)
                .max(Comparator.comparing(LeadInteraction::getCreatedAt,
                        Comparator.nullsFirst(Comparator.naturalOrder())))
                .map(LeadInteraction::getResult)
                .filter(Objects::nonNull)
                .map(r -> r.trim().toUpperCase(Locale.ROOT))
                .orElse(null);
    }
}
