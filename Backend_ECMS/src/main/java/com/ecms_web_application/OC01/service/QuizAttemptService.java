package com.ecms_web_application.OC01.service;

import com.ecms_web_application.OC01.dto.request.course.QuizSubmitRequest;
import com.ecms_web_application.OC01.dto.response.course.QuizAttemptResponse;

import java.util.List;

public interface QuizAttemptService {
    QuizAttemptResponse startAttempt(Long courseId, Long quizId);
    QuizAttemptResponse submitAttempt(Long courseId, Long quizId, QuizSubmitRequest req);
    List<QuizAttemptResponse> getMyAttempts(Long courseId, Long quizId);
    QuizAttemptResponse getAttemptDetail(Long courseId, Long quizId, Long attemptId);
    void autoSubmitTimedOutAttempt(Long attemptId);
}