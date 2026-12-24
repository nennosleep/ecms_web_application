package com.ecms_web_application.OC01.dto.response.course;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Số lượng khóa học theo danh mục — dùng cho badge ở bộ lọc trang danh mục.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class CategoryCourseCountResponse {
    private Long categoryId;
    private String categoryName;
    private long count;
}
