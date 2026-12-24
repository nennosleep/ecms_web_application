package com.ecms_web_application.OC01.service.ai;

import com.ecms_web_application.OC01.dto.request.LeadCreateRequest;
import com.ecms_web_application.OC01.dto.request.LeadInteractionCreateRequest;
import com.ecms_web_application.OC01.dto.response.LeadAIInsightsResponse;
import com.ecms_web_application.OC01.dto.response.LeadResponse;
import com.ecms_web_application.OC01.entity.course.Course;
import com.ecms_web_application.OC01.entity.enums.CourseStatus;
import com.ecms_web_application.OC01.repository.CourseRepository;
import com.ecms_web_application.OC01.service.LeadService;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.data.domain.PageRequest;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;

@Component
public class LeadTools {

    private static final DateTimeFormatter DT_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");
    private static final List<DateTimeFormatter> INPUT_DT_FORMATS = List.of(
            DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm"),
            DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm"),
            DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"),
            DateTimeFormatter.ISO_LOCAL_DATE_TIME
    );

    private final LeadService leadService;
    private final LeadAIService leadAIService;
    private final CourseRepository courseRepository;

    public LeadTools(LeadService leadService, LeadAIService leadAIService, CourseRepository courseRepository) {
        this.leadService = leadService;
        this.leadAIService = leadAIService;
        this.courseRepository = courseRepository;
    }

    @Tool(description = "Tạo một khách hàng tiềm năng (Lead) mới trong hệ thống.")
    public String createLead(
            @ToolParam(description = "Họ và tên đầy đủ của khách hàng") String fullName,
            @ToolParam(description = "Số điện thoại liên hệ (10-15 số)") String phone,
            @Nullable @ToolParam(description = "Địa chỉ email của khách hàng (có thể để trống)") String email,
            @Nullable @ToolParam(description = "ID số dương của khóa học nếu biết chính xác (để null nếu chỉ biết tên khóa học)") Long courseId,
            @Nullable @ToolParam(description = "Tên khóa học khách hàng quan tâm (vd: tiếng anh giao tiếp, IELTS, TOEIC...)") String courseName) {

        try {
            Long resolvedCourseId = resolveCourseId(courseId, courseName);
            LeadCreateRequest request = new LeadCreateRequest();
            request.setFullName(fullName);
            request.setPhone(phone);
            request.setEmail(email != null && !email.isBlank() ? email : ("lead_" + phone.replaceAll("[^0-9]", "") + "@ecms.local"));
            request.setCourseId(resolvedCourseId);
            request.setSourceName("AI Agent");
            request.setChannelType("CHATBOT");

            LeadResponse response = leadService.create(request);

            AIAgentContext.current().recordCreatedLead(
                    response.getId(), response.getFullName());

            return "Đã tạo Lead thành công. ID: " + response.getId()
                    + ", Tên: " + response.getFullName();

        } catch (Exception e) {
            AIAgentContext.current().recordToolError(e.getMessage());
            throw e;
        }
    }

    @Tool(description = "Tìm kiếm khách hàng tiềm năng dựa trên số điện thoại hoặc tên.")
    public String searchLeads(
            @ToolParam(description = "Từ khóa tìm kiếm (số điện thoại hoặc tên khách hàng)") String keyword) {

        var page = leadService.search(
                keyword, null, null, null, null, null, null, null,
                PageRequest.of(0, 5));

        if (page.isEmpty()) {
            return "Không tìm thấy khách hàng nào khớp với từ khóa: " + keyword;
        }

        StringBuilder sb = new StringBuilder("Tìm thấy " + page.getTotalElements() + " kết quả:\n");
        page.getContent().forEach(lead ->
                sb.append("- ID: ").append(lead.getId())
                        .append(" | Tên: ").append(lead.getFullName())
                        .append(" | SĐT: ").append(lead.getPhone())
                        .append(" | Trạng thái: ").append(lead.getStatus())
                        .append(" | Tiềm năng: ").append(lead.getLeadScoreTier() != null ? lead.getLeadScoreTier() : "N/A")
                        .append(" (").append(lead.getLeadScore() != null ? lead.getLeadScore() : 0).append("đ)")
                        .append("\n")
        );
        return sb.toString();
    }

