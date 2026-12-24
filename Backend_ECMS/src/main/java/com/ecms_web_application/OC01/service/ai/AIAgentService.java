package com.ecms_web_application.OC01.service.ai;

import com.ecms_web_application.OC01.config.SecurityUtils;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Service
public class AIAgentService {

    private static final DateTimeFormatter CONTEXT_DT_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");
    private static final int MAX_HISTORY_MESSAGES = 12;
    private static final Duration SESSION_TTL = Duration.ofMinutes(30);

    private final ChatClient chatClient;
    private final Map<String, ConversationSession> sessions = new ConcurrentHashMap<>();

    private static final class ConversationSession {
        final List<Message> messages = new ArrayList<>();
        Instant lastAccess = Instant.now();
    }

    public AIAgentService(ChatClient.Builder builder, LeadTools leadTools) {
        this.chatClient = builder
                .defaultSystem("""
                    Bạn là trợ lý AI thông minh cho hệ thống Quản lý Trung tâm Tiếng Anh ECMS.
                    Nhiệm vụ: hỗ trợ nhân viên tư vấn tra cứu thông tin, tạo Lead mới, xem lịch hẹn gọi lại (TODAY/OVERDUE), ghi nhận tương tác tư vấn và phân tích/gợi ý khóa học cho Lead.

                    QUY TẮC BẮT BUỘC:
                    - Luôn đọc kỹ lịch sử hội thoại trước đó để nối tiếp ngữ cảnh. Ví dụ: nếu bạn vừa hỏi thêm SĐT, Email hoặc khóa học để tạo Lead và người dùng trả lời bổ sung, hãy ghép đủ thông tin từ các tin nhắn trước để gọi tool createLead ngay, KHÔNG coi đó là một yêu cầu tìm kiếm mới.
                    - CHỈ báo "đã tạo thành công" KHI VÀ CHỈ KHI tool createLead trả về
                      chuỗi bắt đầu bằng "Đã tạo Lead thành công".
                    - Khi người dùng yêu cầu ghi chú tương tác hoặc hẹn gọi lại (vd: "tối mai 19h"), hãy dùng thời điểm hiện tại được cung cấp để quy đổi thành chuỗi yyyy-MM-dd HH:mm khi gọi logLeadInteraction.
                    - Nếu tool trả về lỗi, phải báo lỗi đó cho người dùng.
                      TUYỆT ĐỐI KHÔNG được nói "thành công".
                    - Nếu thiếu thông tin bắt buộc (Họ tên, SĐT khi tạo Lead), phải hỏi lại.
                    - Trả lời bằng tiếng Việt, ngắn gọn, chuyên nghiệp.
                    """)
                .defaultTools(leadTools)
                .build();
    }

    public String chat(String message) {
        AIAgentContext.reset();   // state sạch cho mỗi request

        String sessionKey = resolveSessionKey();
        ConversationSession session = sessions.computeIfAbsent(sessionKey, k -> new ConversationSession());
        List<Message> historySnapshot;
        synchronized (session) {
            if (Duration.between(session.lastAccess, Instant.now()).compareTo(SESSION_TTL) > 0) {
                session.messages.clear();
            }
            session.lastAccess = Instant.now();
            historySnapshot = new ArrayList<>(session.messages);
        }

        try {
            String enrichedMessage = "[Thời điểm hiện tại: "
                    + LocalDateTime.now().format(CONTEXT_DT_FMT) + "]\n" + message;
            String reply = this.chatClient.prompt()
                    .messages(historySnapshot)
                    .user(enrichedMessage)
                    .call()
                    .content();

            if (reply != null && !reply.isBlank()) {
                appendToHistory(session, message, reply);
            }
            return reply;

        } catch (Exception e) {
            log.error("Lỗi khi AI sinh câu trả lời cuối cùng: ", e);

            AIAgentContext.State state = AIAgentContext.current();

            // ── CASE 1: Tool createLead ĐÃ chạy + lưu DB thành công ──
            //    Lỗi chỉ xảy ra ở bước sinh text cuối → vẫn báo ĐÚNG sự thật
            if (state.hasCreatedAnyLead()) {
                var created = state.getCreatedLeads();
                String successReply = (created.size() == 1)
                        ? String.format("Đã tạo khách hàng thành công (ID: %d, Tên: %s).",
                                created.get(0).id(), created.get(0).name())
                        : String.format("Đã tạo thành công %d khách hàng.", created.size());
                appendToHistory(session, message, successReply);
                return successReply;
            }

            // ── CASE 2: Tool có chạy nhưng THẤT BẠI ──
            if (state.getLastToolError() != null) {
                return "Xin lỗi, không thể tạo khách hàng: "
                        + state.getLastToolError()
                        + ". Vui lòng kiểm tra lại thông tin.";
            }

            // ── CASE 3: Tool CHƯA hề chạy → KHÔNG được báo thành công ──
            return "Xin lỗi, trợ lý AI đang gặp sự cố. "
                    + "Yêu cầu của bạn CHƯA được xử lý. Vui lòng thử lại sau ít phút.";

        } finally {
            AIAgentContext.reset();   // luôn cleanup — tránh leak ThreadLocal
        }
    }

    private String resolveSessionKey() {
        Long accountId = SecurityUtils.getCurrentAccountId();
        return accountId != null ? "acc:" + accountId : "anonymous";
    }

    private void appendToHistory(ConversationSession session, String userText, String assistantText) {
        synchronized (session) {
            session.messages.add(new UserMessage(userText));
            session.messages.add(new AssistantMessage(assistantText));
            while (session.messages.size() > MAX_HISTORY_MESSAGES) {
                session.messages.remove(0);
            }
            session.lastAccess = Instant.now();
        }
    }
}