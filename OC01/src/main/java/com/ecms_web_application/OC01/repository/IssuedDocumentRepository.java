package com.ecms_web_application.OC01.repository;

import com.ecms_web_application.OC01.entity.certificate.IssuedDocument;
import com.ecms_web_application.OC01.generic.IRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface IssuedDocumentRepository extends IRepository<IssuedDocument, Long> {
    Optional<IssuedDocument> findByDocumentNo(String documentNo);
    Optional<IssuedDocument> findByVerificationCode(String verificationCode);
    boolean existsByDocumentNo(String documentNo);
    boolean existsByVerificationCode(String verificationCode);

    Optional<IssuedDocument> findFirstByEnrollmentIdAndDocumentKindAndStatusInOrderByCreatedAtDesc(
            Long enrollmentId, String documentKind, Collection<String> statuses);
    List<IssuedDocument> findByStudentId(Long studentId);
    List<IssuedDocument> findByEnrollmentIdOrderByCreatedAtDesc(Long enrollmentId);
    List<IssuedDocument> findByEnrollmentIdAndDocumentKindOrderByCreatedAtDesc(Long enrollmentId, String documentKind);
    List<IssuedDocument> findByStudentIdAndStatusInOrderByIssuedAtDesc(Long studentId, Collection<String> statuses);
    List<IssuedDocument> findByStudentIdOrderByCreatedAtDesc(Long studentId);
    List<IssuedDocument> findByCourseIdOrderByCreatedAtDesc(Long courseId);
    List<IssuedDocument> findByCourseIdAndDocumentKindOrderByCreatedAtDesc(Long courseId, String documentKind);
    List<IssuedDocument> findByCourseIdAndStatusOrderByCreatedAtDesc(Long courseId, String status);
}
