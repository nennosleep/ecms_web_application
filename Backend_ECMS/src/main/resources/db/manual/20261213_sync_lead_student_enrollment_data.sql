-- ============================================================================
-- Đồng bộ toàn bộ dữ liệu: Lead -> Student -> Invoice -> Enrollment -> Account -> Course
-- Ngày: 2026-12-13
-- ============================================================================
BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Thu thập & Xóa các Student chưa có lớp (không có bản ghi trong enrollments)
-- ----------------------------------------------------------------------------
CREATE TEMP TABLE tmp_del_students AS
SELECT s.id AS student_id, s.user_id, s.lead_id
FROM students s
WHERE NOT EXISTS (
    SELECT 1 FROM enrollments e WHERE e.student_id = s.id
);

-- Gỡ liên kết student trên bảng leads (giữ nguyên status = 'CONSULTED' và consulted_at)
UPDATE leads
SET student_id = NULL,
    converted_at = NULL,
    updated_at = CURRENT_TIMESTAMP
WHERE student_id IN (SELECT student_id FROM tmp_del_students);

-- Xóa các student chưa có lớp (cascade sang academic_histories, guardians, student_status_logs, issued_document)
DELETE FROM students
WHERE id IN (SELECT student_id FROM tmp_del_students);

-- Thu thập các account STUDENT mồ côi cần xóa (từ các student vừa xóa + account mồ côi sẵn có)
CREATE TEMP TABLE tmp_del_accounts AS
SELECT a.id AS account_id
FROM account a
JOIN role r ON a.role_id = r.id
WHERE r.code = 'STUDENT'
  AND (
      a.id IN (SELECT user_id FROM tmp_del_students WHERE user_id IS NOT NULL)
      OR NOT EXISTS (SELECT 1 FROM students s WHERE s.user_id = a.id)
  )
  AND NOT EXISTS (SELECT 1 FROM students s WHERE s.user_id = a.id);

DELETE FROM auth_session WHERE account_id IN (SELECT account_id FROM tmp_del_accounts);
DELETE FROM user_profile WHERE account_id IN (SELECT account_id FROM tmp_del_accounts);
DELETE FROM account WHERE id IN (SELECT account_id FROM tmp_del_accounts);

-- ----------------------------------------------------------------------------
-- 2. Cấp Account + UserProfile cho các Student đã có lớp nhưng thiếu user_id
-- ----------------------------------------------------------------------------
DO $$
DECLARE
    v_role_id BIGINT;
    v_default_hash TEXT := '$2a$10$YSdYaRDPhNKpD9Eizyp9iuiA9NQk36AcW0gaVaCPCnDBFGiv5g7AS';
    v_acc_id BIGINT;
    v_phone VARCHAR(20);
    rec RECORD;
