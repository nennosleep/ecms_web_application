package com.ecms_web_application.OC01.service;

import com.ecms_web_application.OC01.dto.request.LeadAssignRequest;
import com.ecms_web_application.OC01.dto.request.LeadCreateRequest;
import com.ecms_web_application.OC01.dto.request.LeadInteractionCreateRequest;
import com.ecms_web_application.OC01.dto.request.LeadPlacementTestCreateRequest;
import com.ecms_web_application.OC01.dto.request.LeadUpdateRequest;
import com.ecms_web_application.OC01.dto.request.PublicLeadRegisterRequest;
import com.ecms_web_application.OC01.dto.response.LeadDetailResponse;
import com.ecms_web_application.OC01.dto.response.LeadInteractionResponse;
import com.ecms_web_application.OC01.dto.response.LeadPlacementTestResponse;
import com.ecms_web_application.OC01.dto.response.LeadResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface LeadService {

    LeadResponse create(LeadCreateRequest request);

    /**
     * AUTH-PUBLIC: Tạo Lead từ form "Đăng ký tư vấn" công khai trên landing page.
     * Khách chưa đăng nhập, chỉ cần Email HOẶC Số điện thoại. Trả về id Lead mới.
     */
    Long registerPublicLead(PublicLeadRegisterRequest request);

    Page<LeadResponse> search(String search, String status, Long courseId, Long sourceId, Long consultantId,
            Boolean inQueue, Boolean hasOpenInvoice, String followUpFilter, Pageable pageable);

    LeadResponse reopenLead(Long id, String reason);

    List<LeadResponse> getDuplicateLeads(Long id);

    LeadResponse mergeLeads(Long primaryLeadId, List<Long> duplicateLeadIds);

    byte[] exportLeadsToExcel(String search, String status, Long courseId, Long consultantId,
            Boolean inQueue, Boolean hasOpenInvoice, String followUpFilter);

    byte[] getImportTemplateExcel();

    java.util.Map<String, Object> importLeadsFromExcel(org.springframework.web.multipart.MultipartFile file);

    LeadResponse getById(Long id);

    LeadDetailResponse getDetailById(Long id);

    LeadResponse update(Long id, LeadUpdateRequest request);

    LeadResponse assignConsultant(Long id, LeadAssignRequest request);

    LeadInteractionResponse logInteraction(Long id, LeadInteractionCreateRequest request);

    List<LeadInteractionResponse> getInteractions(Long id);

    LeadPlacementTestResponse recordPlacementTest(Long id, LeadPlacementTestCreateRequest request);

    List<LeadPlacementTestResponse> getPlacementTests(Long id);

    List<com.ecms_web_application.OC01.dto.response.ConsultantResponse> getConsultants();

    LeadResponse claimLead(Long leadId, Long currentConsultantId);

    String getConsultantWorkStatus(Long currentConsultantId);

    void updateConsultantWorkStatus(Long currentConsultantId, String workStatus);

    List<com.ecms_web_application.OC01.dto.response.ConsultantPerformanceResponse> getConsultantPerformance();

    com.ecms_web_application.OC01.dto.response.LeadStatisticsResponse getLeadStatistics(Long consultantId, java.time.LocalDateTime startDate, java.time.LocalDateTime endDate);

    void delete(Long id);
}
