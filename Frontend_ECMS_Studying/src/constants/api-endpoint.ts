// src/constants/api-endpoint.ts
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
  COURSES: '/api/courses',
  COURSE_DETAIL: (id: number) => `/api/courses/${id}`,
  COURSE_MY_ENROLLED: '/api/courses/my-enrolled', // 🆕 API lấy khóa học đã đăng ký của Student
  COURSE_CATEGORY_COUNTS: '/api/courses/category-counts', // Số lượng khóa học theo danh mục
  COURSE_OFFLINE_INFO: (id: number) => `/api/courses/${id}/offline-info`,
  COURSE_SUBMIT_REVIEW: (id: number) => `/api/courses/${id}/submit-review`,
  COURSE_WITHDRAW_REVIEW: (id: number) => `/api/courses/${id}/withdraw-review`,
  COURSE_REVIEW: (id: number) => `/api/courses/${id}/review`,
  COURSE_FINALIZE_SCHEDULE: (id: number) => `/api/courses/${id}/finalize-schedule`,
  COURSE_ARCHIVE: (id: number) => `/api/courses/${id}/archive`,
  COURSE_CANCEL: (id: number) => `/api/courses/${id}/cancel`,
  COURSE_COPY: (id: number) => `/api/courses/${id}/copy`,
  COURSE_HARD_DELETE: (id: number) => `/api/courses/${id}/hard`,
  COURSE_CHANGE_TEACHER: (id: number) => `/api/courses/${id}/teacher`,
  ISSUED_DOCUMENTS_MY: '/api/issued-documents/my',
  ISSUED_DOCUMENT_DOWNLOAD: (id: number) => `/api/issued-documents/${id}/download`,

  // ══════════════════════════════════════════════════════════════
  // RESOURCES
  // ══════════════════════════════════════════════════════════════
  RESOURCES: (courseId: number) => `/api/courses/${courseId}/resources`,
  RESOURCE_TREE: (courseId: number) => `/api/courses/${courseId}/resources/tree`,
  RESOURCE_DETAIL: (courseId: number, id: number) => `/api/courses/${courseId}/resources/${id}`,
  RESOURCE_REORDER: (courseId: number) => `/api/courses/${courseId}/resources/reorder`,

  // ══════════════════════════════════════════════════════════════
  // SESSIONS
  // ══════════════════════════════════════════════════════════════
  SESSIONS: (courseId: number) => `/api/courses/${courseId}/sessions`,
  SESSION_DETAIL: (courseId: number, id: number) => `/api/courses/${courseId}/sessions/${id}`,
  SESSION_CANCEL: (courseId: number, id: number) => `/api/courses/${courseId}/sessions/${id}/cancel`,
  SESSION_TEACHER: (courseId: number, id: number) => `/api/courses/${courseId}/sessions/${id}/teacher`,
  SESSION_SUBSTITUTE_TEACHER: (courseId: number, id: number) => `/api/courses/${courseId}/sessions/${id}/substitute-teacher`,
  SESSION_ASSISTANT: (courseId: number, id: number) => `/api/courses/${courseId}/sessions/${id}/assistant`,
  SESSION_GENERATE: (courseId: number) => `/api/courses/${courseId}/sessions/generate`,
  SESSION_DONE: (courseId: number, id: number) => `/api/courses/${courseId}/sessions/${id}/done`,
  SESSION_MY_SCHEDULE: '/api/sessions/my-schedule',
  SESSION_ATTENDANCE: (courseId: number, sessionId: number) => `/api/courses/${courseId}/sessions/${sessionId}/attendance`,

  // ══════════════════════════════════════════════════════════════
  // QUESTIONS
  // ══════════════════════════════════════════════════════════════
  QUESTIONS: (courseId: number) => `/api/courses/${courseId}/questions`,
  QUESTION_DETAIL: (courseId: number, id: number) => `/api/courses/${courseId}/questions/${id}`,

  // ══════════════════════════════════════════════════════════════
  // QUIZZES
  // ══════════════════════════════════════════════════════════════
  QUIZZES: (courseId: number) => `/api/courses/${courseId}/quizzes`,
  QUIZ_DETAIL: (courseId: number, id: number) => `/api/courses/${courseId}/quizzes/${id}`,
  QUIZ_START: (courseId: number, id: number) => `/api/courses/${courseId}/quizzes/${id}/start`,
  QUIZ_SUBMIT: (courseId: number, id: number) => `/api/courses/${courseId}/quizzes/${id}/submit`,
  QUIZ_ATTEMPTS: (courseId: number, id: number) => `/api/courses/${courseId}/quizzes/${id}/attempts`,
  QUIZ_ATTEMPT_DETAIL: (courseId: number, id: number, attemptId: number) => `/api/courses/${courseId}/quizzes/${id}/attempts/${attemptId}`,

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
  PROGRESS_RESOURCES: (courseId: number) => `/api/progress/courses/${courseId}/resources`,
  PROGRESS_UPDATE_RESOURCE: (resourceId: number) => `/api/progress/resources/${resourceId}`,
  PROGRESS_COMPLETE_RESOURCE: (resourceId: number) => `/api/progress/resources/${resourceId}/complete`,

  // ══════════════════════════════════════════════════════════════
  // INSTRUCTORS
  // ══════════════════════════════════════════════════════════════
  INSTRUCTOR_AVAILABILITY: (accountId: number) => `/api/instructors/${accountId}/availability`,
  MY_SPECIALIZATIONS: '/api/instructors/me/specializations',
  MY_SPECIALIZATION_DETAIL: (categoryId: number) => `/api/instructors/me/specializations/${categoryId}`,
  MY_SPECIALIZATION_PRIMARY: (categoryId: number) => `/api/instructors/me/specializations/${categoryId}/primary`,
  MY_SPECIALIZATION_CLEAR_PRIMARY: '/api/instructors/me/specializations/primary',
  INSTRUCTOR_SPECIALIZATIONS: (accountId: number) => `/api/instructors/${accountId}/specializations`,
  INSTRUCTOR_SPECIALIZATION_PRIMARY: (accountId: number) => `/api/instructors/${accountId}/specializations/primary`,
  INSTRUCTOR_SPECIALIZATION_DETAIL: (accountId: number, categoryId: number) => `/api/instructors/${accountId}/specializations/${categoryId}`,
  SPECIALIZATIONS_BY_CATEGORY: (categoryId: number) => `/api/instructors/category/${categoryId}/specializations`,

  // ══════════════════════════════════════════════════════════════
  // INTERNAL
  // ══════════════════════════════════════════════════════════════
  INTERNAL_COURSE_SEATS: (id: number) => `/api/internal/courses/${id}/available-seats`,

  // ══════════════════════════════════════════════════════════════
  // RBAC
  // ══════════════════════════════════════════════════════════════
  RBAC_ROLES: '/api/rbac/roles',
  RBAC_ROLE_DETAIL: (id: number) => `/api/rbac/roles/${id}`,
  RBAC_ROLE_ACCOUNTS: (roleId: number) => `/api/rbac/roles/${roleId}/accounts`,
  RBAC_ROLE_PERMISSIONS: (roleId: number) => `/api/rbac/roles/${roleId}/permissions`,
  RBAC_ROLE_PERMISSIONS_BATCH: (roleId: number) => `/api/rbac/roles/${roleId}/permissions/batch`,
  RBAC_ROLE_PERMISSION_DETAIL: (roleId: number, permissionId: number) => `/api/rbac/roles/${roleId}/permissions/${permissionId}`,
  RBAC_ROLE_PERMISSION_ACTIVATE: (roleId: number, permissionId: number) => `/api/rbac/roles/${roleId}/permissions/${permissionId}/activate`,
  RBAC_ROLE_PERMISSION_DEACTIVATE: (roleId: number, permissionId: number) => `/api/rbac/roles/${roleId}/permissions/${permissionId}/deactivate`,
  RBAC_PERMISSIONS: '/api/rbac/permissions',
  RBAC_PERMISSION_DETAIL: (id: number) => `/api/rbac/permissions/${id}`,
  RBAC_PERMISSIONS_ALL: '/api/rbac/permissions/all',
  RBAC_PERMISSIONS_MODULES: '/api/rbac/permissions/modules',
  RBAC_PERMISSIONS_SYNC: '/api/rbac/permissions/sync',
  RBAC_ACCOUNTS: '/api/rbac/accounts',
  RBAC_ACCOUNT_DETAIL: (id: number) => `/api/rbac/accounts/${id}`,
  RBAC_ACCOUNT_ROLES: (id: number) => `/api/rbac/accounts/${id}/roles`,
  RBAC_ACCOUNT_ROLE: (id: number) => `/api/rbac/accounts/${id}/role`,
  RBAC_ACCOUNTS_TEACHERS: '/api/rbac/accounts/teachers',
  RBAC_ACCOUNT_LOCK: (id: number) => `/api/rbac/accounts/${id}/lock`,
  RBAC_ACCOUNT_RESET_PASSWORD: (id: number) => `/api/rbac/accounts/${id}/reset-password`,
  RBAC_ACCOUNT_PERMISSIONS: (id: number) => `/api/rbac/accounts/${id}/permissions`,

  // ══════════════════════════════════════════════════════════════
  // REQUESTS
  // ══════════════════════════════════════════════════════════════
  REQUESTS: '/api/requests',
  REQUEST_DETAIL: (id: number) => `/api/requests/${id}`,
  REQUEST_REVIEW: (id: number) => `/api/requests/${id}/review`,
  REQUEST_CANCEL: (id: number) => `/api/requests/${id}/cancel`,
  REQUEST_COURSE_CONFLICTS: (id: number) => `/api/requests/${id}/course-conflicts`,

  // ══════════════════════════════════════════════════════════════
  // AUDIT & FILES
  // ══════════════════════════════════════════════════════════════
  AUDIT_LOGS: '/api/audit-logs',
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
  CHAT_USERS_SEARCH: '/api/chat/users/search',
  CHAT_MESSAGE_EDIT: (id: number) => `/api/chat/messages/${id}`,
  CHAT_MESSAGE_DELETE: (id: number) => `/api/chat/messages/${id}`,
  CHAT_PARTICIPANTS: (id: number) => `/api/chat/conversations/${id}/participants`,
  CHAT_PARTICIPANT_REMOVE: (id: number, accountId: number) => `/api/chat/conversations/${id}/participants/${accountId}`,
  CHAT_PARTICIPANT_MUTE: (id: number, accountId: number) => `/api/chat/conversations/${id}/participants/${accountId}/mute`,
  CHAT_PARTICIPANT_UNMUTE: (id: number, accountId: number) => `/api/chat/conversations/${id}/participants/${accountId}/unmute`,
  CHAT_PARTICIPANT_BAN: (id: number, accountId: number) => `/api/chat/conversations/${id}/participants/${accountId}/ban`,
  CHAT_PARTICIPANT_UNBAN: (id: number, accountId: number) => `/api/chat/conversations/${id}/participants/${accountId}/unban`,
  CHAT_PARTICIPANT_ROLE: (id: number, accountId: number) => `/api/chat/conversations/${id}/participants/${accountId}/role`,
  CHAT_TRANSFER_OWNERSHIP: (id: number) => `/api/chat/conversations/${id}/transfer-ownership`,
  CHAT_RENAME: (id: number) => `/api/chat/conversations/${id}/name`,
  CHAT_PIN: (id: number) => `/api/chat/conversations/${id}/pin`,
  CHAT_PERMISSION: (id: number) => `/api/chat/conversations/${id}/permission`,
  CHAT_MUTE_BY_USER: (id: number) => `/api/chat/conversations/${id}/mute-by-user`,
  CHAT_ARCHIVE: (id: number) => `/api/chat/conversations/${id}/archive`,

  // ══════════════════════════════════════════════════════════════
  // LEADS
  // ══════════════════════════════════════════════════════════════
  LEAD_PUBLIC_REGISTER: '/api/public/leads/register',
  LEAD_PUBLIC_LOOKUP: '/api/public/leads/lookup',
  LEAD_PUBLIC_CHECK_CONTACT: '/api/public/leads/check-contact',
  LEADS: '/api/leads',
  LEAD_DETAIL: (id: number) => `/api/leads/${id}`,
  LEAD_FULL_DETAIL: (id: number) => `/api/leads/${id}/detail`,
  LEAD_ASSIGN: (id: number) => `/api/leads/${id}/assign`,
  LEAD_INTERACTIONS: (id: number) => `/api/leads/${id}/interactions`,
  LEAD_PLACEMENT_TESTS: (id: number) => `/api/leads/${id}/placement-tests`,
  LEAD_CONSULTANTS: '/api/leads/consultants',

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
  STUDENT_GUARDIAN_DELETE: (id: number, guardianId: number) => `/api/students/${id}/guardians/${guardianId}`,
  STUDENT_GUARDIAN_DETAIL: (id: number, guardianId: number) => `/api/students/${id}/guardians/${guardianId}`,
  STUDENT_ACADEMIC_HISTORIES: (id: number) => `/api/students/${id}/academic-histories`,
