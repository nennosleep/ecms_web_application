-- ============================================================================
-- Tạo dữ liệu đồng bộ Lead -> Student -> Account -> Invoice -> Enrollment
-- cho 100 khóa học mới (course.id từ 1001 đến 1100) theo đúng current_students
-- Ngày: 2026-12-13
-- ============================================================================
BEGIN;

DO $$
DECLARE
    v_student_role_id BIGINT;
    v_default_hash TEXT := '$2a$10$YSdYaRDPhNKpD9Eizyp9iuiA9NQk36AcW0gaVaCPCnDBFGiv5g7AS';
    v_consultants BIGINT[] := ARRAY[7, 8, 9, 10, 11, 12];
    v_first_names TEXT[] := ARRAY['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương', 'Lý'];
    v_mid_names TEXT[] := ARRAY['Văn', 'Thị', 'Minh', 'Ngọc', 'Hoàng', 'Anh', 'Đức', 'Thanh', 'Quốc', 'Bảo', 'Thu', 'Hải', 'Phương', 'Gia', 'Tuấn', 'Khánh'];
    v_last_names TEXT[] := ARRAY['An', 'Bình', 'Châu', 'Dũng', 'Duy', 'Giang', 'Hà', 'Hải', 'Hiếu', 'Hùng', 'Huy', 'Khang', 'Khoa', 'Khôi', 'Lam', 'Linh', 'Long', 'Mai', 'Minh', 'Nam', 'Ngân', 'Nghĩa', 'Ngọc', 'Nhi', 'Nhung', 'Phong', 'Phúc', 'Phước', 'Quân', 'Quang', 'Quyên', 'Sơn', 'Tài', 'Tâm', 'Thảo', 'Thắng', 'Thành', 'Thiện', 'Thịnh', 'Thu', 'Thủy', 'Tiên', 'Toàn', 'Trang', 'Trí', 'Trinh', 'Trung', 'Tú', 'Tuấn', 'Tùng', 'Uyên', 'Vân', 'Việt', 'Vinh', 'Vũ', 'Vy', 'Yến'];

    c_rec RECORD;
    i INT;
    v_seq INT := 0;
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
    v_interactions JSONB;
BEGIN
    SELECT id INTO v_student_role_id FROM role WHERE code = 'STUDENT' LIMIT 1;

    FOR c_rec IN
        SELECT id, price, current_students, start_date, end_date, created_at
        FROM course
        WHERE id BETWEEN 1001 AND 1100
          AND current_students > 0
          AND NOT EXISTS (SELECT 1 FROM enrollments e WHERE e.course_id = course.id)
        ORDER BY id
    LOOP
        FOR i IN 1..c_rec.current_students LOOP
            v_seq := v_seq + 1;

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

            -- 1. Tạo Lead (CONSULTED)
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

            -- 3. Tạo Student & liên kết ngược lại Lead
            INSERT INTO students (
                student_code, lead_id, user_id, full_name, email, phone,
                status, created_at, updated_at
            )
            VALUES (
                v_student_code, v_lead_id, v_account_id, v_full_name, v_email, v_phone,
                'ACTIVE', v_converted_at, v_converted_at
            )
            RETURNING id INTO v_student_id;

            UPDATE leads
            SET student_id = v_student_id
            WHERE id = v_lead_id;

            -- 4. Tạo Invoice (PAID)
            v_pay_method := CASE WHEN v_seq % 2 = 0 THEN 'BANK_TRANSFER'::payment_method ELSE 'CASH'::payment_method END;

            INSERT INTO invoices (
                invoice_code, type, student_id, lead_id, course_id, amount,
                status, created_at, due_at, payment_method, paid_at,
                confirmed_by, created_by, payer_name, payer_email, payer_phone
            )
            VALUES (
                v_invoice_code, 'TUITION_PAYMENT'::invoice_type, v_student_id, v_lead_id, c_rec.id, c_rec.price,
                'PAID'::invoice_status, v_converted_at, v_converted_at + interval '7 days', v_pay_method, v_converted_at,
                1, v_consultant_id, v_full_name, v_email, v_phone
            )
            RETURNING invoice_id INTO v_invoice_id;

            -- 5. Tạo Enrollment (COMPLETED vì khóa học 1001-1100 đang FINISHED)
            v_score := 550 + ((v_seq * 17) % 390); -- điểm từ 550 đến 939

            INSERT INTO enrollments (
                student_id, course_id, invoice_id, status,
                enrolled_at, enrolled_by, updated_at, updated_by,
                final_score, score_recorded_at, score_recorded_by,
                completed_at, completed_by, completion_result
            )
            VALUES (
                v_student_id, c_rec.id, v_invoice_id, 'COMPLETED'::enrollment_status,
                v_converted_at, 1, v_completed_at, 1,
                v_score, v_completed_at, 1,
                v_completed_at, 1, 'PASSED'
            )
            RETURNING enrollment_id INTO v_enrollment_id;

            -- 6. Tạo AcademicHistory & Status Logs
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
                v_student_id, NULL, 'ACTIVE', 'Chuyển đổi từ Lead và hoàn tất ghi danh', v_enrollment_id, 1, 'SYSTEM', v_converted_at
            );

            INSERT INTO enrollment_status_logs (
                enrollment_id, old_status, new_status, reason, changed_by, changed_at
            )
            VALUES (
                v_enrollment_id, NULL, 'COMPLETED', 'Hoàn thành khóa học', 1, v_completed_at
            );
        END LOOP;
    END LOOP;
END $$;

COMMIT;
