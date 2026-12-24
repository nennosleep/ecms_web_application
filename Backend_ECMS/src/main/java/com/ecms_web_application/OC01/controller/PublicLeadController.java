package com.ecms_web_application.OC01.controller;

import com.ecms_web_application.OC01.dto.request.PublicLeadRegisterRequest;
import com.ecms_web_application.OC01.dto.request.PublicStatusLookupRequest;
import com.ecms_web_application.OC01.dto.response.PublicStatusLookupResponse;
import com.ecms_web_application.OC01.dto.response.RequestResponse;
import com.ecms_web_application.OC01.entity.Lead;
import com.ecms_web_application.OC01.entity.Student;
import com.ecms_web_application.OC01.exception.ErrorHandler;
import com.ecms_web_application.OC01.repository.LeadRepository;
import com.ecms_web_application.OC01.repository.StudentRepository;
import com.ecms_web_application.OC01.service.LeadService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

/**
 * Public endpoints for lead registration, status lookup, and existing-student hints.
 */
@RestController
@RequestMapping("/api/public/leads")
@RequiredArgsConstructor
public class PublicLeadController {

    private final LeadService leadService;
    private final LeadRepository leadRepository;
    private final StudentRepository studentRepository;

    /**
     * POST /api/public/leads/register — guest submits a consultation request.
     */
    @PostMapping("/register")
    public ResponseEntity<RequestResponse> register(
            @Valid @RequestBody PublicLeadRegisterRequest request) {
        Long leadId = leadService.registerPublicLead(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new RequestResponse(leadId,
                        "Đăng ký tư vấn thành công. Bộ phận tư vấn sẽ liên hệ với bạn trong thời gian sớm nhất."));
    }

    /**
     * POST /api/public/leads/lookup — find matching lead/student records by email or phone.
     * Only public status fields are returned; private contact and consultant data are omitted.
     */
    @PostMapping("/lookup")
    public ResponseEntity<RequestResponse> lookup(@Valid @RequestBody PublicStatusLookupRequest request) {
        String identifier = request.getIdentifier().trim();
        String email = "";
        String phoneLast9 = "";

        if (identifier.contains("@")) {
            if (!identifier.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Email không đúng định dạng");
            }
            email = identifier.toLowerCase(Locale.ROOT);
        } else {
            if (!identifier.matches("^[0-9+()\\s.-]+$")) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Số điện thoại không đúng định dạng");
            }
            String digits = identifier.replaceAll("\\D", "");
            if (digits.length() < 9 || digits.length() > 12) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Số điện thoại không đúng định dạng");
            }
            phoneLast9 = digits.substring(digits.length() - 9);
        }

        final String queryEmail = email;
        final String queryPhoneLast9 = phoneLast9;
        List<PublicStatusLookupResponse.LeadRecord> leads = leadRepository
                .findPublicLookupMatches(queryEmail, queryPhoneLast9)
                .stream()
                .map(PublicLeadController::toPublicLeadRecord)
                .toList();
        List<PublicStatusLookupResponse.StudentRecord> students = studentRepository
                .findPublicLookupMatches(queryEmail, queryPhoneLast9)
                .stream()
                .map(PublicLeadController::toPublicStudentRecord)
                .toList();

        return ResponseEntity.ok(new RequestResponse(
                new PublicStatusLookupResponse(leads, students), "Tra cứu hồ sơ thành công"));
    }

    private static PublicStatusLookupResponse.LeadRecord toPublicLeadRecord(Lead lead) {
        return new PublicStatusLookupResponse.LeadRecord(
                lead.getId(), lead.getFullName(), lead.getStatus(), lead.getCreatedAt());
    }

    private static PublicStatusLookupResponse.StudentRecord toPublicStudentRecord(Student student) {
        return new PublicStatusLookupResponse.StudentRecord(
                student.getId(), student.getStudentCode(), student.getFullName(), student.getStatus(),
                student.getUserId() != null, student.getCreatedAt());
    }

    /**
     * GET /api/public/leads/check-contact — detect a returning student without exposing full identity.
     */
    @GetMapping("/check-contact")
    public ResponseEntity<RequestResponse> checkContact(
            @RequestParam(required = false) String phone,
            @RequestParam(required = false) String email
    ) {
        Optional<Student> found = Optional.empty();
        if (phone != null && !phone.isBlank()) {
            String normalizedPhone = phone.trim().replaceAll("[^0-9+]", "");
            found = studentRepository.findByPhone(normalizedPhone);
        }
        if (found.isEmpty() && email != null && !email.isBlank()) {
            found = studentRepository.findByEmailIgnoreCase(email.trim().toLowerCase(Locale.ROOT));
        }

        Map<String, Object> result = new LinkedHashMap<>();
        if (found.isPresent()) {
            Student student = found.get();
            result.put("isExistingStudent", true);
            result.put("maskedName", maskName(student.getFullName()));
            result.put("studentStatus", student.getStatus() != null ? student.getStatus() : "ACTIVE");
        } else {
            result.put("isExistingStudent", false);
        }
        return ResponseEntity.ok(new RequestResponse(result, "OK"));
    }

    private String maskName(String fullName) {
        if (fullName == null || fullName.isBlank()) return "***";
        String[] parts = fullName.trim().split("\\s+");
        StringBuilder masked = new StringBuilder();
        for (int i = 0; i < parts.length; i++) {
            String word = parts[i];
            if (word.length() <= 1) {
                masked.append(word);
            } else {
                masked.append(word.charAt(0)).append("*".repeat(Math.min(word.length() - 1, 3)));
            }
            if (i < parts.length - 1) masked.append(' ');
        }
        return masked.toString();
    }
}