    @Tool(description = "Tra cứu danh sách Lead cần gọi lại hôm nay (TODAY), đã quá hạn gọi lại (OVERDUE), hoặc tất cả Lead có lịch hẹn (HAS_SCHEDULE).")
    public String getFollowUpLeads(
            @Nullable @ToolParam(description = "Bộ lọc lịch hẹn: TODAY, OVERDUE, hoặc HAS_SCHEDULE. Mặc định TODAY.") String followUpFilter) {

        String filter = (followUpFilter == null || followUpFilter.isBlank())
                ? "TODAY"
                : followUpFilter.trim().toUpperCase(Locale.ROOT);

        var page = leadService.search(
                null, null, null, null, null, null, null, filter,
                PageRequest.of(0, 10));

        if (page.isEmpty()) {
            return "Hiện không có Lead nào thuộc nhóm lịch hẹn: " + filter;
        }

        StringBuilder sb = new StringBuilder("Có " + page.getTotalElements() + " Lead (" + filter + "):\n");
        page.getContent().forEach(lead ->
                sb.append("- ID: ").append(lead.getId())
                        .append(" | Tên: ").append(lead.getFullName())
                        .append(" | SĐT: ").append(lead.getPhone())
                        .append(" | Lịch hẹn: ").append(lead.getNextFollowUpAt() != null ? lead.getNextFollowUpAt().format(DT_FMT) : "N/A")
                        .append(" | Tiềm năng: ").append(lead.getLeadScoreTier() != null ? lead.getLeadScoreTier() : "N/A")
                        .append("\n")
        );
        return sb.toString();
    }

    @Tool(description = "Ghi nhận nhật ký tương tác tư vấn cho một Lead (ví dụ: vừa gọi khách bận, hẹn giờ gọi lại).")
    public String logLeadInteraction(
            @ToolParam(description = "ID của Lead hoặc tên/SĐT khách hàng") String leadIdOrKeyword,
            @Nullable @ToolParam(description = "Loại tương tác: CALL, MEETING, EMAIL, CHAT, OTHER. Mặc định CALL.") String interactionType,
            @Nullable @ToolParam(description = "Kết quả: INTERESTED, CONSIDERING, REJECTED, CANNOT_CONTACT. Mặc định CONSIDERING.") String result,
            @ToolParam(description = "Nội dung ghi chú tương tác") String notes,
            @Nullable @ToolParam(description = "Thời gian hẹn gọi lại định dạng yyyy-MM-dd HH:mm (nếu có)") String nextFollowUpAt) {

        try {
            Long leadId = resolveLeadId(leadIdOrKeyword);
            if (leadId == null) {
                return "Không tìm thấy Lead khớp với: " + leadIdOrKeyword;
            }

            LeadInteractionCreateRequest req = new LeadInteractionCreateRequest();
            req.setInteractionType((interactionType != null && !interactionType.isBlank())
                    ? interactionType.trim().toUpperCase(Locale.ROOT)
                    : "CALL");
            req.setResult((result != null && !result.isBlank())
                    ? result.trim().toUpperCase(Locale.ROOT)
                    : "CONSIDERING");
            req.setNotes(notes);
            if (nextFollowUpAt != null && !nextFollowUpAt.isBlank()) {
                req.setNextFollowUpAt(parseDateTime(nextFollowUpAt.trim()));
            }

            var saved = leadService.logInteraction(leadId, req);
            return "Đã ghi nhận tương tác cho Lead #" + leadId
                    + " | Kết quả: " + saved.getResult()
                    + (saved.getNextFollowUpAt() != null
                        ? " | Hẹn gọi lại: " + saved.getNextFollowUpAt().format(DT_FMT)
                        : "");
        } catch (Exception e) {
            AIAgentContext.current().recordToolError(e.getMessage());
            return "Lỗi khi ghi nhận tương tác: " + e.getMessage();
        }
    }

