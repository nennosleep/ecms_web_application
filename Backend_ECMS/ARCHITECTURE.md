# Backend_ECMS — Quy ước kiến trúc Modular Monolith

## 1. Cấu trúc tổng thể của Workspace
- `Backend_ECMS/` — Spring Boot backend (package gốc `com.ecms_web_application.OC01`)
- `Frontend_ECMS_Admin/` — React + Vite portal cho Admin / Nhân viên / Giảng viên
- `Frontend_ECMS_Studying/` — React + Vite portal cho Học viên
- `AI_Face_Recognize/` — Python service nhận diện khuôn mặt

## 2. Cấu trúc Modular Monolith trong `Backend_ECMS`
Code legacy hiện tại nằm theo các tầng (`controller/`, `service/`, `repository/`, `entity/`, `dto/`).
**Tất cả các module mới hoặc module được tách dần** sẽ đặt trong:

```text
com.ecms_web_application.OC01
├── config/, exception/, generic/, event/   # Hạ tầng dùng chung (Shared Kernel)
└── modules/
    └── <ten_module>/                       # Ví dụ: modules/faceattendance
        ├── <Module>Controller.java         # REST API entry point
        ├── <Module>Service.java            # Public API của module (interface hoặc service chính)
        ├── internal/                       # (Tùy chọn) Implementation, repository, helper nội bộ
        ├── entity/                         # Entity thuộc sở hữu của module
        └── dto/                            # Request / Response DTO của module
```

## 3. Quy tắc ranh giới giữa các Module
1. **Không gọi chéo Repository:** Module `A` tuyệt đối không inject `Repository` của Module `B` hoặc truy cập trực tiếp bảng dữ liệu của Module `B`.
2. **Giao tiếp qua Public API hoặc Event:**
   - Đồng bộ: Module `A` chỉ gọi qua `Service` công khai của Module `B`.
   - Bất đồng bộ / giảm coupling: Bắn Spring `ApplicationEvent` (đặt tại `event/` hoặc `modules/<ten_module>/event/`).
3. **Không sửa ồ ạt code cũ:** Giữ nguyên các package legacy đang chạy ổn; chỉ chuyển dần sang `modules/<ten_module>` khi có nhu cầu refactor hoặc phát triển tính năng mới.
