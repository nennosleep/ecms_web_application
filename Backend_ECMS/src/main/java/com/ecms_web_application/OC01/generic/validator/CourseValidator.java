package com.ecms_web_application.OC01.generic.validator;

import com.ecms_web_application.OC01.dto.request.course.CourseCreateRequest;
import com.ecms_web_application.OC01.dto.request.course.CourseOfflineInfoRequest;
import com.ecms_web_application.OC01.dto.request.course.CourseUpdateRequest;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Validator cho Course — không truy cập DB.
 */
@Slf4j
@Component
public class CourseValidator {

    private static final Set<String> ALLOWED_LEARNING_MODES =
            Set.of("AUTONOMOUS", "SEQUENTIAL");

    private static final Set<String> NUMERIC_CONFIG_KEYS =
            Set.of("minPassingScore", "minAttendancePercent", "minCompletionPercent");

    public void validateForCreate(CourseCreateRequest req) {
        validatePrice(req.getPrice(), req.getOldPrice());
        validateLearningMode(req.getLearningMode());
        validateAllowedRoomIds(req.getAllowedRoomIds());
        validateCertificate(req.getCertificateTypeId(), req.getCertificateConfig(), true);
    }

    public void validateForUpdate(CourseUpdateRequest req) {
        validatePrice(req.getPrice(), req.getOldPrice());
        validateLearningMode(req.getLearningMode());
        validateAllowedRoomIds(req.getAllowedRoomIds());
        validateCertificate(req.getCertificateTypeId(), req.getCertificateConfig(), false);
    }

    public void validateForOfflineInfo(CourseOfflineInfoRequest req) {
        if (req.getStartDate() != null && req.getEndDate() != null
                && req.getStartDate().isAfter(req.getEndDate())) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "Ngày bắt đầu phải <= ngày kết thúc");
        }
        if (req.getMinStudents() != null && req.getMaxStudents() != null
                && req.getMaxStudents() < req.getMinStudents()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "max_students phải >= min_students");
        }
        if (req.getSessionStartTime() != null && req.getSessionEndTime() != null
                && !req.getSessionStartTime().isBefore(req.getSessionEndTime())) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "session_start_time phải < session_end_time");
        }

        // Chỉ validate scheduleDays nếu được gửi lên
        if (req.getScheduleDays() != null) {
            if (req.getScheduleDays().isEmpty()) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                        "schedule_days không được rỗng nếu gửi lên");
            }
            for (Integer d : req.getScheduleDays()) {
                if (d == null || d < 2 || d > 8) {
                    throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                            "schedule_days chỉ chấp nhận giá trị 2..8 (CN..T7)");
                }
            }
        }
    }

    private void validatePrice(BigDecimal price, BigDecimal oldPrice) {
        if (price != null && price.signum() < 0) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "price phải >= 0");
        }
        if (oldPrice != null && oldPrice.signum() < 0) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "old_price phải >= 0");
        }
    }

    private void validateLearningMode(String learningMode) {
        if (learningMode == null || learningMode.isBlank()) return;
        if (!ALLOWED_LEARNING_MODES.contains(learningMode.trim().toUpperCase())) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "learning_mode chỉ chấp nhận: AUTONOMOUS, SEQUENTIAL");
        }
    }

    private void validateAllowedRoomIds(List<Long> ids) {
        if (ids == null) return;
        for (Long id : ids) {
            if (id == null || id <= 0) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                        "allowed_room_ids chứa giá trị không hợp lệ");
            }
        }
    }

    private void validateCertificate(Long certificateTypeId, Map<String, Object> config, boolean isCreate) {
        if (isCreate) {
            if (certificateTypeId != null && certificateTypeId <= 0) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                        "certificate_type_id phải > 0");
            }
            if (certificateTypeId == null && config != null && !config.isEmpty()) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                        "Không thể thiết lập certificate_config khi chưa chọn certificate_type_id");
            }
        } else {
            // Ở chế độ update: cho phép certificateTypeId <= 0 để gỡ bỏ chứng chỉ khỏi khóa học
            if (certificateTypeId != null && certificateTypeId <= 0 && config != null && !config.isEmpty()) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                        "Không thể gửi kèm certificate_config khi đang gỡ bỏ loại chứng chỉ");
            }
        }

        if (config == null || config.isEmpty()) return;

        for (String key : NUMERIC_CONFIG_KEYS) {
            if (config.containsKey(key) && config.get(key) != null) {
                Object raw = config.get(key);
                if (!(raw instanceof Number num)) {
                    throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                            "Giá trị của '" + key + "' trong certificate_config phải là số");
                }
                double val = num.doubleValue();
                if (val < 0) {
                    throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                            "Giá trị của '" + key + "' trong certificate_config phải >= 0");
                }
                if ((key.equals("minAttendancePercent") || key.equals("minCompletionPercent")) && val > 100) {
                    throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                            "Giá trị của '" + key + "' trong certificate_config không được vượt quá 100");
                }
            }
        }

        // Validate điểm tối thiểu từng kỹ năng nếu có (vd: skillMinScores: { "LISTENING": 300, "READING": 300 })
        Object skillMinRaw = config.get("skillMinScores");
        if (skillMinRaw != null) {
            if (!(skillMinRaw instanceof Map<?, ?> skillMap)) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                        "skillMinScores trong certificate_config phải là object dạng key-value");
            }
            for (Map.Entry<?, ?> entry : skillMap.entrySet()) {
                if (entry.getValue() != null) {
                    if (!(entry.getValue() instanceof Number num) || num.doubleValue() < 0) {
                        throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                                "Điểm tối thiểu của kỹ năng '" + entry.getKey() + "' phải là số >= 0");
                    }
                }
            }
        }
    }
}