    @Tool(description = "Phân tích AI cho một Lead: chấm điểm Nóng/Ấm/Lạnh, tóm tắt lịch sử, gợi ý câu mở đầu gọi lại và đề xuất 1-2 khóa học phù hợp.")
    public String getLeadAIInsights(
            @ToolParam(description = "ID của Lead hoặc tên/SĐT khách hàng") String leadIdOrKeyword) {

        Long leadId = resolveLeadId(leadIdOrKeyword);
        if (leadId == null) {
            return "Không tìm thấy Lead khớp với: " + leadIdOrKeyword;
        }

        LeadAIInsightsResponse insights = leadAIService.generateInsights(leadId);
        StringBuilder sb = new StringBuilder();
        sb.append("Phân tích Lead #").append(leadId).append(":\n");
        sb.append("- Điểm tiềm năng: ").append(insights.getLeadScore())
                .append("/100 (").append(insights.getLeadScoreTierLabel()).append(")\n");
        sb.append("- Tóm tắt: ").append(insights.getSummary()).append("\n");
        sb.append("- Gợi ý gọi lại (Next-Best-Action): ").append(insights.getNextBestAction()).append("\n");
        if (insights.getRecommendedCourses() != null && !insights.getRecommendedCourses().isEmpty()) {
            sb.append("- Khóa học đề xuất:\n");
            insights.getRecommendedCourses().forEach(c ->
                    sb.append("  + ").append(c.getCourseTitle())
                            .append(" (ID ").append(c.getCourseId()).append("): ")
                            .append(c.getReason()).append("\n"));
        }
        return sb.toString();
    }

    private Long resolveLeadId(String leadIdOrKeyword) {
        if (leadIdOrKeyword == null || leadIdOrKeyword.isBlank()) {
            return null;
        }
        String trimmed = leadIdOrKeyword.trim();
        if (trimmed.matches("\\d+")) {
            return Long.parseLong(trimmed);
        }
        var page = leadService.search(trimmed, null, null, null, null, null, null, null, PageRequest.of(0, 1));
        return page.isEmpty() ? null : page.getContent().get(0).getId();
    }

    private Long resolveCourseId(Long courseId, String courseName) {
        if (courseId != null && courseId > 0 && courseRepository.existsById(courseId)) {
            return courseId;
        }
        if (courseName != null && !courseName.isBlank()) {
            String kw = courseName.trim().toLowerCase(Locale.ROOT);
            List<Course> published = courseRepository.findByStatus(CourseStatus.PUBLISHED);
            for (Course c : published) {
                if ((c.getTitle() != null && c.getTitle().toLowerCase(Locale.ROOT).contains(kw))
                        || (c.getCode() != null && c.getCode().toLowerCase(Locale.ROOT).contains(kw))) {
                    return c.getId();
                }
            }
            for (Course c : courseRepository.findAll()) {
                if (c.getDeletedAt() == null
                        && ((c.getTitle() != null && c.getTitle().toLowerCase(Locale.ROOT).contains(kw))
                        || (c.getCode() != null && c.getCode().toLowerCase(Locale.ROOT).contains(kw)))) {
                    return c.getId();
                }
            }
        }
        return resolveDefaultCourseId();
    }

    private Long resolveDefaultCourseId() {
        List<Course> published = courseRepository.findByStatus(CourseStatus.PUBLISHED);
        if (!published.isEmpty()) {
            return published.get(0).getId();
        }
        var any = courseRepository.findAll(PageRequest.of(0, 1));
        if (!any.isEmpty()) {
            return any.getContent().get(0).getId();
        }
        throw new IllegalStateException("Chưa có khóa học nào trong hệ thống để gắn cho Lead.");
    }

    private LocalDateTime parseDateTime(String input) {
        for (DateTimeFormatter fmt : INPUT_DT_FORMATS) {
            try {
                return LocalDateTime.parse(input, fmt);
            } catch (Exception ignored) {
                // try next format
            }
        }
        throw new IllegalArgumentException("Định dạng thời gian không hợp lệ (cần yyyy-MM-dd HH:mm): " + input);
    }
}
