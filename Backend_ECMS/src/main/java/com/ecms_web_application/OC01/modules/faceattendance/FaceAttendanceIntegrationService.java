package com.ecms_web_application.OC01.modules.faceattendance;

import com.ecms_web_application.OC01.config.SecurityUtils;
import com.ecms_web_application.OC01.dto.request.enrollment.SaveSessionAttendanceRequest;
import com.ecms_web_application.OC01.dto.response.enrollment.SessionAttendanceResponse;
import com.ecms_web_application.OC01.entity.AttendanceRecord;
import com.ecms_web_application.OC01.entity.Enrollment;
import com.ecms_web_application.OC01.entity.Student;
import com.ecms_web_application.OC01.entity.course.Session;
import com.ecms_web_application.OC01.entity.enums.AttendanceStatus;
import com.ecms_web_application.OC01.entity.enums.EnrollmentStatus;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import com.ecms_web_application.OC01.repository.AttendanceRecordRepository;
import com.ecms_web_application.OC01.repository.EnrollmentRepository;
import com.ecms_web_application.OC01.repository.SessionRepository;
import com.ecms_web_application.OC01.repository.StudentRepository;
import com.ecms_web_application.OC01.service.EnrollmentService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.MultipartBodyBuilder;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.Duration;
import java.util.*;

@Slf4j
@Service
public class FaceAttendanceIntegrationService {

    private final RestClient aiRestClient;
    private final ObjectMapper objectMapper;
    private final String internalKey;

    private final StudentRepository studentRepository;
    private final SessionRepository sessionRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final AttendanceRecordRepository attendanceRecordRepository;
    private final EnrollmentService enrollmentService;

