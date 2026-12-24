package com.ecms_web_application.OC01.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Tự động chuẩn hóa student_code cũ (2 chữ số cuối -> 4 chữ số cuối: STDyyyyMM00xx) khi khởi động.
 * Mặc định tắt sau khi đã migrate xong dữ liệu cũ; bật lại qua app.migration.student-code.enabled=true nếu cần.
 */
@Component
@ConditionalOnProperty(name = "app.migration.student-code.enabled", havingValue = "true")
@RequiredArgsConstructor
@Slf4j
public class StudentCodeMigrationRunner implements ApplicationRunner {

    private final JdbcTemplate jdbcTemplate;

    @Override
    public void run(ApplicationArguments args) {
        try {
            int updated = jdbcTemplate.update(
                    "UPDATE students " +
                    "SET student_code = LEFT(student_code, 9) || '00' || RIGHT(student_code, 2) " +
                    "WHERE student_code ~ '^STD[0-9]{8}$'"
            );
            if (updated > 0) {
                log.info("[StudentCodeMigration] Đã chuẩn hóa {} mã học viên cũ sang định dạng STDyyyyMMxxxx", updated);
            }
        } catch (Exception ex) {
            log.warn("[StudentCodeMigration] Bỏ qua chuẩn hóa student_code: {}", ex.getMessage());
        }
    }
}
