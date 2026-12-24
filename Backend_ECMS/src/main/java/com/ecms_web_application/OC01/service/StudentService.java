package com.ecms_web_application.OC01.service;

import com.ecms_web_application.OC01.dto.request.GuardianRequest;
import com.ecms_web_application.OC01.dto.request.StudentAccountLockRequest;
import com.ecms_web_application.OC01.dto.request.StudentConvertFromLeadRequest;
import com.ecms_web_application.OC01.dto.request.StudentCreateRequest;
import com.ecms_web_application.OC01.dto.request.StudentStatusChangeRequest;
import com.ecms_web_application.OC01.dto.request.StudentUpdateRequest;
import com.ecms_web_application.OC01.dto.response.AcademicHistoryResponse;
import com.ecms_web_application.OC01.dto.response.GuardianResponse;
import com.ecms_web_application.OC01.dto.response.StudentDetailResponse;
import com.ecms_web_application.OC01.dto.response.StudentResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface StudentService {

    StudentResponse create(StudentCreateRequest request);

    StudentResponse convertFromLead(StudentConvertFromLeadRequest request);

    StudentResponse convertFromLeadForPayment(StudentConvertFromLeadRequest request, Long actorId);

    StudentResponse ensureAccountForPayment(Long studentId);

    Page<StudentResponse> search(String search, String status, Long courseId, Pageable pageable);

    StudentResponse getById(Long id);

    StudentDetailResponse getDetailById(Long id);

    StudentResponse getByStudentCode(String studentCode);

    StudentResponse update(Long id, StudentUpdateRequest request);

    StudentResponse updateStatus(Long id, StudentStatusChangeRequest request);

    StudentResponse lockAccount(Long id, StudentAccountLockRequest request);

    GuardianResponse addGuardian(Long studentId, GuardianRequest request);

    List<GuardianResponse> getGuardians(Long studentId);

    void deleteGuardian(Long studentId, Long guardianId);

    List<AcademicHistoryResponse> getAcademicHistories(Long studentId);

    java.util.Map<String, Object> notifyGuardians(Long studentId, String reportType, String customSubject, String customNote);

    /**
     * Gửi email hàng loạt cho toàn bộ học viên đang học trong một khóa học.
     * Nếu học viên có người giám hộ có email → gửi cho người giám hộ, ngược lại fallback sang email học viên.
     */
    java.util.Map<String, Object> notifyBulkByCourse(Long courseId, String reportType, String customSubject, String customNote);

    void delete(Long id);
    StudentResponse getByAccountId(Long accountId);

    StudentDetailResponse getDetailByAccountId(Long accountId);
}
