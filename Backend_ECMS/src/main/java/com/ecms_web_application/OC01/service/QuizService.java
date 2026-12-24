package com.ecms_web_application.OC01.service;

import com.ecms_web_application.OC01.dto.request.course.QuizCreateRequest;
import com.ecms_web_application.OC01.dto.response.course.QuizDetailResponse;
import com.ecms_web_application.OC01.dto.response.course.QuizResponse;

import java.util.List;

public interface QuizService {

    /**
     * Tạo quiz (có thể kèm danh sách questionIds cố định qua request, lưu trong settings JSONB).
     */
    QuizResponse createQuiz(Long courseId, QuizCreateRequest request);

    /**
     * Cập nhật cấu hình quiz và danh sách questionIds (nếu truyền lên).
     */
    QuizResponse updateQuiz(Long courseId, Long quizId, QuizCreateRequest request);

    void deleteQuiz(Long courseId, Long quizId);

    QuizDetailResponse getQuizDetail(Long courseId, Long quizId);

    List<QuizResponse> listQuizzes(Long courseId);
}