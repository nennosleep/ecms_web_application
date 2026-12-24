package com.ecms_web_application.OC01.service.ai;

import com.ecms_web_application.OC01.dto.response.LeadAIInsightsResponse;
import com.ecms_web_application.OC01.dto.response.LeadAIInsightsResponse.RecommendedCourse;
import com.ecms_web_application.OC01.entity.Lead;
import com.ecms_web_application.OC01.entity.LeadInteraction;
import com.ecms_web_application.OC01.entity.Student;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.enums.CourseStatus;
import com.ecms_web_application.OC01.entity.enums.InvoiceStatus;
import com.ecms_web_application.OC01.entity.enums.InvoiceType;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.repository.InvoiceRepository;
import com.ecms_web_application.OC01.repository.LeadRepository;
import com.ecms_web_application.OC01.repository.StudentRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

@Slf4j
@Service
public class LeadAIService {

    private static final DateTimeFormatter DT_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");
    private static final List<InvoiceStatus> ACTIVE_INVOICE_STATUSES =
            List.of(InvoiceStatus.PENDING, InvoiceStatus.OVERDUE);

    private final LeadRepository leadRepository;
    private final CourseRepository courseRepository;
    private final InvoiceRepository invoiceRepository;
    private final StudentRepository studentRepository;
    private final ObjectMapper objectMapper;
    private final ChatClient chatClient;

    public LeadAIService(
            LeadRepository leadRepository,
            CourseRepository courseRepository,
            InvoiceRepository invoiceRepository,
            StudentRepository studentRepository,
            ObjectMapper objectMapper,
            ChatClient.Builder chatClientBuilder) {
        this.leadRepository = leadRepository;
        this.courseRepository = courseRepository;
        this.invoiceRepository = invoiceRepository;
        this.studentRepository = studentRepository;
        this.objectMapper = objectMapper;
        this.chatClient = chatClientBuilder
                .defaultSystem("""
                        Bạn là trợ lý phân tích dữ liệu tư vấn tuyển sinh cho Trung tâm Tiếng Anh ECMS.
                        Hãy phân tích hồ sơ Lead và trả về DUY NHẤT một JSON object hợp lệ (không thêm markdown hay giải thích ngoài JSON) với cấu trúc:
                        {
                          "summary": "Tóm tắt tình trạng khách hàng trong 2-3 câu ngắn gọn bằng tiếng Việt.",
                          "nextBestAction": "Gợi ý câu mở đầu cuộc gọi & lập luận tư vấn cụ thể cho TVV trước khi gọi lại.",
                          "recommendations": [
                            { "courseId": 123, "reason": "Lý do ngắn gọn vì sao khóa này phù hợp" }
                          ]
                        }
                        Quy tắc:
                        - CHỈ chọn courseId có trong danh sách khóa học PUBLISHED được cung cấp (tối đa 2 khóa).
                        - Ngôn ngữ tiếng Việt tự nhiên, thực tế, bám sát ghi chú, điểm đầu vào và lịch sử tương tác.
                        """)
                .build();
    }

