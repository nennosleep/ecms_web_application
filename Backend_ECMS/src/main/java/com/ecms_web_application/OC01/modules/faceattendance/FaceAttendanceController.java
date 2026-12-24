package com.ecms_web_application.OC01.modules.faceattendance;

import com.ecms_web_application.OC01.dto.response.RequestResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class FaceAttendanceController {

    private final FaceAttendanceIntegrationService faceAttendanceIntegrationService;

    @PostMapping(value = "/students/{studentId}/face/enroll", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<RequestResponse> enrollStudentFace(
            @PathVariable Long studentId,
            @RequestParam("image") MultipartFile image) {
        return ResponseEntity.ok(new RequestResponse(
                faceAttendanceIntegrationService.enrollStudentFace(studentId, image),
                "Đăng ký dữ liệu khuôn mặt thành công"));
    }

    @PostMapping(
            value = "/courses/{courseId}/sessions/{sessionId}/attendance/face/recognize",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    public ResponseEntity<RequestResponse> recognizeAndMark(
            @PathVariable Long courseId,
            @PathVariable Long sessionId,
            @RequestParam("image") MultipartFile image) {
        return ResponseEntity.ok(new RequestResponse(
                faceAttendanceIntegrationService.recognizeAndMarkAttendance(courseId, sessionId, image),
                "Nhận diện và cập nhật điểm danh hoàn tất"));
    }
}