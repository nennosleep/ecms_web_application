package com.ecms_web_application.OC01.service.impl.certificate;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;

public final class CertificateScoreRuleHelper {

    public enum Method {
        SUM, AVERAGE_ROUND_HALF, WEIGHTED_AVERAGE
    }

    public record ColumnRule(
            String key,
            String label,
            double min,
            double max,
            double step,
            Double weight,
            boolean optional
    ) {}

    public record ScoreRule(
            String code,
            String name,
            List<ColumnRule> columns,
            String totalKey,
            String totalLabel,
            double totalMin,
            double totalMax,
            Method method
    ) {}

    private static final Map<String, ScoreRule> RULES = new LinkedHashMap<>();

    static {
        RULES.put("TOEIC_LR", new ScoreRule(
                "TOEIC_LR", "TOEIC Listening & Reading",
                List.of(
                        new ColumnRule("listening", "Listening", 5, 495, 5, null, false),
                        new ColumnRule("reading", "Reading", 5, 495, 5, null, false)
                ),
                "total", "Tổng điểm (Total)", 10, 990, Method.SUM
        ));

        RULES.put("TOEIC_4S", new ScoreRule(
                "TOEIC_4S", "TOEIC 4 kỹ năng",
                List.of(
                        new ColumnRule("listening", "Listening", 5, 495, 5, null, false),
                        new ColumnRule("reading", "Reading", 5, 495, 5, null, false),
                        new ColumnRule("speaking", "Speaking", 0, 200, 10, null, false),
                        new ColumnRule("writing", "Writing", 0, 200, 10, null, false)
                ),
                "total", "Tổng điểm (Total)", 10, 1390, Method.SUM
        ));

        List<ColumnRule> ieltsCols = List.of(
                new ColumnRule("listening", "Listening", 1, 9, 0.5, null, false),
                new ColumnRule("reading", "Reading", 1, 9, 0.5, null, false),
                new ColumnRule("writing", "Writing", 1, 9, 0.5, null, false),
                new ColumnRule("speaking", "Speaking", 1, 9, 0.5, null, false)
        );
        RULES.put("IELTS_ACAD", new ScoreRule(
                "IELTS_ACAD", "IELTS Academic", ieltsCols,
                "overall", "Overall Band", 1, 9, Method.AVERAGE_ROUND_HALF
        ));
        RULES.put("IELTS_GEN", new ScoreRule(
                "IELTS_GEN", "IELTS General Training", ieltsCols,
                "overall", "Overall Band", 1, 9, Method.AVERAGE_ROUND_HALF
        ));

        RULES.put("TOEFL_IBT", new ScoreRule(
                "TOEFL_IBT", "TOEFL iBT",
                List.of(
                        new ColumnRule("reading", "Reading", 0, 30, 1, null, false),
                        new ColumnRule("listening", "Listening", 0, 30, 1, null, false),
                        new ColumnRule("speaking", "Speaking", 0, 30, 1, null, false),
                        new ColumnRule("writing", "Writing", 0, 30, 1, null, false)
                ),
                "total", "Tổng điểm (Total)", 0, 120, Method.SUM
        ));

        RULES.put("VSTEP_6B", new ScoreRule(
                "VSTEP_6B", "VSTEP (Bậc 3–5)",
                List.of(
                        new ColumnRule("listening", "Listening", 0, 10, 0.5, null, false),
                        new ColumnRule("reading", "Reading", 0, 10, 0.5, null, false),
                        new ColumnRule("writing", "Writing", 0, 10, 0.5, null, false),
                        new ColumnRule("speaking", "Speaking", 0, 10, 0.5, null, false)
                ),
                "overall", "Điểm tổng (Overall)", 0, 10, Method.AVERAGE_ROUND_HALF
        ));

        RULES.put("INT_COMPLETION", new ScoreRule(
                "INT_COMPLETION", "Chứng nhận nội bộ",
                List.of(
                        new ColumnRule("attendance", "Chuyên cần (Attendance)", 0, 10, 0.1, 0.2, false),
                        new ColumnRule("midterm", "Giữa kỳ (Midterm)", 0, 10, 0.1, 0.3, true),
                        new ColumnRule("final", "Cuối kỳ (Final)", 0, 10, 0.1, 0.5, false)
                ),
                "overall", "Điểm tổng kết (Overall)", 0, 10, Method.WEIGHTED_AVERAGE
        ));
    }

    private CertificateScoreRuleHelper() {}

    public static ScoreRule getRule(String certTypeCode) {
        if (certTypeCode == null || certTypeCode.isBlank()) return null;
        return RULES.get(certTypeCode.trim().toUpperCase(Locale.ROOT));
    }

    public static Double calculateTotal(ScoreRule rule, Map<String, Object> scores) {
        if (rule == null || scores == null) return null;

        if (rule.method() == Method.SUM) {
            double sum = 0;
            for (ColumnRule col : rule.columns()) {
                Object val = scores.get(col.key());
                if (val instanceof Number num) {
                    sum += num.doubleValue();
                } else if (!col.optional()) {
                    return null;
                }
            }
            return BigDecimal.valueOf(sum).setScale(2, RoundingMode.HALF_UP).doubleValue();
        }

        if (rule.method() == Method.AVERAGE_ROUND_HALF) {
            List<Double> vals = new ArrayList<>();
            for (ColumnRule col : rule.columns()) {
                Object val = scores.get(col.key());
                if (val instanceof Number num) {
                    vals.add(num.doubleValue());
                } else if (!col.optional()) {
                    return null;
                }
            }
            if (vals.isEmpty()) return null;
            double avg = vals.stream().mapToDouble(Double::doubleValue).average().orElse(0);
            return Math.round(avg * 2.0) / 2.0;
        }

        if (rule.method() == Method.WEIGHTED_AVERAGE) {
            double weightedSum = 0;
            double totalWeight = 0;
            for (ColumnRule col : rule.columns()) {
                Object val = scores.get(col.key());
                double w = col.weight() != null ? col.weight() : 0;
                if (val instanceof Number num && w > 0) {
                    weightedSum += num.doubleValue() * w;
                    totalWeight += w;
                } else if (!col.optional()) {
                    return null;
                }
            }
            if (totalWeight <= 0) return null;
            return BigDecimal.valueOf(weightedSum / totalWeight).setScale(1, RoundingMode.HALF_UP).doubleValue();
        }

        return null;
    }
}