STUDENT_ME: '/api/students/me',
STUDENT_ME_DETAIL: '/api/students/me/detail',
STUDENT_BY_ACCOUNT: (accountId: number) => `/api/students/by-account/${accountId}`,
  // ══════════════════════════════════════════════════════════════
  // TUITION
  // ══════════════════════════════════════════════════════════════
  TUITION_INVOICES: '/api/tuition/invoices',
  TUITION_INVOICE_STATS: '/api/tuition/invoices/stats',
  TUITION_ELIGIBLE_LEADS: '/api/tuition/invoices/eligible-leads',
  TUITION_FROM_LEAD: '/api/tuition/invoices/from-lead',
  TUITION_FROM_STUDENT: '/api/tuition/invoices/from-student',
  TUITION_INVOICE_DETAIL: (id: number) => `/api/tuition/invoices/${id}`,
  TUITION_PAYMENT_LINK: (id: number) => `/api/tuition/invoices/${id}/payment-link`,
  TUITION_CASH_CONFIRMATION: (id: number) => `/api/tuition/invoices/${id}/cash-confirmation`,
  TUITION_BANK_TRANSFER_CONFIRMATION: (id: number) => `/api/tuition/invoices/${id}/bank-transfer-confirmation`,
  TUITION_DUE_DATE: (id: number) => `/api/tuition/invoices/${id}/due-date`,
  TUITION_CANCEL: (id: number) => `/api/tuition/invoices/${id}/cancel`,
  TUITION_REFUND: (id: number) => `/api/tuition/invoices/${id}/refund`,
  TUITION_VNPAY_IPN: '/api/tuition/payments/vnpay/ipn',
  TUITION_CHECKOUT: '/api/tuition/invoices/checkout',
  TUITION_VNPAY_START: (id: number) => `/api/tuition/invoices/${id}/vnpay`,
  
  // Public Tuition
  PUBLIC_TUITION_CHECKOUT: '/api/public/tuition/checkout',
  PUBLIC_TUITION_PAYMENT_LINK: '/api/public/tuition/payment-links',
  PUBLIC_TUITION_PAYMENT_LINK_VNPAY: '/api/public/tuition/payment-links/vnpay',
  PUBLIC_TUITION_PAYMENT_LINK_REDIRECT: '/api/public/tuition/payment-links/redirect',
  PUBLIC_TUITION_VNPAY_RETURN: '/api/public/tuition/vnpay-return',
  PUBLIC_TUITION_VNPAY_RETURN_PAGE: '/api/public/tuition/vnpay-return-page',

  // ══════════════════════════════════════════════════════════════
  // ENROLLMENTS
  // ══════════════════════════════════════════════════════════════
  ENROLLMENTS: '/api/enrollments',
  ENROLLMENT_SUMMARY: '/api/enrollments/summary',
  ENROLLMENT_OFFLINE: '/api/enrollments/offline',
  ENROLLMENT_PENDING_BULK: '/api/enrollments/pending/bulk',
  ENROLLMENT_PENDING_ELIGIBLE: '/api/enrollments/pending/eligible',
  ENROLLMENT_DETAIL: (id: number) => `/api/enrollments/${id}`,
  ENROLLMENT_ATTENDANCE_HISTORY: (id: number) => `/api/enrollments/${id}/attendance`,
  ENROLLMENT_STATUS_HISTORY: (id: number) => `/api/enrollments/${id}/status-history`,
  ENROLLMENT_RESERVE: (id: number) => `/api/enrollments/${id}/reserve`,
  ENROLLMENT_TERMINATE: (id: number) => `/api/enrollments/${id}/terminate`,
  ENROLLMENT_COMPLETE: (id: number) => `/api/enrollments/${id}/complete`,

    FACE_ENROLL_STUDENT: (studentId: number) => `/api/students/${studentId}/face/enroll`,
  FACE_RECOGNIZE_SESSION: (courseId: number, sessionId: number) =>
    `/api/courses/${courseId}/sessions/${sessionId}/attendance/face/recognize`,
  // ══════════════════════════════════════════════════════════════
  // AI AGENT
  // ══════════════════════════════════════════════════════════════
  AI_AGENT_CHAT: '/api/ai-agent/chat',
} as const;
