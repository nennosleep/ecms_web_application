export const API_ENDPOINT = {
  // ══════════════════════════════════════════════════════════════
  // AUTH
  // ══════════════════════════════════════════════════════════════
  AUTH_LOGIN: '/api/auth/login',
  AUTH_LOGOUT: '/api/auth/logout',
  AUTH_REFRESH_TOKEN: '/api/auth/refresh-token',
  AUTH_ME: '/api/auth/me',
  AUTH_CHANGE_PASSWORD: '/api/auth/change-password',
  AUTH_FORGOT_PASSWORD: '/api/auth/forgot-password',
  AUTH_VERIFY_OTP: '/api/auth/verify-otp',
  AUTH_RESET_PASSWORD: '/api/auth/reset-password',

  // ══════════════════════════════════════════════════════════════
  // COURSES
  // ══════════════════════════════════════════════════════════════
 // ══════════════════════════════════════════════════════════════
  COURSES: '/api/courses',
COURSE_CONFLICT_PREVIEW: (id: number) => `/api/courses/${id}/conflict-preview`,
  COURSE_DETAIL: (id: number) => `/api/courses/${id}`,
  COURSE_OFFLINE_INFO: (id: number) => `/api/courses/${id}/offline-info`,
  COURSE_SUBMIT_REVIEW: (id: number) => `/api/courses/${id}/submit-review`,
  COURSE_WITHDRAW_REVIEW: (id: number) => `/api/courses/${id}/withdraw-review`,
  COURSE_REVIEW: (id: number) => `/api/courses/${id}/review`,
  COURSE_ARCHIVE: (id: number) => `/api/courses/${id}/archive`,
  COURSE_CANCEL: (id: number) => `/api/courses/${id}/cancel`,
  COURSE_COPY: (id: number) => `/api/courses/${id}/copy`,
  COURSE_HARD_DELETE: (id: number) => `/api/courses/${id}/hard`,
  COURSE_CHANGE_TEACHER: (id: number) => `/api/courses/${id}/teacher`,
  COURSE_FINALIZE_SCHEDULE: (id: number) => `/api/courses/${id}/finalize-schedule`,
  // ══════════════════════════════════════════════════════════════
  // RESOURCES
  // ══════════════════════════════════════════════════════════════
  RESOURCES: (courseId: number) => `/api/courses/${courseId}/resources`,
  RESOURCE_TREE: (courseId: number) => `/api/courses/${courseId}/resources/tree`,
  RESOURCE_DETAIL: (courseId: number, id: number) =>
    `/api/courses/${courseId}/resources/${id}`,
  RESOURCE_REORDER: (courseId: number) => `/api/courses/${courseId}/resources/reorder`,

  // ══════════════════════════════════════════════════════════════
  // SESSIONS
  // ══════════════════════════════════════════════════════════════
  SESSIONS: (courseId: number) => `/api/courses/${courseId}/sessions`,
  SESSION_DETAIL: (courseId: number, id: number) =>
    `/api/courses/${courseId}/sessions/${id}`,
  SESSION_CANCEL: (courseId: number, id: number) =>
    `/api/courses/${courseId}/sessions/${id}/cancel`,
  SESSION_TEACHER: (courseId: number, id: number) =>
    `/api/courses/${courseId}/sessions/${id}/teacher`,
  SESSION_GENERATE: (courseId: number) =>
    `/api/courses/${courseId}/sessions/generate`,
  SESSION_DONE: (courseId: number, id: number) =>
    `/api/courses/${courseId}/sessions/${id}/done`,
  SESSION_SUBSTITUTE_TEACHER: (courseId: number, id: number) =>
    `/api/courses/${courseId}/sessions/${id}/substitute-teacher`,
  SESSION_ASSISTANT: (courseId: number, id: number) =>
    `/api/courses/${courseId}/sessions/${id}/assistant`,
SESSION_MY_SCHEDULE: '/api/sessions/my-schedule',
  // ══════════════════════════════════════════════════════════════
  // QUESTIONS
  // ══════════════════════════════════════════════════════════════
// ══════════════════════════════════════════════════════════════
  // QUESTIONS
  // ══════════════════════════════════════════════════════════════
  QUESTIONS: (courseId: number) => `/api/courses/${courseId}/questions`,
  QUESTIONS_BY_LECTURER: (courseId: number) =>
    `/api/courses/${courseId}/questions/by-lecturer`,
  QUESTION_DETAIL: (courseId: number, id: number) =>
    `/api/courses/${courseId}/questions/${id}`,
  QUESTIONS_IMPORT: (courseId: number) => `/api/courses/${courseId}/questions/import`,
  QUESTIONS_IMPORT_TEMPLATE: (courseId: number) =>
    `/api/courses/${courseId}/questions/import-template`,

  // ══════════════════════════════════════════════════════════════
  // QUIZZES
  // ══════════════════════════════════════════════════════════════
  QUIZZES: (courseId: number) => `/api/courses/${courseId}/quizzes`,
  QUIZ_DETAIL: (courseId: number, id: number) =>
    `/api/courses/${courseId}/quizzes/${id}`,
  QUIZ_START: (courseId: number, id: number) =>
    `/api/courses/${courseId}/quizzes/${id}/start`,
  QUIZ_SUBMIT: (courseId: number, id: number) =>
    `/api/courses/${courseId}/quizzes/${id}/submit`,
  QUIZ_ATTEMPTS: (courseId: number, id: number) =>
    `/api/courses/${courseId}/quizzes/${id}/attempts`,
  QUIZ_ATTEMPT_DETAIL: (courseId: number, id: number, attemptId: number) =>
    `/api/courses/${courseId}/quizzes/${id}/attempts/${attemptId}`,


// ===== CERTIFICATE TYPES (LOẠI CHỨNG CHỈ) =====
  CERTIFICATE_TYPES: '/api/certificate-types',
  CERTIFICATE_TYPES_ACTIVE: '/api/certificate-types/active',
  CERTIFICATE_TYPE_DETAIL: (id: number) => `/api/certificate-types/${id}`,
  CERTIFICATE_TYPE_STATUS: (id: number) => `/api/certificate-types/${id}/status`,

  // ===== ISSUED DOCUMENTS (VĂN BẰNG & BẢNG ĐIỂM ĐÃ CẤP) =====
  ISSUED_DOCUMENTS: '/api/issued-documents',
  ISSUED_DOCUMENT_SCORE_TEMPLATE: (courseId: number) =>
    `/api/issued-documents/courses/${courseId}/score-template`,
  ISSUED_DOCUMENT_IMPORT_SCORES: (courseId: number) =>
    `/api/issued-documents/courses/${courseId}/import-scores`,
  ISSUED_DOCUMENT_DRAFT: '/api/issued-documents/draft',
  ISSUED_DOCUMENT_DRAFT_DETAIL: (id: number) => `/api/issued-documents/${id}/draft`,
  ISSUED_DOCUMENT_SUBMIT_APPROVAL: (id: number) => `/api/issued-documents/${id}/submit-approval`,
  ISSUED_DOCUMENTS_SUBMIT_COURSE_APPROVAL: (courseId: number) =>
    `/api/issued-documents/courses/${courseId}/submit-approval`,
  ISSUED_DOCUMENT_PUBLISH: (id: number) => `/api/issued-documents/${id}/publish`,
  ISSUED_DOCUMENT_REVOKE: (id: number) => `/api/issued-documents/${id}/revoke`,
  ISSUED_DOCUMENT_DETAIL: (id: number) => `/api/issued-documents/${id}`,
  ISSUED_DOCUMENT_PREVIEW: (id: number) => `/api/issued-documents/${id}/preview`,
  ISSUED_DOCUMENT_DOWNLOAD: (id: number) => `/api/issued-documents/${id}/download`,
  ISSUED_DOCUMENTS_BY_COURSE: (courseId: number) => `/api/issued-documents/courses/${courseId}`,
  ISSUED_DOCUMENTS_BULK_COURSE: (courseId: number) => `/api/issued-documents/courses/${courseId}/issue-bulk`,
  ISSUED_DOCUMENTS_BY_STUDENT: (studentId: number) => `/api/issued-documents/students/${studentId}`,
  ISSUED_DOCUMENTS_MY: '/api/issued-documents/my',
  ISSUED_DOCUMENT_PUBLIC_VERIFY: (verificationCode: string) =>
    `/api/issued-documents/public/verify/${verificationCode}`,

  // ══════════════════════════════════════════════════════════════
  // CATEGORIES
  // ══════════════════════════════════════════════════════════════
  CATEGORIES: '/api/categories',
  CATEGORY_DETAIL: (id: number) => `/api/categories/${id}`,
  CATEGORY_TREE: '/api/categories/tree',
  CATEGORY_TREE_ROOT: (rootId: number) => `/api/categories/tree/${rootId}`,
  CATEGORY_TREE_FROM_ROOT: (rootId: number) => `/api/categories/tree/${rootId}`,
  CATEGORY_ROOTS: '/api/categories/roots',
  CATEGORY_CHILDREN: (parentId: number) => `/api/categories/${parentId}/children`,

  // ══════════════════════════════════════════════════════════════
  // ROOMS
  // ══════════════════════════════════════════════════════════════
  ROOMS: '/api/rooms',
  ROOMS_ACTIVE: '/api/rooms/active',
  ROOM_DETAIL: (id: number) => `/api/rooms/${id}`,
  ROOM_AVAILABILITY: (id: number) => `/api/rooms/${id}/availability`,

  // ══════════════════════════════════════════════════════════════
  // PROGRESS
  // ══════════════════════════════════════════════════════════════
  PROGRESS_MY_COURSES: '/api/progress/my-courses',
  PROGRESS_COURSE: (courseId: number) => `/api/progress/courses/${courseId}`,
  PROGRESS_RESOURCES: (courseId: number) =>
    `/api/progress/courses/${courseId}/resources`,
  PROGRESS_UPDATE_RESOURCE: (resourceId: number) =>
    `/api/progress/resources/${resourceId}`,
  PROGRESS_COMPLETE_RESOURCE: (resourceId: number) =>
    `/api/progress/resources/${resourceId}/complete`,

  // ══════════════════════════════════════════════════════════════
  // INSTRUCTORS
  // ══════════════════════════════════════════════════════════════
  MY_SPECIALIZATIONS: '/api/instructors/me/specializations',
  MY_SPECIALIZATION_DETAIL: (categoryId: number) =>
    `/api/instructors/me/specializations/${categoryId}`,
  MY_SPECIALIZATION_PRIMARY: (categoryId: number) =>
    `/api/instructors/me/specializations/${categoryId}/primary`,
  MY_SPECIALIZATION_CLEAR_PRIMARY: '/api/instructors/me/specializations/primary',
  INSTRUCTOR_SPECIALIZATIONS: (accountId: number) =>
    `/api/instructors/${accountId}/specializations`,
  INSTRUCTOR_SPECIALIZATION_PRIMARY: (accountId: number) =>
    `/api/instructors/${accountId}/specializations/primary`,
  INSTRUCTOR_SPECIALIZATION_DETAIL: (accountId: number, categoryId: number) =>
    `/api/instructors/${accountId}/specializations/${categoryId}`,
  SPECIALIZATIONS_BY_CATEGORY: (categoryId: number) =>
    `/api/instructors/category/${categoryId}/specializations`,

  // ══════════════════════════════════════════════════════════════
  // RBAC
  // ══════════════════════════════════════════════════════════════
  // Roles
  RBAC_ROLES: '/api/rbac/roles',
  RBAC_ROLE_DETAIL: (id: number) => `/api/rbac/roles/${id}`,
  RBAC_ROLE_ACCOUNTS: (roleId: number) => `/api/rbac/roles/${roleId}/accounts`,

  // Permissions
  RBAC_PERMISSIONS: '/api/rbac/permissions',
  RBAC_PERMISSION_DETAIL: (id: number) => `/api/rbac/permissions/${id}`,
  RBAC_PERMISSIONS_ALL: '/api/rbac/permissions/all',
  RBAC_PERMISSIONS_MODULES: '/api/rbac/permissions/modules',
  RBAC_PERMISSIONS_SYNC: '/api/rbac/permissions/sync',

  // Role ↔ Permission
  RBAC_ROLE_PERMISSIONS: (roleId: number) => `/api/rbac/roles/${roleId}/permissions`,
  RBAC_ROLE_PERMISSIONS_BATCH: (roleId: number) => `/api/rbac/roles/${roleId}/permissions/batch`,
  RBAC_ROLE_PERMISSIONS_SYNC: (roleId: number) => `/api/rbac/roles/${roleId}/permissions/sync`,
  RBAC_ROLE_PERMISSION_DETAIL: (roleId: number, permissionId: number) =>
    `/api/rbac/roles/${roleId}/permissions/${permissionId}`,
  RBAC_ROLE_PERMISSION_ACTIVATE: (roleId: number, permissionId: number) =>
    `/api/rbac/roles/${roleId}/permissions/${permissionId}/activate`,
  RBAC_ROLE_PERMISSION_DEACTIVATE: (roleId: number, permissionId: number) =>
    `/api/rbac/roles/${roleId}/permissions/${permissionId}/deactivate`,

  // Accounts
  RBAC_ACCOUNTS: '/api/rbac/accounts',
  RBAC_ACCOUNT_DETAIL: (id: number) => `/api/rbac/accounts/${id}`,
  RBAC_ACCOUNT_ROLES: (id: number) => `/api/rbac/accounts/${id}/roles`,
  RBAC_ACCOUNT_ROLE: (id: number) => `/api/rbac/accounts/${id}/role`,
  RBAC_ACCOUNTS_TEACHERS: '/api/rbac/accounts/teachers',
  RBAC_ACCOUNT_LOCK: (id: number) => `/api/rbac/accounts/${id}/lock`,
  RBAC_ACCOUNT_RESET_PASSWORD: (id: number) => `/api/rbac/accounts/${id}/reset-password`,

  // ══════════════════════════════════════════════════════════════
  // REQUEST — workflow xin duyệt/hủy cho mọi loại entity
  // ══════════════════════════════════════════════════════════════
  REQUESTS: '/api/requests',
  REQUEST_DETAIL: (id: number) => `/api/requests/${id}`,
  REQUEST_REVIEW: (id: number) => `/api/requests/${id}/review`,
  REQUEST_CANCEL: (id: number) => `/api/requests/${id}/cancel`,
  REQUEST_REVOKE: (id: number) => `/api/requests/${id}/revoke`,
  // 🆕 Preview conflict cho COURSE_REVIEW trước khi duyệt
  REQUEST_COURSE_CONFLICTS: (id: number) => `/api/requests/${id}/course-conflicts`,

  // ══════════════════════════════════════════════════════════════
  // AUDIT
  // ══════════════════════════════════════════════════════════════
  AUDIT_LOGS: '/api/audit-logs',

  // ══════════════════════════════════════════════════════════════
  // FILES
  // ══════════════════════════════════════════════════════════════
  FILES_UPLOAD: '/api/files/upload',

  // ══════════════════════════════════════════════════════════════
  // NOTIFICATIONS
  // ══════════════════════════════════════════════════════════════
  NOTIFICATIONS: '/api/notifications',
  NOTIFICATION_DETAIL: (id: number) => `/api/notifications/${id}`,
  NOTIFICATIONS_UNREAD_COUNT: '/api/notifications/unread-count',
  NOTIFICATION_MARK_READ: (id: number) => `/api/notifications/${id}/read`,
  NOTIFICATION_MARK_ALL_READ: '/api/notifications/read-all',
  NOTIFICATION_DELETE: (id: number) => `/api/notifications/${id}`,
  NOTIFICATION_DELETE_ALL: '/api/notifications',

  // ══════════════════════════════════════════════════════════════
  // CHAT
  // ══════════════════════════════════════════════════════════════
  CHAT_CONVERSATIONS: '/api/chat/conversations',
  CHAT_CONVERSATION_DETAIL: (id: number) => `/api/chat/conversations/${id}`,
  CHAT_MESSAGES: (id: number) => `/api/chat/conversations/${id}/messages`,
  CHAT_MARK_READ: (id: number) => `/api/chat/conversations/${id}/read`,
  CHAT_MESSAGE_DETAIL: (id: number) => `/api/chat/messages/${id}`,
  CHAT_USERS_SEARCH: '/api/chat/users/search',

  // ══════════════════════════════════════════════════════════════
  // LEADS
  // ══════════════════════════════════════════════════════════════
  LEADS: '/api/leads',
  LEAD_DETAIL: (id: number) => `/api/leads/${id}`,
  LEAD_FULL_DETAIL: (id: number) => `/api/leads/${id}/detail`,
  LEAD_ASSIGN: (id: number) => `/api/leads/${id}/assign`,
  LEAD_INTERACTIONS: (id: number) => `/api/leads/${id}/interactions`,
  LEAD_PLACEMENT_TESTS: (id: number) => `/api/leads/${id}/placement-tests`,
  LEAD_AI_INSIGHTS: (id: number) => `/api/leads/${id}/ai-insights`,
  LEAD_IMPORT: '/api/leads/import',
  LEAD_IMPORT_TEMPLATE: '/api/leads/import-template',

  // ══════════════════════════════════════════════════════════════
  // STUDENTS
  // ══════════════════════════════════════════════════════════════
  STUDENTS: '/api/students',
  STUDENT_DETAIL: (id: number) => `/api/students/${id}`,
  STUDENT_FULL_DETAIL: (id: number) => `/api/students/${id}/detail`,
  STUDENT_BY_CODE: (code: string) => `/api/students/code/${code}`,
  STUDENT_CONVERT_LEAD: '/api/students/convert-lead',
  STUDENT_STATUS: (id: number) => `/api/students/${id}/status`,
  STUDENT_LOCK_ACCOUNT: (id: number) => `/api/students/${id}/lock-account`,
  STUDENT_GUARDIANS: (id: number) => `/api/students/${id}/guardians`,
  STUDENT_GUARDIAN_DETAIL: (id: number, guardianId: number) => `/api/students/${id}/guardians/${guardianId}`,
  STUDENT_ACADEMIC_HISTORIES: (id: number) => `/api/students/${id}/academic-histories`,
  STUDENT_NOTIFY_GUARDIANS: (id: number) => `/api/students/${id}/notify-guardians`,
  STUDENT_NOTIFY_BULK: '/api/students/notify-bulk',

  // TUITION & ENROLLMENT
  TUITION_INVOICES: '/api/tuition/invoices',
  TUITION_INVOICE_STATS: '/api/tuition/invoices/stats',
  TUITION_RECONCILIATION: '/api/tuition/invoices/reconciliation',
  TUITION_ENROLLMENT_RECONCILIATION: '/api/tuition/invoices/enrollment-reconciliation',
  TUITION_RETRY_ENROLLMENT_RECONCILIATION: (id: number) => `/api/tuition/invoices/${id}/enrollment-reconciliation`,
  REVENUE_REPORT: '/api/reports/revenue',
  REVENUE_REPORT_EXCEL: '/api/reports/revenue/excel',
  FINANCE_DASHBOARD: '/api/reports/finance-dashboard',
  TUITION_ELIGIBLE_LEADS: '/api/tuition/invoices/eligible-leads',
  TUITION_FROM_LEAD: '/api/tuition/invoices/from-lead',
  TUITION_PAYMENT_LINK: (id: number) => `/api/tuition/invoices/${id}/payment-link`,
  TUITION_VNPAY_START: (id: number) => `/api/tuition/invoices/${id}/vnpay`,
  TUITION_INVOICE_DETAIL: (id: number) => `/api/tuition/invoices/${id}`,
  TUITION_CASH_CONFIRMATION: (id: number) => `/api/tuition/invoices/${id}/cash-confirmation`,
  TUITION_BANK_TRANSFER_CONFIRMATION: (id: number) => `/api/tuition/invoices/${id}/bank-transfer-confirmation`,
  TUITION_DUE_DATE: (id: number) => `/api/tuition/invoices/${id}/due-date`,
  TUITION_CANCEL: (id: number) => `/api/tuition/invoices/${id}/cancel`,
  TUITION_REFUND_APPROVAL: (id: number) => `/api/tuition/invoices/${id}/refund-approval`,
  TUITION_REFUND_RECORD: (id: number) => `/api/tuition/invoices/${id}/refund-record`,
  ENROLLMENTS: '/api/enrollments',
  ENROLLMENT_SUMMARY: '/api/enrollments/summary',
  ENROLLMENT_DETAIL: (id: number) => `/api/enrollments/${id}`,
  ENROLLMENT_ATTENDANCE_HISTORY: (id: number) => `/api/enrollments/${id}/attendance`,
  ENROLLMENT_STATUS_HISTORY: (id: number) => `/api/enrollments/${id}/status-history`,
  ENROLLMENT_RESERVE: (id: number) => `/api/enrollments/${id}/reserve`,
  ENROLLMENT_TERMINATE: (id: number) => `/api/enrollments/${id}/terminate`,
  ENROLLMENT_RESTORE_STATUS: (id: number) => `/api/enrollments/${id}/restore-status`,
  ENROLLMENT_COMPLETE: (id: number) => `/api/enrollments/${id}/complete`,
  ENROLLMENT_REOPEN_COMPLETION: (id: number) => `/api/enrollments/${id}/reopen-completion`,
  ENROLLMENT_GRADE_REVIEW_STATUS: (courseId: number) => `/api/enrollments/course/${courseId}/grade-review-status`,
  ENROLLMENT_GRADE_REVIEW_SUBMIT: (courseId: number) => `/api/enrollments/course/${courseId}/grade-review/submit`,
  ENROLLMENT_GRADE_REVIEW_REOPEN: (courseId: number) => `/api/enrollments/course/${courseId}/grade-review/reopen`,
  ENROLLMENT_ROSTER_EXPORT: (courseId: number) => `/api/enrollments/course/${courseId}/roster/export`,
  SESSION_ATTENDANCE: (courseId: number, sessionId: number) =>
    `/api/courses/${courseId}/sessions/${sessionId}/attendance`,
  SESSION_ATTENDANCE_HISTORY: (courseId: number, sessionId: number) =>
    `/api/courses/${courseId}/sessions/${sessionId}/attendance/history`,
  COURSE_ATTENDANCE: (courseId: number) => `/api/courses/${courseId}/attendance`,
  COURSE_ATTENDANCE_EXPORT: (courseId: number) => `/api/courses/${courseId}/attendance/export`,

  // ══════════════════════════════════════════════════════════════
  // AI AGENT
  // ══════════════════════════════════════════════════════════════
  AI_AGENT_CHAT: '/api/ai-agent/chat',

  FACE_ENROLL_STUDENT: (studentId: number) => `/api/students/${studentId}/face/enroll`,
  FACE_RECOGNIZE_SESSION: (courseId: number, sessionId: number) =>
    `/api/courses/${courseId}/sessions/${sessionId}/attendance/face/recognize`,

} as const;