    @Transactional(readOnly = true)
    public LeadAIInsightsResponse generateInsights(Long leadId) {
        Lead lead = leadRepository.findById(leadId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Không tìm thấy Lead ID: " + leadId));

        boolean hasOpenInvoice = !invoiceRepository.findLeadIdsWithActiveInvoice(
                List.of(leadId), InvoiceType.TUITION_PAYMENT, ACTIVE_INVOICE_STATUSES).isEmpty();

        Long matchedStudentId = resolveMatchedStudentId(lead);
        var scoreResult = LeadScoringHelper.evaluate(lead, hasOpenInvoice, matchedStudentId);

        List<Course> publishedCourses = courseRepository.findByStatus(CourseStatus.PUBLISHED);
        Map<Long, Course> courseMap = publishedCourses.stream()
                .collect(Collectors.toMap(Course::getId, c -> c, (a, b) -> a));

        try {
            String prompt = buildAnalysisPrompt(lead, scoreResult, hasOpenInvoice, publishedCourses);
            String raw = chatClient.prompt().user(prompt).call().content();
            return parseAiResponse(lead, scoreResult, raw, courseMap, publishedCourses);
        } catch (Exception e) {
            log.warn("Không thể gọi AI phân tích Lead #{}, dùng fallback rule-based: {}", leadId, e.getMessage());
            return buildFallbackInsights(lead, scoreResult, hasOpenInvoice, courseMap, publishedCourses);
        }
    }

    private Long resolveMatchedStudentId(Lead lead) {
        if (lead.getStudentId() != null) {
            return lead.getStudentId();
        }
        Student candidate = null;
        if (lead.getPhone() != null && !lead.getPhone().isBlank()) {
            candidate = studentRepository.findByPhone(lead.getPhone().trim()).orElse(null);
        }
        if (candidate == null && lead.getEmail() != null && !lead.getEmail().isBlank()) {
            candidate = studentRepository.findByEmailIgnoreCase(lead.getEmail().trim()).orElse(null);
        }
        return candidate != null ? candidate.getId() : null;
    }

    private String buildAnalysisPrompt(
            Lead lead,
            LeadScoringHelper.ScoreResult score,
            boolean hasOpenInvoice,
            List<Course> publishedCourses) {

        StringBuilder sb = new StringBuilder();
        sb.append("THÔNG TIN LEAD:\n");
        sb.append("- Họ tên: ").append(lead.getFullName()).append("\n");
        sb.append("- Trạng thái: ").append(lead.getStatus()).append("\n");
        sb.append("- Nguồn: ").append(lead.getSourceName()).append(" | Kênh: ").append(lead.getChannelType()).append("\n");
        sb.append("- Số lần đăng ký: ").append(lead.getRegistrationCount() != null ? lead.getRegistrationCount() : 1).append("\n");
        sb.append("- Có hóa đơn chờ thanh toán: ").append(hasOpenInvoice ? "Có" : "Không").append("\n");
        sb.append("- Khóa học đang chọn (courseId): ").append(lead.getCourseId()).append("\n");
        sb.append("- Điểm tiềm năng: ").append(score.score()).append("/100 (").append(score.tierLabel()).append(")\n");
        if (lead.getNote() != null && !lead.getNote().isBlank()) {
            sb.append("- Ghi chú nhu cầu: ").append(lead.getNote()).append("\n");
        }
        if (lead.getPlacementTestStatus() != null) {
            sb.append("- Placement Test: ").append(lead.getPlacementTestStatus());
            if (lead.getPlacementTestScore() != null) {
                sb.append(" | Điểm: ").append(lead.getPlacementTestScore());
            }
            if (lead.getPlacementRecommendedLevel() != null) {
                sb.append(" | Trình độ đề xuất: ").append(lead.getPlacementRecommendedLevel());
            }
            sb.append("\n");
        }
        if (lead.getLostReason() != null && !lead.getLostReason().isBlank()) {
            sb.append("- Lý do từ chối trước đó: ").append(lead.getLostReason()).append("\n");
        }
        if (lead.getNextFollowUpAt() != null) {
            sb.append("- Lịch hẹn gọi lại: ").append(lead.getNextFollowUpAt().format(DT_FMT)).append("\n");
        }

        sb.append("\nLỊCH SỬ TƯƠNG TÁC GẦN NHẤT:\n");
        List<LeadInteraction> interactions = lead.getInteractions() != null ? lead.getInteractions() : List.of();
        if (interactions.isEmpty()) {
            sb.append("- Chưa có tương tác nào.\n");
        } else {
            interactions.stream()
                    .filter(Objects::nonNull)
                    .sorted(Comparator.comparing(LeadInteraction::getCreatedAt,
                            Comparator.nullsFirst(Comparator.reverseOrder())))
                    .limit(8)
                    .forEach(i -> sb.append("- [")
                            .append(i.getCreatedAt() != null ? i.getCreatedAt().format(DT_FMT) : "N/A")
                            .append("] ")
                            .append(i.getInteractionType())
                            .append(" -> Kết quả: ").append(i.getResult())
                            .append(i.getNotes() != null && !i.getNotes().isBlank() ? " | Ghi chú: " + i.getNotes() : "")
                            .append(i.getRejectReason() != null && !i.getRejectReason().isBlank() ? " | Lý do: " + i.getRejectReason() : "")
                            .append("\n"));
        }

        sb.append("\nDANH SÁCH KHÓA HỌC PUBLISHED:\n");
        publishedCourses.stream().limit(30).forEach(c -> sb.append("- ID: ").append(c.getId())
                .append(" | Mã: ").append(c.getCode())
                .append(" | Tên: ").append(c.getTitle())
                .append(" | Học phí: ").append(c.getPrice())
                .append(c.getShortDescription() != null && !c.getShortDescription().isBlank()
                        ? " | Mô tả: " + c.getShortDescription()
                        : "")
                .append("\n"));

        return sb.toString();
    }

    private LeadAIInsightsResponse parseAiResponse(
            Lead lead,
            LeadScoringHelper.ScoreResult score,
            String raw,
            Map<Long, Course> courseMap,
            List<Course> publishedCourses) throws Exception {

        String cleaned = raw == null ? "" : raw.trim();
        if (cleaned.startsWith("```")) {
            cleaned = cleaned.replaceFirst("^```[a-zA-Z]*\\s*", "").replaceFirst("\\s*```$", "").trim();
        }
        JsonNode root = objectMapper.readTree(cleaned);

        String summary = root.path("summary").asText("").trim();
        String nextBestAction = root.path("nextBestAction").asText("").trim();

        List<RecommendedCourse> recommended = new ArrayList<>();
        JsonNode recsNode = root.path("recommendations");
        if (recsNode.isArray()) {
            for (JsonNode item : recsNode) {
                long cId = item.path("courseId").asLong(-1);
                Course c = courseMap.get(cId);
                if (c != null) {
                    recommended.add(RecommendedCourse.builder()
                            .courseId(c.getId())
                            .courseCode(c.getCode())
                            .courseTitle(c.getTitle())
                            .price(c.getPrice())
                            .reason(item.path("reason").asText("Phù hợp với nhu cầu học tập của khách hàng"))
                            .build());
                }
                if (recommended.size() >= 2) break;
            }
        }

        if (recommended.isEmpty()) {
            recommended = fallbackCourses(lead, courseMap, publishedCourses);
        }

        return LeadAIInsightsResponse.builder()
                .leadId(lead.getId())
                .leadScore(score.score())
                .leadScoreTier(score.tier())
                .leadScoreTierLabel(score.tierLabel())
                .scoreReasons(score.reasons())
                .summary(summary.isBlank() ? buildFallbackSummary(lead, score, hasValidCourse(lead, courseMap)) : summary)
                .nextBestAction(nextBestAction.isBlank() ? buildFallbackAction(lead, score) : nextBestAction)
                .recommendedCourses(recommended)
                .aiGenerated(true)
                .build();
    }

    private LeadAIInsightsResponse buildFallbackInsights(
            Lead lead,
            LeadScoringHelper.ScoreResult score,
            boolean hasOpenInvoice,
            Map<Long, Course> courseMap,
            List<Course> publishedCourses) {

        return LeadAIInsightsResponse.builder()
                .leadId(lead.getId())
                .leadScore(score.score())
                .leadScoreTier(score.tier())
                .leadScoreTierLabel(score.tierLabel())
                .scoreReasons(score.reasons())
                .summary(buildFallbackSummary(lead, score, hasOpenInvoice))
                .nextBestAction(buildFallbackAction(lead, score))
                .recommendedCourses(fallbackCourses(lead, courseMap, publishedCourses))
                .aiGenerated(false)
                .build();
    }

    private boolean hasValidCourse(Lead lead, Map<Long, Course> courseMap) {
        return lead.getCourseId() != null && courseMap.containsKey(lead.getCourseId());
    }

    private String buildFallbackSummary(Lead lead, LeadScoringHelper.ScoreResult score, boolean hasOpenInvoice) {
        int count = lead.getInteractions() != null ? lead.getInteractions().size() : 0;
        StringBuilder sb = new StringBuilder();
        sb.append("Khách hàng ").append(lead.getFullName())
                .append(" ở mức tiềm năng ").append(score.tierLabel())
                .append(" (").append(score.score()).append("/100), trạng thái ").append(lead.getStatus())
                .append(", đã có ").append(count).append(" lần tương tác.");
        if (hasOpenInvoice) {
            sb.append(" Đang có hóa đơn chờ thanh toán.");
        }
        if (lead.getNote() != null && !lead.getNote().isBlank()) {
            sb.append(" Nhu cầu ghi nhận: \"").append(lead.getNote().trim()).append("\".");
        }
        return sb.toString();
    }

    private String buildFallbackAction(Lead lead, LeadScoringHelper.ScoreResult score) {
        if ("HOT".equals(score.tier())) {
            return "Chào anh/chị " + lead.getFullName()
                    + ", em gọi từ ECMS để hỗ trợ hoàn tất lộ trình và giữ suất ưu đãi cho khóa học anh/chị đang quan tâm. Mình trao đổi nhanh 2 phút nhé?";
        }
        if (lead.getPlacementTestScore() == null) {
            return "Chào anh/chị " + lead.getFullName()
                    + ", em từ ECMS liên hệ để tư vấn lộ trình phù hợp và mời anh/chị làm bài đánh giá trình độ đầu vào miễn phí 15 phút để xếp lớp chuẩn nhất.";
        }
        return "Chào anh/chị " + lead.getFullName()
                + ", dựa trên kết quả đầu vào và nhu cầu của mình, em xin đề xuất lộ trình học tối ưu kèm lịch học linh hoạt tại ECMS.";
    }

    private List<RecommendedCourse> fallbackCourses(
            Lead lead,
            Map<Long, Course> courseMap,
            List<Course> publishedCourses) {

        List<RecommendedCourse> result = new ArrayList<>();
        if (lead.getCourseId() != null && courseMap.containsKey(lead.getCourseId())) {
            Course current = courseMap.get(lead.getCourseId());
            result.add(RecommendedCourse.builder()
                    .courseId(current.getId())
                    .courseCode(current.getCode())
                    .courseTitle(current.getTitle())
                    .price(current.getPrice())
                    .reason("Khóa học khách hàng đã chọn khi đăng ký tư vấn")
                    .build());
        }

        String noteLower = lead.getNote() != null ? lead.getNote().toLowerCase(Locale.ROOT) : "";
        for (Course c : publishedCourses) {
            if (result.size() >= 2) break;
            if (result.stream().anyMatch(r -> r.getCourseId().equals(c.getId()))) continue;
            String titleLower = c.getTitle() != null ? c.getTitle().toLowerCase(Locale.ROOT) : "";
            boolean matchesKeyword = (noteLower.contains("ielts") && titleLower.contains("ielts"))
                    || (noteLower.contains("toeic") && titleLower.contains("toeic"))
                    || (noteLower.contains("giao tiếp") && titleLower.contains("giao tiếp"))
                    || (noteLower.contains("trẻ em") && titleLower.contains("trẻ em"));
            if (matchesKeyword) {
                result.add(RecommendedCourse.builder()
                        .courseId(c.getId())
                        .courseCode(c.getCode())
                        .courseTitle(c.getTitle())
                        .price(c.getPrice())
                        .reason("Khớp với từ khóa mục tiêu trong ghi chú nhu cầu của khách")
                        .build());
            }
        }

        for (Course c : publishedCourses) {
            if (result.size() >= 2) break;
            if (result.stream().anyMatch(r -> r.getCourseId().equals(c.getId()))) continue;
            result.add(RecommendedCourse.builder()
                    .courseId(c.getId())
                    .courseCode(c.getCode())
                    .courseTitle(c.getTitle())
                    .price(c.getPrice())
                    .reason("Khóa học đang mở tuyển sinh phù hợp để gợi ý bổ sung")
                    .build());
        }
        return result;
    }
}
