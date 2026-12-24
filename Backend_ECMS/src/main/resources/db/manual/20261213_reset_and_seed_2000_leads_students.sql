-- ============================================================================
-- Reset toàn bộ Lead, Student, Invoice, Enrollment, Account(STUDENT) về ID = 1
-- và tạo lại 2.000 dữ liệu mẫu đồng bộ tương ứng với các khóa học (course)
-- Ngày: 2026-12-13
-- ============================================================================
BEGIN;

-- 1. Xóa các bản ghi phụ thuộc vào tài khoản STUDENT trước khi xóa account STUDENT
DELETE FROM request
WHERE requester_id IN (
    SELECT a.id FROM account a JOIN role r ON a.role_id = r.id WHERE r.code = 'STUDENT'
);

DELETE FROM auth_session
WHERE account_id IN (
    SELECT a.id FROM account a JOIN role r ON a.role_id = r.id WHERE r.code = 'STUDENT'
);

DELETE FROM notification_recipient
WHERE account_id IN (
    SELECT a.id FROM account a JOIN role r ON a.role_id = r.id WHERE r.code = 'STUDENT'
);

-- 2. Truncate toàn bộ bảng dữ liệu Lead / Student / Invoice / Enrollment & reset ID về 1
TRUNCATE TABLE
    attendance_records,
    enrollment_status_logs,
    issued_document,
    progress,
    quiz_attempt,
    enrollments,
    paid_invoice_email_outbox,
    payment_webhook_logs,
    invoices,
    academic_histories,
    guardians,
    student_status_logs,
    lead_assignment_logs,
    students,
    leads
RESTART IDENTITY CASCADE;

-- 3. Xóa toàn bộ account role STUDENT (giữ nguyên ADMIN, INSTRUCTOR, CONSULTANT...)
DELETE FROM user_profile
WHERE account_id IN (
    SELECT a.id FROM account a JOIN role r ON a.role_id = r.id WHERE r.code = 'STUDENT'
);

DELETE FROM account
WHERE id IN (
    SELECT a.id FROM account a JOIN role r ON a.role_id = r.id WHERE r.code = 'STUDENT'
);

-- Reset current_students của tất cả course về 0
UPDATE course SET current_students = 0;

-- 4. Sinh 2.000 bản ghi đồng bộ: Lead (1..2000) -> Student (1..2000) -> Account -> Invoice (1..2000) -> Enrollment (1..2000)
DO $$
DECLARE
    v_student_role_id BIGINT;
    v_default_hash TEXT := '$2a$10$YSdYaRDPhNKpD9Eizyp9iuiA9NQk36AcW0gaVaCPCnDBFGiv5g7AS';
    v_consultants BIGINT[] := ARRAY[7, 8, 9, 10, 11, 12];
    v_first_names TEXT[] := ARRAY['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương', 'Lý'];
    v_mid_names TEXT[] := ARRAY['Văn', 'Thị', 'Minh', 'Ngọc', 'Hoàng', 'Anh', 'Đức', 'Thanh', 'Quốc', 'Bảo', 'Thu', 'Hải', 'Phương', 'Gia', 'Tuấn', 'Khánh'];
    v_last_names TEXT[] := ARRAY['An', 'Bình', 'Châu', 'Dũng', 'Duy', 'Giang', 'Hà', 'Hải', 'Hiếu', 'Hùng', 'Huy', 'Khang', 'Khoa', 'Khôi', 'Lam', 'Linh', 'Long', 'Mai', 'Minh', 'Nam', 'Ngân', 'Nghĩa', 'Ngọc', 'Nhi', 'Nhung', 'Phong', 'Phúc', 'Phước', 'Quân', 'Quang', 'Quyên', 'Sơn', 'Tài', 'Tâm', 'Thảo', 'Thắng', 'Thành', 'Thiện', 'Thịnh', 'Thu', 'Thủy', 'Tiên', 'Toàn', 'Trang', 'Trí', 'Trinh', 'Trung', 'Tú', 'Tuấn', 'Tùng', 'Uyên', 'Vân', 'Việt', 'Vinh', 'Vũ', 'Vy', 'Yến'];

    v_course_ids BIGINT[];
    v_course_count INT;
    v_c_id BIGINT;
    c_rec RECORD;

    v_seq INT;
    v_full_name TEXT;
    v_email TEXT;
    v_phone TEXT;
    v_student_code TEXT;
    v_invoice_code TEXT;
    v_consultant_id BIGINT;
    v_consulted_at TIMESTAMP;
    v_converted_at TIMESTAMP;
    v_completed_at TIMESTAMP;
    v_lead_id BIGINT;
    v_account_id BIGINT;
    v_student_id BIGINT;
    v_invoice_id BIGINT;
    v_enrollment_id BIGINT;
    v_score NUMERIC(5,2);
    v_pay_method payment_method;
    v_inv_status invoice_status;
    v_enr_status enrollment_status;
    v_interactions JSONB;