BEGIN
    SELECT id INTO v_role_id FROM role WHERE code = 'STUDENT' LIMIT 1;

    FOR rec IN
        SELECT s.id AS student_id, s.full_name, s.email, s.phone, s.dob, s.address
        FROM students s
        WHERE s.user_id IS NULL
          AND EXISTS (SELECT 1 FROM enrollments e WHERE e.student_id = s.id)
    LOOP
        SELECT id INTO v_acc_id FROM account WHERE lower(trim(email)) = lower(trim(rec.email)) LIMIT 1;

        IF v_acc_id IS NULL THEN
            INSERT INTO account (email, password_hash, provider, role_id, is_active, is_locked, created_at, updated_at)
            VALUES (trim(rec.email), v_default_hash, 'LOCAL', v_role_id, true, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
            RETURNING id INTO v_acc_id;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM user_profile WHERE account_id = v_acc_id) THEN
            v_phone := NULL;
            IF rec.phone IS NOT NULL AND NOT EXISTS (SELECT 1 FROM user_profile WHERE phone = rec.phone) THEN
                v_phone := rec.phone;
            END IF;

            INSERT INTO user_profile (account_id, full_name, phone, date_of_birth, address, is_verified, created_at, updated_at)
            VALUES (v_acc_id, rec.full_name, v_phone, rec.dob, rec.address, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
        END IF;

        UPDATE students SET user_id = v_acc_id, updated_at = CURRENT_TIMESTAMP WHERE id = rec.student_id;
    END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 3. Đồng bộ thông tin định danh Lead <-> Student <-> Account <-> UserProfile
-- ----------------------------------------------------------------------------
-- Trường hợp student 7547 có account.email = lead.email nhưng student.email bị lệch
UPDATE students s
SET email = a.email,
    updated_at = CURRENT_TIMESTAMP
FROM account a
JOIN leads l ON l.student_id IS NOT NULL
WHERE s.user_id = a.id
  AND s.lead_id = l.id
  AND lower(trim(a.email)) = lower(trim(l.email))
  AND lower(trim(s.email)) <> lower(trim(a.email))
  AND NOT EXISTS (SELECT 1 FROM students s2 WHERE lower(trim(s2.email)) = lower(trim(a.email)) AND s2.id <> s.id);

-- Đồng bộ lead.email và lead.full_name theo student
UPDATE leads l
SET email = s.email,
    full_name = s.full_name,
    updated_at = CURRENT_TIMESTAMP
FROM students s
WHERE s.lead_id = l.id
  AND (lower(trim(l.email)) <> lower(trim(s.email)) OR trim(l.full_name) <> trim(s.full_name));

-- Đồng bộ user_profile.full_name theo student
UPDATE user_profile up
SET full_name = s.full_name,
    updated_at = CURRENT_TIMESTAMP
FROM students s
WHERE s.user_id = up.account_id
  AND trim(up.full_name) <> trim(s.full_name);

-- ----------------------------------------------------------------------------
-- 4. Đồng bộ Invoices <-> Enrollments <-> Students
-- ----------------------------------------------------------------------------
-- Xóa các hóa đơn TUITION_PAYMENT ở trạng thái PAID nhưng mồ côi (không có student và không có enrollment)
DELETE FROM invoices i
WHERE i.type = 'TUITION_PAYMENT'
  AND i.status = 'PAID'
  AND i.student_id IS NULL
  AND NOT EXISTS (SELECT 1 FROM enrollments e WHERE e.invoice_id = i.invoice_id);

-- Gắn đúng student_id, lead_id, course_id cho invoice theo enrollment
UPDATE invoices i
SET student_id = e.student_id,
    lead_id = s.lead_id,
    course_id = e.course_id
FROM enrollments e
JOIN students s ON e.student_id = s.id
WHERE e.invoice_id = i.invoice_id
  AND (
      i.student_id IS DISTINCT FROM e.student_id
      OR i.lead_id IS DISTINCT FROM s.lead_id
      OR i.course_id IS DISTINCT FROM e.course_id
  );

-- Nếu enrollment đã ACTIVE hoặc COMPLETED thì invoice bắt buộc phải ở trạng thái PAID
UPDATE invoices i
SET status = 'PAID',
    payment_method = COALESCE(i.payment_method, 'BANK_TRANSFER'),
    paid_at = COALESCE(i.paid_at, e.enrolled_at, CURRENT_TIMESTAMP)
FROM enrollments e
WHERE e.invoice_id = i.invoice_id
  AND e.status IN ('ACTIVE', 'COMPLETED')
  AND i.status <> 'PAID';

-- Nếu invoice đã PAID mà enrollment đang PENDING -> kích hoạt ACTIVE (hoặc COMPLETED nếu khóa đã FINISHED)
UPDATE enrollments e
SET status = CASE WHEN c.status = 'FINISHED' THEN 'COMPLETED'::enrollment_status ELSE 'ACTIVE'::enrollment_status END,
    completed_at = CASE WHEN c.status = 'FINISHED' THEN COALESCE(e.completed_at, CURRENT_TIMESTAMP) ELSE e.completed_at END,
    updated_at = CURRENT_TIMESTAMP
FROM invoices i, course c
WHERE e.invoice_id = i.invoice_id
  AND e.course_id = c.id
  AND i.status = 'PAID'
  AND e.status = 'PENDING';

-- Nếu invoice đã CANCELLED mà enrollment đang PENDING -> chuyển TERMINATED
UPDATE enrollments e
SET status = 'TERMINATED'::enrollment_status,
    terminated_at = COALESCE(e.terminated_at, CURRENT_TIMESTAMP),
    termination_reason = COALESCE(e.termination_reason, 'Hóa đơn đã hủy'),
    updated_at = CURRENT_TIMESTAMP
FROM invoices i
WHERE e.invoice_id = i.invoice_id
  AND i.status = 'CANCELLED'
  AND e.status = 'PENDING';

-- ----------------------------------------------------------------------------
-- 5. Đồng bộ trạng thái Course & Enrollment & current_students
-- ----------------------------------------------------------------------------
-- Khóa học đã có học viên ghi danh không thể ở trạng thái DRAFT
UPDATE course c
SET status = CASE
        WHEN EXISTS (SELECT 1 FROM enrollments e WHERE e.course_id = c.id AND e.status = 'ACTIVE') THEN 'ONGOING'
        ELSE 'PUBLISHED'
    END,
    updated_at = CURRENT_TIMESTAMP
WHERE c.status = 'DRAFT'
  AND EXISTS (SELECT 1 FROM enrollments e WHERE e.course_id = c.id);

-- Khóa học đã FINISHED thì enrollment đang ACTIVE chuyển sang COMPLETED
UPDATE enrollments e
SET status = 'COMPLETED'::enrollment_status,
    completed_at = COALESCE(e.completed_at, CURRENT_TIMESTAMP),
    updated_at = CURRENT_TIMESTAMP
FROM course c
WHERE e.course_id = c.id
  AND c.status = 'FINISHED'
  AND e.status = 'ACTIVE';

-- Đồng bộ course.current_students theo đúng STUDENT_COUNT_STATUSES ('PENDING', 'ACTIVE', 'RESERVED', 'COMPLETED')
UPDATE course c
SET current_students = sub.cnt,
    updated_at = CURRENT_TIMESTAMP
FROM (
    SELECT c2.id AS course_id,
           COUNT(e.enrollment_id) FILTER (WHERE e.status IN ('PENDING', 'ACTIVE', 'RESERVED', 'COMPLETED')) AS cnt
    FROM course c2
    LEFT JOIN enrollments e ON e.course_id = c2.id
    GROUP BY c2.id
) sub
WHERE c.id = sub.course_id
  AND c.current_students <> sub.cnt;

-- ----------------------------------------------------------------------------
-- 6. Bổ sung các bản ghi lịch sử còn thiếu (academic_histories, status_logs)
-- ----------------------------------------------------------------------------
INSERT INTO academic_histories (student_id, lead_id, enrollment_id, course_id, created_at)
SELECT DISTINCT ON (s.id, s.lead_id)
       s.id, s.lead_id, e.enrollment_id, e.course_id, COALESCE(e.enrolled_at, s.created_at, CURRENT_TIMESTAMP)
FROM students s
JOIN enrollments e ON e.student_id = s.id
WHERE NOT EXISTS (
    SELECT 1 FROM academic_histories ah WHERE ah.student_id = s.id AND ah.lead_id = s.lead_id
)
ORDER BY s.id, s.lead_id, e.enrolled_at ASC;

INSERT INTO student_status_logs (student_id, old_status, new_status, reason, updated_by_type, updated_at)
SELECT s.id, NULL, s.status, 'Đồng bộ dữ liệu từ Lead -> Student', 'SYSTEM', COALESCE(s.created_at, CURRENT_TIMESTAMP)
FROM students s
WHERE NOT EXISTS (
    SELECT 1 FROM student_status_logs ssl WHERE ssl.student_id = s.id
);

INSERT INTO enrollment_status_logs (enrollment_id, old_status, new_status, reason, changed_at)
SELECT e.enrollment_id, NULL, e.status, 'Đồng bộ nhật ký trạng thái ghi danh', COALESCE(e.enrolled_at, CURRENT_TIMESTAMP)
FROM enrollments e
WHERE NOT EXISTS (
    SELECT 1 FROM enrollment_status_logs esl WHERE esl.enrollment_id = e.enrollment_id
);

COMMIT;
