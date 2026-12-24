package com.ecms_web_application.OC01.controller.course;

import com.ecms_web_application.OC01.dto.request.course.QuizSubmitRequest;
import com.ecms_web_application.OC01.dto.response.RequestResponse;
import com.ecms_web_application.OC01.dto.response.course.QuizAttemptResponse;
import com.ecms_web_application.OC01.service.QuizAttemptService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/courses/{courseId}/quizzes")
@RequiredArgsConstructor
public class QuizAttemptController {

    private final QuizAttemptService quizAttemptService;

    /**
     * API: Bắt đầu làm bài kiểm tra
     * Method: POST /api/courses/{courseId}/quizzes/{id}/start
     * Chức năng: Khởi tạo một lượt làm bài mới (Attempt), trả về danh sách câu hỏi và bắt đầu tính giờ.
     */
    @PostMapping("/{id}/start")
    public ResponseEntity<RequestResponse> start(
            @PathVariable Long courseId,
            @PathVariable Long id) {
        QuizAttemptResponse data = quizAttemptService.startAttempt(courseId, id);
        return ResponseEntity.ok(new RequestResponse(data, "Bắt đầu làm quiz"));
    }

    /**
     * API: Nộp bài kiểm tra
     * Method: POST /api/courses/{courseId}/quizzes/{id}/submit
     * Chức năng: Học viên nộp đáp án. Hệ thống tự động chấm điểm và lưu lịch sử.
     */
    @PostMapping("/{id}/submit")
    public ResponseEntity<RequestResponse> submit(
            @PathVariable Long courseId,
            @PathVariable Long id,
            @Valid @RequestBody QuizSubmitRequest request) {
        QuizAttemptResponse data = quizAttemptService.submitAttempt(courseId, id, request);
        return ResponseEntity.ok(new RequestResponse(data, "Nộp bài thành công"));
    }

    /**
     * API: Lấy lịch sử làm bài của tôi
     * Method: GET /api/courses/{courseId}/quizzes/{id}/attempts
     * Chức năng: Xem lại danh sách các lần làm bài (điểm số, thời gian, trạng thái Pass/Fail).
     */
    @GetMapping("/{id}/attempts")
    public ResponseEntity<RequestResponse> attempts(
            @PathVariable Long courseId,
            @PathVariable Long id) {
        List<QuizAttemptResponse> data = quizAttemptService.getMyAttempts(courseId, id);
        return ResponseEntity.ok(new RequestResponse(data, "Lấy lịch sử làm bài thành công"));
    }

    /**
     * API: Xem chi tiết một lần làm bài
     * Method: GET /api/courses/{courseId}/quizzes/{id}/attempts/{attemptId}
     * Chức năng: Xem lại đáp án đã chọn, đáp án đúng và giải thích (nếu bài thi cho phép xem lại).
     */
    @GetMapping("/{id}/attempts/{attemptId}")
    public ResponseEntity<RequestResponse> attemptDetail(
            @PathVariable Long courseId,
            @PathVariable Long id,
            @PathVariable Long attemptId) {
        QuizAttemptResponse data = quizAttemptService.getAttemptDetail(courseId, id, attemptId);
        return ResponseEntity.ok(new RequestResponse(data, "Lấy chi tiết attempt thành công"));
    }
}