BEGIN
    SELECT id INTO v_student_role_id FROM role WHERE code = 'STUDENT' LIMIT 1;

    -- Chỉ lấy các khóa học có id từ 1001 đến 1100
    SELECT array_agg(id ORDER BY id ASC)
    INTO v_course_ids
    FROM course
    WHERE deleted_at IS NULL
      AND id BETWEEN 1001 AND 1100;

    v_course_count := array_length(v_course_ids, 1);

    FOR v_seq IN 1..2000 LOOP
        -- Phân bổ đều 2.000 học viên vào 100 khóa học 1001..1100 (20 HV/khóa)
        v_c_id := v_course_ids[1 + ((v_seq - 1) % v_course_count)];

        SELECT id, price, status, start_date, end_date, created_at
        INTO c_rec
        FROM course
        WHERE id = v_c_id;

        v_full_name :=
            v_first_names[1 + (v_seq % array_length(v_first_names, 1))] || ' ' ||
            v_mid_names[1 + ((v_seq * 3) % array_length(v_mid_names, 1))] || ' ' ||
            v_last_names[1 + ((v_seq * 7) % array_length(v_last_names, 1))];

        v_email := 'hv.2026.' || lpad(v_seq::text, 4, '0') || '@ecms.local';
        v_phone := '089' || lpad(v_seq::text, 7, '0');
        v_student_code := 'STD202612' || lpad(v_seq::text, 4, '0');
        v_invoice_code := 'INV-202612-' || lpad(v_seq::text, 5, '0');
        v_consultant_id := v_consultants[1 + (v_seq % array_length(v_consultants, 1))];

        v_consulted_at := COALESCE(c_rec.start_date::timestamp - interval '5 days', c_rec.created_at + interval '2 days');
        v_converted_at := v_consulted_at + interval '1 hour';
        v_completed_at := COALESCE(c_rec.end_date::timestamp + interval '17 hours', v_converted_at + interval '60 days');

        v_interactions := jsonb_build_array(
            jsonb_build_object(
                'id', 1,
                'leadId', NULL,
                'interactionType', 'CALL',
                'result', 'INTERESTED',
                'notes', 'Đã tư vấn lộ trình khóa học và chốt đăng ký',
                'createdAt', to_char(v_consulted_at, 'YYYY-MM-DD"T"HH24:MI:SS')
            )
        );

        -- 1. Tạo Lead (id bắt đầu từ 1)
        INSERT INTO leads (
            full_name, email, phone, course_id, status,
            consulted_at, converted_at, source_name, channel_type,
            assigned_consultant_id, claimed_at, interactions, registration_count,
            created_at, updated_at
        )
        VALUES (
            v_full_name, v_email, v_phone, c_rec.id, 'CONSULTED',
            v_consulted_at, v_converted_at, 'Website - Tư vấn', 'ONLINE',
            v_consultant_id, v_consulted_at - interval '2 hours', v_interactions, 1,
            v_consulted_at - interval '3 hours', v_converted_at
        )
        RETURNING id INTO v_lead_id;

        -- 2. Tạo Account (STUDENT) & UserProfile
        INSERT INTO account (
            email, password_hash, provider, role_id, email_verified_at,
            is_active, is_locked, created_at, updated_at
        )
        VALUES (
            v_email, v_default_hash, 'LOCAL'::auth_provider, v_student_role_id, v_converted_at,
            true, false, v_converted_at, v_converted_at
        )
        RETURNING id INTO v_account_id;

        INSERT INTO user_profile (
            account_id, full_name, phone, is_verified, created_at, updated_at
        )
        VALUES (
            v_account_id, v_full_name, v_phone, true, v_converted_at, v_converted_at
        );

        -- 3. Tạo Student (id bắt đầu từ 1) & liên kết ngược lại Lead
        INSERT INTO students (
            student_code, lead_id, user_id, full_name, email, phone,
            status, created_at, updated_at
        )
        VALUES (
            v_student_code, v_lead_id, v_account_id, v_full_name, v_email, v_phone,
            'ACTIVE', v_converted_at, v_converted_at
        )
        RETURNING id INTO v_student_id;

        UPDATE leads SET student_id = v_student_id WHERE id = v_lead_id;

        -- 4. Xác định trạng thái Invoice & Enrollment đồng bộ theo trạng thái Course
        v_pay_method := CASE WHEN v_seq % 2 = 0 THEN 'BANK_TRANSFER'::payment_method ELSE 'CASH'::payment_method END;

        IF c_rec.status = 'FINISHED' THEN
            v_inv_status := 'PAID'::invoice_status;
            v_enr_status := 'COMPLETED'::enrollment_status;
            v_score := 550 + ((v_seq * 17) % 390);
        ELSIF c_rec.status = 'ONGOING' THEN
            v_inv_status := 'PAID'::invoice_status;
            v_enr_status := 'ACTIVE'::enrollment_status;
            v_score := NULL;
        ELSE
            -- PUBLISHED
            IF v_seq % 10 = 0 THEN
                v_inv_status := 'PENDING'::invoice_status;
                v_enr_status := 'PENDING'::enrollment_status;
            ELSE
                v_inv_status := 'PAID'::invoice_status;
                v_enr_status := 'ACTIVE'::enrollment_status;
            END IF;
            v_score := NULL;
        END IF;

        -- 5. Tạo Invoice (invoice_id bắt đầu từ 1)
        INSERT INTO invoices (
            invoice_code, type, student_id, lead_id, course_id, amount,
            status, created_at, due_at, payment_method, paid_at,
            confirmed_by, created_by, payer_name, payer_email, payer_phone
        )
        VALUES (
            v_invoice_code, 'TUITION_PAYMENT'::invoice_type, v_student_id, v_lead_id, c_rec.id, c_rec.price,
            v_inv_status,
            v_converted_at,
            CASE WHEN v_inv_status = 'PENDING' THEN GREATEST(CURRENT_TIMESTAMP, v_converted_at) + interval '7 days' ELSE v_converted_at + interval '7 days' END,
            CASE WHEN v_inv_status = 'PAID' THEN v_pay_method ELSE NULL END,
            CASE WHEN v_inv_status = 'PAID' THEN v_converted_at ELSE NULL END,
            CASE WHEN v_inv_status = 'PAID' THEN 1 ELSE NULL END,
            v_consultant_id, v_full_name, v_email, v_phone
        )
        RETURNING invoice_id INTO v_invoice_id;

        -- 6. Tạo Enrollment (enrollment_id bắt đầu từ 1)
        INSERT INTO enrollments (
            student_id, course_id, invoice_id, status,
            enrolled_at, enrolled_by, updated_at, updated_by,
            final_score, score_recorded_at, score_recorded_by,
            completed_at, completed_by, completion_result
        )
        VALUES (
            v_student_id, c_rec.id, v_invoice_id, v_enr_status,
            v_converted_at, 1,
            CASE WHEN v_enr_status = 'COMPLETED' THEN v_completed_at ELSE v_converted_at END,
            1,
            v_score,
            CASE WHEN v_enr_status = 'COMPLETED' THEN v_completed_at ELSE NULL END,
            CASE WHEN v_enr_status = 'COMPLETED' THEN 1 ELSE NULL END,
            CASE WHEN v_enr_status = 'COMPLETED' THEN v_completed_at ELSE NULL END,
            CASE WHEN v_enr_status = 'COMPLETED' THEN 1 ELSE NULL END,
            CASE WHEN v_enr_status = 'COMPLETED' THEN 'PASSED' ELSE NULL END
        )
        RETURNING enrollment_id INTO v_enrollment_id;

        -- 7. Tạo AcademicHistory & Status Logs
        INSERT INTO academic_histories (
            student_id, lead_id, enrollment_id, course_id, final_grade, created_at
        )
        VALUES (
            v_student_id, v_lead_id, v_enrollment_id, c_rec.id, v_score, v_converted_at
        );

        INSERT INTO student_status_logs (
            student_id, old_status, new_status, reason, enrollment_id, updated_by, updated_by_type, updated_at
        )
        VALUES (
            v_student_id, NULL, 'ACTIVE', 'Chuyển đổi từ Lead sang Student', v_enrollment_id, 1, 'SYSTEM', v_converted_at
        );

        INSERT INTO enrollment_status_logs (
            enrollment_id, old_status, new_status, reason, changed_by, changed_at
        )
        VALUES (
            v_enrollment_id, NULL, v_enr_status, 'Khởi tạo ghi danh đồng bộ', 1,
            CASE WHEN v_enr_status = 'COMPLETED' THEN v_completed_at ELSE v_converted_at END
        );
    END LOOP;
END $$;

-- 5. Cập nhật lại course.current_students chính xác theo enrollments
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
WHERE c.id = sub.course_id;

COMMIT;
