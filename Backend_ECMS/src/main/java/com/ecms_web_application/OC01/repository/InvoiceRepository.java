package com.ecms_web_application.OC01.repository;

import com.ecms_web_application.OC01.entity.Invoice;
import com.ecms_web_application.OC01.entity.enums.InvoiceStatus;
import com.ecms_web_application.OC01.entity.enums.InvoiceType;
import com.ecms_web_application.OC01.entity.enums.CourseType;
import com.ecms_web_application.OC01.entity.enums.CourseStatus;
import com.ecms_web_application.OC01.generic.IRepository;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface InvoiceRepository extends IRepository<Invoice, Long>, JpaSpecificationExecutor<Invoice> {
    /**
     * PENDING invoices count only while their payment deadline is still effective; PAID always counts.
     * Hóa đơn đã được hoàn đủ tiền không còn giữ chỗ; hoàn một phần vẫn tiếp tục giữ chỗ.
     */
    @Query("""
            SELECT COUNT(i) FROM Invoice i
            WHERE i.courseId = :courseId AND i.type = :type
              AND (:excludeId IS NULL OR i.id <> :excludeId)
              AND (i.status = :paid OR (i.status = :pending AND (i.dueAt IS NULL OR i.dueAt > :now)))
              AND NOT EXISTS (
                  SELECT r.id FROM Invoice r
                  WHERE r.originalInvoiceId = i.id
                    AND r.type = :refundType
                    AND r.status = :paid
                    AND r.amount = i.amount
              )
            """)
    long countEffectiveTuitionInvoicesByCourse(@Param("courseId") Long courseId,
            @Param("type") InvoiceType type, @Param("pending") InvoiceStatus pending,
            @Param("paid") InvoiceStatus paid, @Param("refundType") InvoiceType refundType,
            @Param("now") LocalDateTime now,
            @Param("excludeId") Long excludeId);

    /**
     * Hóa đơn PENDING do tư vấn viên tạo từ lead: có hạn thanh toán (khác với hóa đơn
     * checkout công khai có dueAt = null). Dùng để ưu tiên lead khi sĩ số sắp đầy.
     */
    @Query("""
            SELECT COUNT(i) FROM Invoice i
            WHERE i.courseId = :courseId AND i.type = :type
              AND i.status = :pending
              AND i.leadId IS NOT NULL
              AND i.dueAt IS NOT NULL
              AND i.dueAt > :now
              AND NOT EXISTS (
                  SELECT r.id FROM Invoice r
                  WHERE r.originalInvoiceId = i.id
                    AND r.type = :refundType
                    AND r.status = :paid
                    AND r.amount = i.amount
              )
            """)
    long countEffectiveLeadPendingInvoicesByCourse(@Param("courseId") Long courseId,
            @Param("type") InvoiceType type, @Param("pending") InvoiceStatus pending,
            @Param("refundType") InvoiceType refundType, @Param("paid") InvoiceStatus paid,
            @Param("now") LocalDateTime now);

    Optional<Invoice> findByInvoiceCode(String invoiceCode);
    List<Invoice> findByStudentIdOrderByCreatedAtDesc(Long studentId);
    Optional<Invoice> findFirstByStudentIdAndCourseIdAndTypeAndStatusOrderByCreatedAtDesc(
            Long studentId, Long courseId, InvoiceType type, InvoiceStatus status);
    Optional<Invoice> findFirstByLeadIdAndCourseIdAndTypeAndStatusOrderByCreatedAtDesc(
            Long leadId, Long courseId, InvoiceType type, InvoiceStatus status);
    boolean existsByOriginalInvoiceId(Long originalInvoiceId);
    boolean existsByOriginalInvoiceIdAndTypeAndStatus(
            Long originalInvoiceId, InvoiceType type, InvoiceStatus status);
    Optional<Invoice> findByOriginalInvoiceId(Long originalInvoiceId);

    @Query(value = """
            SELECT
              COALESCE(SUM(CASE WHEN i.paid_at >= :today THEN
                CASE WHEN i.type = 'REFUND' THEN -i.amount ELSE i.amount END ELSE 0 END), 0),
              COALESCE(SUM(CASE WHEN i.paid_at >= :week THEN
                CASE WHEN i.type = 'REFUND' THEN -i.amount ELSE i.amount END ELSE 0 END), 0),
              COALESCE(SUM(CASE WHEN i.paid_at >= :month THEN
                CASE WHEN i.type = 'REFUND' THEN -i.amount ELSE i.amount END ELSE 0 END), 0)
            FROM invoices i
            WHERE i.status = 'PAID' AND i.type IN ('TUITION_PAYMENT', 'REFUND')
              AND (i.paid_at >= :week OR i.paid_at >= :month) AND i.paid_at < :tomorrow
            """, nativeQuery = true)
    Object[] getFinanceDashboardRevenue(@Param("today") java.time.LocalDateTime today,
            @Param("week") java.time.LocalDateTime week, @Param("month") java.time.LocalDateTime month,
            @Param("tomorrow") java.time.LocalDateTime tomorrow);

    @Query(value = """
            SELECT date_trunc('day', i.paid_at) AS revenue_day,
                   COALESCE(SUM(CASE WHEN i.type = 'REFUND' THEN -i.amount ELSE i.amount END), 0)
            FROM invoices i
            WHERE i.status = 'PAID' AND i.type IN ('TUITION_PAYMENT', 'REFUND')
              AND i.paid_at >= :fromAt AND i.paid_at < :toAt
            GROUP BY date_trunc('day', i.paid_at)
            ORDER BY revenue_day
            """, nativeQuery = true)
    List<Object[]> getFinanceDashboardDailyTrend(@Param("fromAt") java.time.LocalDateTime fromAt,
            @Param("toAt") java.time.LocalDateTime toAt);

    @Query(value = """
            SELECT
              COALESCE(SUM(CASE WHEN i.status = 'PENDING' AND i.due_at > :now THEN i.amount ELSE 0 END), 0),
              COALESCE(SUM(CASE WHEN i.status = 'PENDING' AND i.due_at > :now THEN 1 ELSE 0 END), 0),
              COALESCE(SUM(CASE WHEN i.status = 'OVERDUE' OR (i.status = 'PENDING' AND i.due_at <= :now) THEN i.amount ELSE 0 END), 0),
              COALESCE(SUM(CASE WHEN i.status = 'OVERDUE' OR (i.status = 'PENDING' AND i.due_at <= :now) THEN 1 ELSE 0 END), 0)
            FROM invoices i
            WHERE i.type = 'TUITION_PAYMENT' AND i.status IN ('PENDING', 'OVERDUE')
              AND i.due_at IS NOT NULL
            """, nativeQuery = true)
    Object[] getFinanceDashboardDebt(@Param("now") java.time.LocalDateTime now);

    @Query(value = """
            SELECT COALESCE(SUM(i.amount), 0), COUNT(i.invoice_id)
            FROM invoices i
            WHERE i.type = 'REFUND' AND i.status = 'PAID'
            """, nativeQuery = true)
    Object[] getFinanceDashboardRefundTotal();


    @Query(value = """
            SELECT date_trunc(:bucket, i.paid_at) AS period_start,
                   COALESCE(SUM(CASE WHEN i.type = 'TUITION_PAYMENT' THEN i.amount ELSE 0 END), 0) AS gross,
                   COALESCE(SUM(CASE WHEN i.type = 'REFUND' THEN i.amount ELSE 0 END), 0) AS refunds,
                   COUNT(CASE WHEN i.type = 'TUITION_PAYMENT' THEN 1 END) AS payment_count,
                   COUNT(CASE WHEN i.type = 'REFUND' THEN 1 END) AS refund_count
            FROM invoices i
            WHERE i.status = 'PAID' AND i.paid_at >= :fromAt AND i.paid_at < :toAt
              AND i.type IN ('TUITION_PAYMENT', 'REFUND')
            GROUP BY 1
            ORDER BY period_start
            """, nativeQuery = true)
    List<Object[]> aggregatePaidRevenueByPeriod(@Param("bucket") String bucket,
            @Param("fromAt") java.time.LocalDateTime fromAt, @Param("toAt") java.time.LocalDateTime toAt);

    @Query(value = """
            SELECT CASE
                     WHEN EXISTS (SELECT 1 FROM payment_webhook_logs w
                                  WHERE w.invoice_id = i.invoice_id AND w.signature_valid = true
                                    AND w.processing_status = 'PROCESSED'
                                    AND w.raw_payload ->> 'vnp_ResponseCode' = '00'
                                    AND w.raw_payload ->> 'vnp_TransactionStatus' = '00') THEN 'VNPAY'
                     WHEN i.payment_method = 'CASH' THEN 'CASH'
                     WHEN i.payment_method = 'BANK_TRANSFER' THEN 'BANK_TRANSFER'
                     ELSE 'OTHER'
                   END AS method,
                   COUNT(i.invoice_id) AS payment_count,
                   COALESCE(SUM(i.amount), 0) AS amount
            FROM invoices i
            WHERE i.type = 'TUITION_PAYMENT' AND i.status = 'PAID'
              AND i.paid_at >= :fromAt AND i.paid_at < :toAt
            GROUP BY method
            ORDER BY amount DESC
            """, nativeQuery = true)
    List<Object[]> aggregatePaidRevenueByMethod(@Param("fromAt") java.time.LocalDateTime fromAt,
            @Param("toAt") java.time.LocalDateTime toAt);

    @Query(value = """
            SELECT c.id, c.title, COALESCE(cat.name, 'Chưa phân loại'),
                   COALESCE(SUM(CASE WHEN i.type = 'TUITION_PAYMENT' THEN i.amount ELSE -i.amount END), 0) AS net_revenue,
                   COUNT(CASE WHEN i.type = 'TUITION_PAYMENT' THEN 1 END) AS payment_count
            FROM invoices i
            JOIN course c ON c.id = i.course_id
            LEFT JOIN category cat ON cat.id = c.category_id
            WHERE i.status = 'PAID' AND i.paid_at >= :fromAt AND i.paid_at < :toAt
              AND i.type IN ('TUITION_PAYMENT', 'REFUND')
            GROUP BY c.id, c.title, cat.name
            ORDER BY net_revenue DESC
            LIMIT 10
            """, nativeQuery = true)
    List<Object[]> aggregatePaidRevenueByCourse(@Param("fromAt") java.time.LocalDateTime fromAt,
            @Param("toAt") java.time.LocalDateTime toAt);

    @Query(value = """
            SELECT COALESCE(cat.id, 0), COALESCE(cat.name, 'Chưa phân loại'),
                   COALESCE(SUM(CASE WHEN i.type = 'TUITION_PAYMENT' THEN i.amount ELSE -i.amount END), 0) AS net_revenue,
                   COUNT(CASE WHEN i.type = 'TUITION_PAYMENT' THEN 1 END) AS payment_count
            FROM invoices i
            JOIN course c ON c.id = i.course_id
            LEFT JOIN category cat ON cat.id = c.category_id
            WHERE i.status = 'PAID' AND i.paid_at >= :fromAt AND i.paid_at < :toAt
              AND i.type IN ('TUITION_PAYMENT', 'REFUND')
            GROUP BY cat.id, cat.name
            ORDER BY net_revenue DESC
            """, nativeQuery = true)
    List<Object[]> aggregatePaidRevenueByCategory(@Param("fromAt") java.time.LocalDateTime fromAt,
            @Param("toAt") java.time.LocalDateTime toAt);

    /** Paid tuition invoices of the requested course type that still need enrollment. */
    @Query("""
            SELECT i FROM Invoice i
            WHERE i.type = :type
              AND i.status = :status
              AND i.id > :afterId
              AND EXISTS (SELECT c.id FROM Course c
                          WHERE c.id = i.courseId AND c.courseType = :courseType
                            AND c.status IN :courseStatuses)
              AND NOT EXISTS (SELECT e.id FROM Enrollment e WHERE e.invoiceId = i.id)
              AND NOT EXISTS (
                  SELECT r.id FROM Invoice r
                  WHERE r.originalInvoiceId = i.id AND r.type = :refundType
                    AND r.status = :refundStatus
              )
            ORDER BY i.paidAt ASC, i.id ASC
            """)
    List<Invoice> findPaidInvoicesWithoutEnrollmentAfterId(
            @Param("type") InvoiceType type,
            @Param("status") InvoiceStatus status,
            @Param("refundType") InvoiceType refundType,
            @Param("refundStatus") InvoiceStatus refundStatus,
            @Param("courseType") CourseType courseType,
            @Param("courseStatuses") Collection<CourseStatus> courseStatuses,
            @Param("afterId") Long afterId,
            Pageable pageable);

    boolean existsByLeadIdAndCourseIdAndTypeAndStatusIn(
            Long leadId, Long courseId, InvoiceType type, java.util.Collection<InvoiceStatus> statuses);
    boolean existsByStudentIdAndCourseIdAndTypeAndStatusIn(
            Long studentId, Long courseId, InvoiceType type, java.util.Collection<InvoiceStatus> statuses);

    /** Lấy nhanh danh sách leadId đang có hóa đơn học phí ở các trạng thái đang mở. */
    @Query("""
            SELECT DISTINCT i.leadId FROM Invoice i
            WHERE i.leadId IN :leadIds
              AND i.type = :type
              AND i.status IN :statuses
            """)
    List<Long> findLeadIdsWithActiveInvoice(
            @Param("leadIds") Collection<Long> leadIds,
            @Param("type") InvoiceType type,
            @Param("statuses") Collection<InvoiceStatus> statuses);

    @Query("""
            SELECT DISTINCT i.leadId FROM Invoice i
            WHERE i.leadId IN :leadIds
              AND i.type = :type
              AND i.status = :paidStatus
              AND EXISTS (
                  SELECT l.id FROM Lead l
                  WHERE l.id = i.leadId AND l.courseId = i.courseId
              )
            """)
    List<Long> findLeadIdsWithPaidInvoiceForCurrentCourse(
            @Param("leadIds") Collection<Long> leadIds,
            @Param("type") InvoiceType type,
            @Param("paidStatus") InvoiceStatus paidStatus);

    @Query("""
            SELECT DISTINCT i.leadId FROM Invoice i
            WHERE i.leadId IN :leadIds
              AND i.type = :type
              AND i.status = :paidStatus
              AND EXISTS (
                  SELECT l.id FROM Lead l
                  WHERE l.id = i.leadId AND l.courseId = i.courseId
              )
              AND EXISTS (
                  SELECT e.id FROM Enrollment e WHERE e.invoiceId = i.id
              )
            """)
    List<Long> findLeadIdsWithEnrollmentForCurrentCourse(
            @Param("leadIds") Collection<Long> leadIds,
            @Param("type") InvoiceType type,
            @Param("paidStatus") InvoiceStatus paidStatus);

    boolean existsByLeadIdAndCourseIdAndTypeAndStatus(
            Long leadId, Long courseId, InvoiceType type, InvoiceStatus status);

    @Query("""
            SELECT CASE WHEN COUNT(i) > 0 THEN true ELSE false END FROM Invoice i
            WHERE i.leadId = :leadId
              AND i.courseId = :courseId
              AND i.type = :type
              AND i.status = :paidStatus
              AND EXISTS (
                  SELECT e.id FROM Enrollment e WHERE e.invoiceId = i.id
              )
            """)
    boolean existsPaidInvoiceWithEnrollmentForLeadCourse(
            @Param("leadId") Long leadId,
            @Param("courseId") Long courseId,
            @Param("type") InvoiceType type,
            @Param("paidStatus") InvoiceStatus paidStatus);

    /**
     * Đếm hóa đơn theo trạng thái trong 1 query (thay cho 5 lần gọi search chỉ để lấy totalElements).
     * ownerStudentId chỉ áp dụng cho người dùng không phải ADMIN.
     */
    @Query("""
            SELECT i.status, COUNT(i) FROM Invoice i
            WHERE i.type = :type
              AND (:ownerStudentId IS NULL OR i.studentId = :ownerStudentId)
              AND (:hideUnpaidCheckout = false OR i.status = :paidStatus OR i.dueAt IS NOT NULL)
            GROUP BY i.status
            """)
    List<Object[]> countByTypeGroupedByStatus(@Param("type") InvoiceType type,
            @Param("ownerStudentId") Long ownerStudentId,
            @Param("hideUnpaidCheckout") boolean hideUnpaidCheckout,
            @Param("paidStatus") InvoiceStatus paidStatus);

    /**
     * Đếm hóa đơn PENDING đã qua hạn thanh toán (dueAt <= now) theo phạm vi chủ sở hữu
     * giống {@link #countByTypeGroupedByStatus}: các hóa đơn này hiển thị/thống kê là OVERDUE
     * ngay cả khi job định kỳ chưa kịp cập nhật cột status trong DB.
     */
    @Query("""
            SELECT COUNT(i) FROM Invoice i
            WHERE i.type = :type
              AND i.status = :pending
              AND i.dueAt IS NOT NULL
              AND i.dueAt <= :now
              AND (:ownerStudentId IS NULL OR i.studentId = :ownerStudentId)
            """)
    long countExpiredPendingTuitionInvoices(@Param("type") InvoiceType type,
            @Param("pending") InvoiceStatus pending, @Param("now") java.time.LocalDateTime now,
            @Param("ownerStudentId") Long ownerStudentId);

    /**
     * Hóa đơn học phí PAID nhưng chưa có ghi danh — danh sách đối soát dùng chung cho cả
     * khóa ONLINE và OFFLINE khi luồng ghi danh tự động sau thanh toán thất bại.
     */
    @Query(value = """
            SELECT i FROM Invoice i
            WHERE (:courseId IS NULL OR i.courseId = :courseId)
              AND i.type = :type
              AND i.status = :status
              AND (:courseType IS NULL OR EXISTS (
                  SELECT c.id FROM Course c WHERE c.id = i.courseId AND c.courseType = :courseType))
              AND (:search = '' OR LOWER(i.invoiceCode) LIKE LOWER(CONCAT('%', :search, '%'))
                OR LOWER(i.payerName) LIKE LOWER(CONCAT('%', :search, '%'))
                OR LOWER(i.payerEmail) LIKE LOWER(CONCAT('%', :search, '%'))
                OR LOWER(i.payerPhone) LIKE LOWER(CONCAT('%', :search, '%'))
                OR EXISTS (SELECT s.id FROM Student s
                    WHERE (s.id = i.studentId OR s.leadId = i.leadId)
                      AND (LOWER(s.fullName) LIKE LOWER(CONCAT('%', :search, '%'))
                        OR LOWER(s.studentCode) LIKE LOWER(CONCAT('%', :search, '%'))
                        OR LOWER(s.email) LIKE LOWER(CONCAT('%', :search, '%'))
                        OR LOWER(s.phone) LIKE LOWER(CONCAT('%', :search, '%'))))
                OR EXISTS (SELECT l.id FROM Lead l WHERE l.id = i.leadId
                    AND (LOWER(l.fullName) LIKE LOWER(CONCAT('%', :search, '%'))
                      OR LOWER(l.email) LIKE LOWER(CONCAT('%', :search, '%'))
                      OR LOWER(l.phone) LIKE LOWER(CONCAT('%', :search, '%'))))
                OR EXISTS (SELECT cs.id FROM Course cs WHERE cs.id = i.courseId
                    AND LOWER(cs.title) LIKE LOWER(CONCAT('%', :search, '%'))))
              AND NOT EXISTS (
                  SELECT e.id FROM Enrollment e
                  WHERE e.invoiceId = i.id
              )
              AND NOT EXISTS (
                  SELECT r.id FROM Invoice r
                  WHERE r.originalInvoiceId = i.id AND r.type = :refundType
                    AND r.status = :refundStatus
              )
            ORDER BY i.paidAt DESC, i.id DESC
            """,
            countQuery = """
            SELECT COUNT(i) FROM Invoice i
            WHERE (:courseId IS NULL OR i.courseId = :courseId)
              AND i.type = :type
              AND i.status = :status
              AND (:courseType IS NULL OR EXISTS (
                  SELECT c.id FROM Course c WHERE c.id = i.courseId AND c.courseType = :courseType))
              AND (:search = '' OR LOWER(i.invoiceCode) LIKE LOWER(CONCAT('%', :search, '%'))
                OR LOWER(i.payerName) LIKE LOWER(CONCAT('%', :search, '%'))
                OR LOWER(i.payerEmail) LIKE LOWER(CONCAT('%', :search, '%'))
                OR LOWER(i.payerPhone) LIKE LOWER(CONCAT('%', :search, '%'))
                OR EXISTS (SELECT s.id FROM Student s
                    WHERE (s.id = i.studentId OR s.leadId = i.leadId)
                      AND (LOWER(s.fullName) LIKE LOWER(CONCAT('%', :search, '%'))
                        OR LOWER(s.studentCode) LIKE LOWER(CONCAT('%', :search, '%'))
                        OR LOWER(s.email) LIKE LOWER(CONCAT('%', :search, '%'))
                        OR LOWER(s.phone) LIKE LOWER(CONCAT('%', :search, '%'))))
                OR EXISTS (SELECT l.id FROM Lead l WHERE l.id = i.leadId
                    AND (LOWER(l.fullName) LIKE LOWER(CONCAT('%', :search, '%'))
                      OR LOWER(l.email) LIKE LOWER(CONCAT('%', :search, '%'))
                      OR LOWER(l.phone) LIKE LOWER(CONCAT('%', :search, '%'))))
                OR EXISTS (SELECT cs.id FROM Course cs WHERE cs.id = i.courseId
                    AND LOWER(cs.title) LIKE LOWER(CONCAT('%', :search, '%'))))
              AND NOT EXISTS (
                  SELECT e.id FROM Enrollment e
                  WHERE e.invoiceId = i.id
              )
              AND NOT EXISTS (
                  SELECT r.id FROM Invoice r
                  WHERE r.originalInvoiceId = i.id AND r.type = :refundType
                    AND r.status = :refundStatus
              )
            """)
    Page<Invoice> findPaidEnrollmentCandidates(@Param("courseId") Long courseId,
            @Param("type") InvoiceType type, @Param("status") InvoiceStatus status,
            @Param("refundType") InvoiceType refundType, @Param("refundStatus") InvoiceStatus refundStatus,
            @Param("search") String search,
            @Param("courseType") CourseType courseType, Pageable pageable);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT i FROM Invoice i WHERE i.id = :id")
    Optional<Invoice> findByIdForUpdate(@Param("id") Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT i FROM Invoice i WHERE i.courseId = :courseId AND i.type = :type AND i.status IN :statuses ORDER BY i.id")
    List<Invoice> findByCourseIdAndTypeAndStatusInForUpdate(
            @Param("courseId") Long courseId,
            @Param("type") InvoiceType type,
            @Param("statuses") Collection<InvoiceStatus> statuses);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT i FROM Invoice i WHERE i.type = :type AND i.status = :status " +
            "AND i.dueAt IS NOT NULL AND i.dueAt <= :now " +
            "AND i.courseId IN (SELECT c.id FROM Course c WHERE c.courseType = :courseType)")
    java.util.List<Invoice> findDueInvoicesForUpdate(@Param("type") InvoiceType type,
            @Param("status") InvoiceStatus status, @Param("now") java.time.LocalDateTime now,
            @Param("courseType") CourseType courseType);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT i FROM Invoice i WHERE i.type = :type AND i.status = :status " +
            "AND i.paymentMethod = :paymentMethod " +
            "AND i.dueAt IS NOT NULL AND i.dueAt > :now AND i.dueAt <= :remindBefore " +
            "AND i.dueReminderSentAt IS NULL " +
            "AND i.courseId IN (SELECT c.id FROM Course c WHERE c.courseType = :courseType)")
    java.util.List<Invoice> findInvoicesDueForReminderForUpdate(@Param("type") InvoiceType type,
            @Param("status") InvoiceStatus status,
            @Param("paymentMethod") com.ecms_web_application.OC01.entity.enums.PaymentMethod paymentMethod,
            @Param("now") java.time.LocalDateTime now,
            @Param("remindBefore") java.time.LocalDateTime remindBefore,
            @Param("courseType") CourseType courseType);
}