    public FaceAttendanceIntegrationService(
            @Value("${spring.ai.face-service.base-url:http://localhost:8001}") String baseUrl,
            @Value("${spring.ai.face-service.internal-key:ecms-secret-key}") String internalKey,
            @Value("${spring.ai.face-service.connect-timeout-ms:2000}") int connectTimeoutMs,
            @Value("${spring.ai.face-service.read-timeout-ms:5000}") int readTimeoutMs,
            ObjectMapper objectMapper,
            StudentRepository studentRepository,
            SessionRepository sessionRepository,
            EnrollmentRepository enrollmentRepository,
            AttendanceRecordRepository attendanceRecordRepository,
            EnrollmentService enrollmentService
    ) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofMillis(connectTimeoutMs));
        factory.setReadTimeout(Duration.ofMillis(readTimeoutMs));

        this.aiRestClient = RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(factory)
                .build();
        this.internalKey = internalKey;
        this.objectMapper = objectMapper;
        this.studentRepository = studentRepository;
        this.sessionRepository = sessionRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.attendanceRecordRepository = attendanceRecordRepository;
        this.enrollmentService = enrollmentService;
    }

    public AiEnrollResponse enrollStudentFace(Long studentId, MultipartFile image) {
        validateImage(image, "Ảnh đăng ký khuôn mặt không được để trống");

        Long actorAccountId = SecurityUtils.requireCurrentAccountId();
        Student student = studentRepository.findById(studentId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Học viên không tồn tại"));

        if (student.getStudentCode() == null || student.getStudentCode().isBlank()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Học viên chưa có mã định danh (studentCode)");
        }

        String fullName = student.getFullName();

        try {
            MultipartBodyBuilder builder = new MultipartBodyBuilder();
            builder.part("external_student_id", String.valueOf(student.getId()));
            builder.part("student_code", student.getStudentCode());
            if (fullName != null && !fullName.isBlank()) {
                builder.part("full_name", fullName);
            }
            builder.part("enrolled_by_account_id", String.valueOf(actorAccountId));
            builder.part("subject_type", "STUDENT");

            byte[] bytes = image.getBytes();
            String filename = image.getOriginalFilename() != null ? image.getOriginalFilename() : "student-face.jpg";
            MediaType mediaType = image.getContentType() != null ? MediaType.parseMediaType(image.getContentType()) : MediaType.IMAGE_JPEG;

            builder.part("image", new ByteArrayResource(bytes) {
                @Override
                public String getFilename() { return filename; }
            }).contentType(mediaType);

            return aiRestClient.post()
                    .uri("/api/v1/faces/enroll")
                    .header("X-Internal-Key", internalKey)
                    .body(builder.build())
                    .retrieve()
                    .body(AiEnrollResponse.class);
        } catch (RestClientResponseException e) {
            throw mapAiHttpException(e, "Đăng ký khuôn mặt thất bại");
        } catch (Exception e) {
            log.warn("Lỗi kết nối Face AI service khi enroll studentId={}: {}", studentId, e.getMessage());
            throw new ErrorHandler(HttpStatus.SERVICE_UNAVAILABLE, "Dịch vụ nhận diện khuôn mặt hiện không khả dụng");
        }
    }

    public FaceAttendanceResultDTO recognizeAndMarkAttendance(Long courseId, Long sessionId, MultipartFile image) {
        validateImage(image, "Ảnh điểm danh không được để trống");

        Long actorAccountId = SecurityUtils.requireCurrentAccountId();
        Session session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ErrorHandler(HttpStatus.NOT_FOUND, "Buổi học không tồn tại"));
        if (session.getCourse() == null || !session.getCourse().getId().equals(courseId)) {
            throw new ErrorHandler(HttpStatus.NOT_FOUND, "Buổi học không thuộc khóa học này");
        }

        List<Enrollment> activeEnrollments = enrollmentRepository.findByCourseIdAndStatus(courseId, EnrollmentStatus.ACTIVE);
        Map<Long, Long> studentIdToEnrollmentId = new LinkedHashMap<>();
        for (Enrollment e : activeEnrollments) {
            if (e.getStudentId() != null) {
                studentIdToEnrollmentId.putIfAbsent(e.getStudentId(), e.getId());
            }
        }
        List<Long> candidateStudentIds = new ArrayList<>(studentIdToEnrollmentId.keySet());

        AiRecognizeResponse aiRes = callAiRecognize(courseId, sessionId, actorAccountId, candidateStudentIds, image);

        List<SaveSessionAttendanceRequest.Record> recordsToSave = new ArrayList<>();
        Map<Long, AiMatchItem> matchedByStudentId = new LinkedHashMap<>();
        Set<Long> queuedEnrollmentIds = new HashSet<>();
        List<AiMatchItem> reviewRequiredMatches = new ArrayList<>();

        if (aiRes != null && aiRes.matches() != null) {
            for (AiMatchItem match : aiRes.matches()) {
                if ("MATCHED".equals(match.status()) && match.externalStudentId() != null) {
                    Long enrollmentId = studentIdToEnrollmentId.get(match.externalStudentId());
                    if (enrollmentId != null && queuedEnrollmentIds.add(enrollmentId)) {
                        SaveSessionAttendanceRequest.Record rec = new SaveSessionAttendanceRequest.Record();
                        rec.setEnrollmentId(enrollmentId);
                        rec.setStatus(AttendanceStatus.PRESENT);
                        rec.setNote("Điểm danh qua Face AI (similarity=" + match.similarity() + ")");
                        recordsToSave.add(rec);
                        matchedByStudentId.putIfAbsent(match.externalStudentId(), match);
                    } else {
                        reviewRequiredMatches.add(match);
                    }
                } else {
                    reviewRequiredMatches.add(match);
                }
            }
        }

        SessionAttendanceResponse updatedAttendance = null;
        List<Long> autoMarkedStudentIds = new ArrayList<>();

        if (!recordsToSave.isEmpty()) {
            SaveSessionAttendanceRequest saveRequest = new SaveSessionAttendanceRequest();
            saveRequest.setRecords(recordsToSave);

            updatedAttendance = enrollmentService.saveSessionAttendance(courseId, sessionId, saveRequest);

            for (Map.Entry<Long, AiMatchItem> entry : matchedByStudentId.entrySet()) {
                Long studentId = entry.getKey();
                Long enrollmentId = studentIdToEnrollmentId.get(studentId);
                autoMarkedStudentIds.add(studentId);

                Long attendanceId = attendanceRecordRepository.findByEnrollmentIdAndSessionId(enrollmentId, sessionId)
                        .map(AttendanceRecord::getId).orElse(null);

                if (aiRes.recognitionLogId() != null) {
                    markAppliedOnAiService(aiRes.recognitionLogId(), studentId, attendanceId);
                }
            }
        }

        return new FaceAttendanceResultDTO(
                courseId, sessionId,
                aiRes != null ? aiRes.requestId() : null,
                aiRes != null ? aiRes.detectedFacesCount() : 0,
                autoMarkedStudentIds, reviewRequiredMatches, updatedAttendance
        );
    }

    private AiRecognizeResponse callAiRecognize(Long courseId, Long sessionId, Long actorAccountId, List<Long> candidateStudentIds, MultipartFile image) {
        try {
            MultipartBodyBuilder builder = new MultipartBodyBuilder();
            builder.part("context_type", "CLASS_ATTENDANCE");
            if (courseId != null) builder.part("external_course_id", String.valueOf(courseId));
            if (sessionId != null) builder.part("external_session_id", String.valueOf(sessionId));
            if (actorAccountId != null) builder.part("requested_by_account_id", String.valueOf(actorAccountId));
            builder.part("candidate_student_ids", objectMapper.writeValueAsString(candidateStudentIds));

            byte[] bytes = image.getBytes();
            String filename = image.getOriginalFilename() != null ? image.getOriginalFilename() : "class-photo.jpg";
            MediaType mediaType = image.getContentType() != null ? MediaType.parseMediaType(image.getContentType()) : MediaType.IMAGE_JPEG;

            builder.part("image", new ByteArrayResource(bytes) {
                @Override
                public String getFilename() { return filename; }
            }).contentType(mediaType);

            return aiRestClient.post()
                    .uri("/api/v1/faces/recognize")
                    .header("X-Internal-Key", internalKey)
                    .body(builder.build())
                    .retrieve()
                    .body(AiRecognizeResponse.class);

        } catch (RestClientResponseException e) {
            log.error("Lỗi từ AI Service: {}", e.getResponseBodyAsString());
            throw mapAiHttpException(e, "Nhận diện khuôn mặt thất bại");
        } catch (Exception e) {
            log.error("Lỗi xử lý Face AI cho sessionId={}", sessionId, e);
            throw new ErrorHandler(HttpStatus.INTERNAL_SERVER_ERROR, "Lỗi xử lý kết quả nhận diện");
        }
    }

    private void markAppliedOnAiService(Long logId, Long studentId, Long attendanceId) {
        try {
            MultiValueMap<String, Object> form = new LinkedMultiValueMap<>();
            form.add("recognition_log_id", String.valueOf(logId));
            form.add("external_student_id", String.valueOf(studentId));
            if (attendanceId != null) form.add("external_attendance_id", String.valueOf(attendanceId));

            aiRestClient.post()
                    .uri("/api/v1/faces/recognition-matches/mark-applied")
                    .header("X-Internal-Key", internalKey)
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception e) {
            log.debug("Không thể cập nhật cờ applied cho logId={}: {}", logId, e.getMessage());
        }
    }

    private void validateImage(MultipartFile image, String emptyMessage) {
        if (image == null || image.isEmpty()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, emptyMessage);
        }
    }

    private ErrorHandler mapAiHttpException(RestClientResponseException e, String fallbackMsg) {
        String detail = fallbackMsg;
        try {
            JsonNode node = objectMapper.readTree(e.getResponseBodyAsString());
            if (node.hasNonNull("detail")) {
                detail = node.get("detail").asText();
            }
        } catch (Exception ignored) {}
        HttpStatus status = e.getStatusCode().is4xxClientError() ? HttpStatus.BAD_REQUEST : HttpStatus.BAD_GATEWAY;
        return new ErrorHandler(status, detail);
    }

    public record AiEnrollResponse(Long profileId, Long sampleId, Long externalStudentId, String studentCode, Double detScore) {}
    public record AiMatchItem(Integer faceIndex, List<Double> bbox, Long profileId, Long externalStudentId, String studentCode, Double similarity, String status) {}
    public record AiRecognizeResponse(String requestId, Long recognitionLogId, Integer latencyMs, Integer detectedFacesCount, List<AiMatchItem> matches) {}
    public record FaceAttendanceResultDTO(Long courseId, Long sessionId, String requestId, Integer detectedFacesCount, List<Long> autoMarkedStudentIds, List<AiMatchItem> reviewRequiredMatches, SessionAttendanceResponse sessionAttendance) {}
}