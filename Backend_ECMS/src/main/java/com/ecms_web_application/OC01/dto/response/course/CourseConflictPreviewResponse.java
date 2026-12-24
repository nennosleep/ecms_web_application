package com.ecms_web_application.OC01.dto.response.course;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CourseConflictPreviewResponse {
    private boolean hasConflicts;
    private int conflictCount;
    private List<CourseConflictDetail> conflicts;
}