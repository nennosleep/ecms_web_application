// src/components/course/certificate/IssuedDocumentFormDrawer.tsx
import { useEffect, useMemo, useState } from 'react';
import {
  Drawer,
  Form,
  Input,
  Select,
  InputNumber,
  Button,
  Tabs,
  Alert,
  Descriptions,
  Tag,
  Tooltip,
  Typography,
  Modal,
} from 'antd';
import {
  FormOutlined,
  CodeOutlined,
  PlusOutlined,
  DeleteOutlined,
  InfoCircleOutlined,
  EyeOutlined,
} from '@ant-design/icons';
import type {
  IssuedDocumentResponse,
  DocumentKind,
  IssueDocumentRequest,
  UpdateDraftDocumentRequest,
} from '../../../services/types/cetificate/issuedDocument';
import type { EnrollmentResponse } from '@/services/types/enrollment';
import type { CourseDetailResponse } from '@/services/types/course';
import EnrollmentStatusTag from '@/components/enrollment/EnrollmentStatusTag';
import { ENROLLMENT_STATUS_LABEL } from '@/constants/enrollment';
import {
  calculateRuleTotalScore,
  getCertificateScoreRule,
} from '@/constants/certificate-score-rules';
import {
  CENTER_BRANDING,
  INTERNAL_CERTIFICATE_PRESETS,
  buildInternalCertificatePayload,
  type ResolvedCertificatePayload,
} from '@/constants/certificateTemplate';
import { certificateTypeApi } from '@/services/api/certificate/certificate_type';

const { TextArea } = Input;
const { Text } = Typography;

const CEFR_OPTIONS = [
  { value: 'A1', label: 'A1 — Sơ cấp 1' },
  { value: 'A2', label: 'A2 — Sơ cấp 2' },
  { value: 'B1', label: 'B1 — Trung cấp 1' },
  { value: 'B2', label: 'B2 — Trung cấp 2' },
  { value: 'C1', label: 'C1 — Cao cấp 1' },
  { value: 'C2', label: 'C2 — Thành thạo' },
];

const RESULT_OPTIONS = [
  { value: 'PASSED', label: 'Đạt (PASSED)' },
  { value: 'FAILED', label: 'Không đạt (FAILED)' },
  { value: 'DISTINCTION', label: 'Xuất sắc (DISTINCTION)' },
  { value: 'MERIT', label: 'Khá / Giỏi (MERIT)' },
];

interface SkillScoreItem {
  skill?: string;
  score?: number;
}

interface Props {
  open: boolean;
  loading: boolean;
  editingDoc: IssuedDocumentResponse | null;
  targetEnrollment: EnrollmentResponse | null;
  certificateTypeId?: number | null;
  certificateTypeCode?: string | null;
  course?: CourseDetailResponse;
  scoreEditingLocked?: boolean;
  defaultKind?: DocumentKind;
  onCancel: () => void;
  onCreateDraft: (payload: IssueDocumentRequest) => Promise<void>;
  onUpdateDraft: (id: number, payload: UpdateDraftDocumentRequest) => Promise<void>;
}

const escapeHtml = (str: string) =>
  str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** Sinh phôi chứng chỉ mặc định mang thương hiệu Trung tâm từ constant */
function buildCenterCertificateHtml(
  payload: ResolvedCertificatePayload,
  certificateTitleOverride?: string,
  extraScores?: Record<string, number>,
): { html: string; css: string } {
  const { center, preset, course, student, evaluation } = payload;
  const certTitle = certificateTitleOverride || preset.headingVi;

  // Ưu tiên danh sách điểm thực tế đã nhập; nếu chưa có thì lấy cấu hình mặc định từ preset
  const scoreEntries =
    extraScores && Object.keys(extraScores).length > 0
      ? Object.entries(extraScores).map(([key, val]) => {
          const matchedPresetComp = preset.scoreScale.components.find(
            (c) => c.key.toLowerCase() === key.toLowerCase(),
          );
          return {
            label: matchedPresetComp ? matchedPresetComp.labelVi : key.toUpperCase(),
            score: val,
          };
        })
      : evaluation.componentScores
          .filter((c) => c.score !== null)
          .map((c) => ({ label: c.labelVi, score: c.score }));

  const scoresTableHtml =
    scoreEntries.length > 0
      ? `
        <table class="score-table">
          <thead>
            <tr>
              ${scoreEntries.map((item) => `<th>${escapeHtml(item.label)}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            <tr>
              ${scoreEntries.map((item) => `<td>${item.score ?? '—'}</td>`).join('')}
            </tr>
          </tbody>
        </table>
      `
      : `<div class="score-empty">Chưa cập nhật bảng điểm chi tiết</div>`;

  const courseDurationText =
    course.startDate && course.endDate
      ? `Thời gian đào tạo: ${course.startDate} – ${course.endDate}`
      : course.totalSessions
        ? `Thời lượng chương trình: ${course.totalSessions} buổi học`
        : `Hình thức đào tạo: ${course.courseType === 'OFFLINE' ? 'Trực tiếp tại Trung tâm' : 'Trực tuyến (Online)'}`;

  const html = `
    <div class="cert-sheet">
      <div class="cert-inner-border">
        <div class="cert-header">
          <div class="gov-body">${escapeHtml(center.governingBodyVi)}</div>
          <div class="center-name">${escapeHtml(center.nameVi)}</div>
          <div class="center-name-en">${escapeHtml(center.nameEn)}</div>
          <div class="license-no">${escapeHtml(center.licenseNumber)}</div>
        </div>

        <div class="cert-divider"></div>

        <div class="cert-title-block">
          <div class="cert-heading-vi">${escapeHtml(certTitle)}</div>
          <div class="cert-heading-en">${escapeHtml(preset.headingEn)}</div>
        </div>

        <div class="cert-body">
          <p class="recognition-text">${escapeHtml(preset.recognitionTextVi)}</p>
          <div class="student-name">${escapeHtml(student.fullName)}</div>
          <div class="student-meta">
            Mã học viên: <strong>${escapeHtml(student.studentCode)}</strong>
          </div>

          <p class="course-intro">Đã hoàn thành chương trình đào tạo khóa học:</p>
          <div class="course-title">“${escapeHtml(course.title)}”</div>
          <div class="course-meta">
            Mã khóa học: <strong>${escapeHtml(course.code)}</strong> &nbsp;•&nbsp; ${escapeHtml(courseDurationText)}
          </div>

          <div class="result-badge-row">
            <span>Kết quả: <strong>${escapeHtml(evaluation.resultStatus)}</strong></span>
            ${
              evaluation.cefrLevel
                ? `<span class="badge-cefr">Trình độ CEFR: <strong>${escapeHtml(evaluation.cefrLevel)}</strong></span>`
                : ''
            }
            ${
              evaluation.certificateScore !== null
                ? `<span>Điểm chứng chỉ: <strong>${evaluation.certificateScore}</strong></span>`
                : ''
            }
          </div>

          ${scoresTableHtml}
        </div>

        <div class="cert-footer">
          <div class="footer-left">
            <div>Số hiệu văn bằng: <strong>${escapeHtml(payload.certificateNumber)}</strong></div>
            <div>Ngày cấp: <strong>${escapeHtml(payload.issuedDate)}</strong></div>
            <div class="verify-url">Tra cứu tại: ${escapeHtml(center.website)}</div>
          </div>

          <div class="footer-right">
            <div class="signer-title">${escapeHtml(center.signer.titleVi)}</div>
            <div class="signer-title-en">${escapeHtml(center.signer.titleEn)}</div>
            <div class="signature-space">(Ký tên &amp; Đóng dấu)</div>
            <div class="signer-name">${escapeHtml(center.signer.fullName)}</div>
          </div>
        </div>
      </div>
    </div>
  `;

  const css = `
    * { box-sizing: border-box; }
    body {
      font-family: 'Times New Roman', Georgia, serif;
      margin: 0;
      padding: 16px;
      background: #f1f5f9;
      color: #0f172a;
    }
    .cert-sheet {
      max-width: 780px;
      margin: 0 auto;
      background: ${preset.theme.backgroundTint};
      padding: 14px;
      box-shadow: 0 4px 20px rgba(15, 23, 42, 0.08);
    }
    .cert-inner-border {
      border: 4px double ${preset.theme.borderColor};
      padding: 28px 36px;
      text-align: center;
      position: relative;
    }
    .gov-body {
      font-size: 11px;
      letter-spacing: 1px;
      color: #475569;
      font-weight: bold;
    }
    .center-name {
      font-size: 15px;
      font-weight: bold;
      color: ${preset.theme.primaryColor};
      margin-top: 3px;
      letter-spacing: 0.5px;
    }
    .center-name-en {
      font-size: 11px;
      color: #64748b;
      letter-spacing: 0.8px;
      margin-top: 1px;
    }
    .license-no {
      font-size: 11px;
      color: #64748b;
      font-style: italic;
      margin-top: 2px;
    }
    .cert-divider {
      width: 140px;
      height: 2px;
      background: ${preset.theme.accentColor};
      margin: 12px auto 14px;
    }
    .cert-heading-vi {
      font-size: 23px;
      font-weight: bold;
      color: ${preset.theme.primaryColor};
      letter-spacing: 1px;
      text-transform: uppercase;
    }
    .cert-heading-en {
      font-size: 12px;
      letter-spacing: 2px;
      color: ${preset.theme.accentColor};
      font-weight: bold;
      margin-top: 3px;
    }
    .recognition-text {
      font-size: 14px;
      color: #334155;
      margin: 16px 0 6px;
      font-style: italic;
    }
    .student-name {
      font-size: 28px;
      font-weight: bold;
      color: #0f172a;
      text-transform: uppercase;
      letter-spacing: 1px;
      margin: 4px 0;
    }
    .student-meta {
      font-size: 13px;
      color: #475569;
      margin-bottom: 12px;
    }
    .course-intro {
      font-size: 13.5px;
      color: #334155;
      margin: 8px 0 4px;
    }
    .course-title {
      font-size: 17px;
      font-weight: bold;
      color: ${preset.theme.primaryColor};
      margin: 2px 0 4px;
    }
    .course-meta {
      font-size: 12.5px;
      color: #64748b;
    }
    .result-badge-row {
      display: flex;
      justify-content: center;
      flex-wrap: wrap;
      gap: 16px;
      margin-top: 14px;
      font-size: 13.5px;
      color: #1e293b;
    }
    .badge-cefr {
      color: ${preset.theme.accentColor};
    }
    .score-table {
      margin: 14px auto 0;
      border-collapse: collapse;
      min-width: 340px;
      font-size: 13px;
    }
    .score-table th,
    .score-table td {
      border: 1px solid #cbd5e1;
      padding: 6px 14px;
      text-align: center;
    }
    .score-table th {
      background: #f1f5f9;
      color: #334155;
      font-weight: bold;
    }
    .score-table td {
      font-weight: bold;
      color: ${preset.theme.primaryColor};
    }
    .score-empty {
      margin-top: 12px;
      font-size: 12.5px;
      font-style: italic;
      color: #94a3b8;
    }
    .cert-footer {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      margin-top: 24px;
      padding-top: 12px;
      border-top: 1px dashed #cbd5e1;
      text-align: left;
      font-size: 12px;
      color: #475569;
    }
    .footer-left div {
      margin-bottom: 3px;
    }
    .verify-url {
      font-size: 11px;
      color: #64748b;
      font-style: italic;
    }
    .footer-right {
      text-align: center;
      min-width: 200px;
    }
    .signer-title {
      font-weight: bold;
      font-size: 12px;
      color: #0f172a;
    }
    .signer-title-en {
      font-size: 10px;
      color: #64748b;
    }
    .signature-space {
      height: 44px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 11px;
      font-style: italic;
      color: #94a3b8;
    }
    .signer-name {
      font-weight: bold;
      font-size: 13.5px;
      color: ${preset.theme.primaryColor};
    }
  `;

  return { html, css };
}

const IssuedDocumentFormDrawer = ({
  open,
  loading,
  editingDoc,
  targetEnrollment,
  certificateTypeId,
  certificateTypeCode,
  course,
  scoreEditingLocked = false,
  defaultKind = 'CERTIFICATE',
  onCancel,
  onCreateDraft,
  onUpdateDraft,
}: Props) => {
  const [form] = Form.useForm();
  const [resolvedRuleCode, setResolvedRuleCode] = useState<string | null>(
    certificateTypeCode ?? null,
  );
  const [defaultTemplate, setDefaultTemplate] = useState<{
    name?: string;
    html?: string;
    css?: string;
  }>({});
  const [loadingRule, setLoadingRule] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  // Ưu tiên certType của document (chính xác với dữ liệu đã lưu) trước certType của course.
  const effectiveCertTypeId = useMemo(
    () => editingDoc?.certificateTypeId ?? certificateTypeId ?? null,
    [editingDoc?.certificateTypeId, certificateTypeId],
  );
  const effectiveCertTypeCode = useMemo(
    () => editingDoc?.certificateTypeCode ?? certificateTypeCode ?? null,
    [editingDoc?.certificateTypeCode, certificateTypeCode],
  );

  // Tự động tra mã loại chứng chỉ & mẫu HTML/CSS mặc định
  useEffect(() => {
    if (!open) return;

    // Set rule code ngay từ document/prop để form có activeRule trước khi fetch xong
    setResolvedRuleCode(effectiveCertTypeCode ?? null);

    if (!effectiveCertTypeId) {
      setDefaultTemplate({});
      setLoadingRule(false);
      return;
    }

    let cancelled = false;
    setLoadingRule(true);
    certificateTypeApi
      .getById(effectiveCertTypeId)
      .then((certType) => {
        if (cancelled) return;
        setResolvedRuleCode(effectiveCertTypeCode ?? certType?.code ?? null);
        setDefaultTemplate({
          name: certType?.name,
          html:
            (certType as { defaultTemplateHtml?: string; templateHtml?: string })
              ?.defaultTemplateHtml ??
            (certType as { templateHtml?: string })?.templateHtml,
          css:
            (certType as { defaultTemplateCss?: string; templateCss?: string })
              ?.defaultTemplateCss ??
            (certType as { templateCss?: string })?.templateCss,
        });
      })
      .catch(() => {
        if (!cancelled) {
          setResolvedRuleCode(effectiveCertTypeCode ?? null);
          setDefaultTemplate({});
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingRule(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, effectiveCertTypeId, effectiveCertTypeCode]);

  const activeRule = useMemo(
    () => getCertificateScoreRule(resolvedRuleCode),
    [resolvedRuleCode],
  );

  // Theo dõi giá trị các ô điểm theo quy ước để tự động tính cột Tổng / Overall
  const watchedRuleScores = Form.useWatch('ruleScores', form) as
    | Record<string, number | undefined>
    | undefined;

  useEffect(() => {
    if (!open || !activeRule || !watchedRuleScores) return;
    const computedTotal = calculateRuleTotalScore(activeRule, watchedRuleScores);
    if (computedTotal !== undefined) {
      form.setFieldValue(['ruleScores', activeRule.totalColumn.key], computedTotal);
    }
  }, [open, activeRule, watchedRuleScores, form]);

  // Xét điều kiện trạng thái khi nhập/lưu điểm
  const isEnrollmentEligible =
    Boolean(targetEnrollment) &&
    ['ACTIVE', 'COMPLETED'].includes(targetEnrollment!.status);

  const isDocumentEditable = !editingDoc || editingDoc.status === 'DRAFT';
  const canEditScore = isEnrollmentEligible && isDocumentEditable && !scoreEditingLocked;

  const blockReason = !targetEnrollment
    ? ''
    : !isEnrollmentEligible
      ? `Học viên đang ở trạng thái "${ENROLLMENT_STATUS_LABEL[targetEnrollment.status] ?? targetEnrollment.status}". Chỉ có thể nhập điểm & tạo bản nháp khi học viên đang học (ACTIVE) hoặc đã hoàn thành (COMPLETED).`
      : scoreEditingLocked
        ? 'Bảng điểm chứng chỉ đang chờ duyệt hoặc đã được duyệt. Chỉ có thể chỉnh sửa sau khi ADMIN mở lại bảng điểm.'
        : !isDocumentEditable
        ? `Văn bằng hiện đang ở trạng thái "${editingDoc?.status}", không thể chỉnh sửa điểm.`
        : '';

  // Đổ dữ liệu vào form khi mở Drawer
  useEffect(() => {
    if (!open || loadingRule) return;

    form.resetFields();
    const existingScores = editingDoc?.scores ?? {};
    const templateFields = {
      templateHtml: (editingDoc as any)?.templateHtml ?? undefined,
      templateCss: (editingDoc as any)?.templateCss ?? undefined,
    };

    if (activeRule) {
      const initialRuleScores: Record<string, number | undefined> = {};
      activeRule.columns.forEach((col) => {
        const val = existingScores[col.key];
        if (typeof val === 'number') {
          initialRuleScores[col.key] = val;
        }
      });

      const savedTotal = existingScores[activeRule.totalColumn.key];
      initialRuleScores[activeRule.totalColumn.key] =
        typeof savedTotal === 'number'
          ? savedTotal
          : calculateRuleTotalScore(activeRule, initialRuleScores);

      form.setFieldsValue({
        documentKind: editingDoc?.documentKind ?? defaultKind,
        cefrLevel: editingDoc?.cefrLevel ?? undefined,
        overallResult:
          editingDoc?.overallResult ?? targetEnrollment?.completionResult ?? 'PASSED',
        ruleScores: initialRuleScores,
        ...templateFields,
      });
    } else if (editingDoc) {
      const skillEntries: SkillScoreItem[] = Object.entries(existingScores).map(
        ([skill, val]) => ({
          skill,
          score: typeof val === 'number' ? val : Number(val) || undefined,
        }),
      );

      form.setFieldsValue({
        documentKind: editingDoc.documentKind,
        cefrLevel: editingDoc.cefrLevel ?? undefined,
        overallResult: editingDoc.overallResult ?? undefined,
        skillScores: skillEntries,
        ...templateFields,
      });
    } else if (targetEnrollment) {
      form.setFieldsValue({
        documentKind: defaultKind,
        overallResult: targetEnrollment.completionResult ?? 'PASSED',
        skillScores: [],
      });
    }
  }, [open, loadingRule, activeRule, editingDoc, targetEnrollment, defaultKind, form]);

  const handleOk = async () => {
    if (!canEditScore) return;
    try {
      const raw = await form.validateFields();
      const scoresMap: Record<string, number> = {};

      if (activeRule) {
        const ruleScores = (raw.ruleScores ?? {}) as Record<string, number | undefined>;
        activeRule.columns.forEach((col) => {
          const val = ruleScores[col.key];
          if (val !== undefined && val !== null && !Number.isNaN(Number(val))) {
            scoresMap[col.key] = Number(val);
          }
        });
        const totalVal = ruleScores[activeRule.totalColumn.key];
        if (totalVal !== undefined && totalVal !== null && !Number.isNaN(Number(totalVal))) {
          scoresMap[activeRule.totalColumn.key] = Number(totalVal);
        }
      } else {
        const skillScores: SkillScoreItem[] = raw.skillScores ?? [];
        skillScores.forEach((item) => {
          const key = item.skill?.trim();
          if (key && item.score !== undefined && item.score !== null) {
            scoresMap[key] = Number(item.score);
          }
        });
      }

      if (editingDoc) {
        await onUpdateDraft(editingDoc.id, {
          scores: scoresMap,
          cefrLevel: raw.cefrLevel,
          overallResult: raw.overallResult,
          templateHtml: raw.templateHtml?.trim() || undefined,
          templateCss: raw.templateCss?.trim() || undefined,
        });
      } else if (targetEnrollment) {
        await onCreateDraft({
          enrollmentId: targetEnrollment.enrollmentId,
          documentKind: raw.documentKind,
          scores: scoresMap,
          cefrLevel: raw.cefrLevel,
          overallResult: raw.overallResult,
          templateHtml: raw.templateHtml?.trim() || undefined,
          templateCss: raw.templateCss?.trim() || undefined,
        });
      }
    } catch (err) {
      if ((err as { errorFields?: unknown }).errorFields) return;
    }
  };

  const studentName = editingDoc?.studentName ?? targetEnrollment?.studentName ?? '—';
  const studentCode = editingDoc?.studentCode ?? targetEnrollment?.studentCode ?? '—';
  const enrollmentId = editingDoc?.enrollmentId ?? targetEnrollment?.enrollmentId;

  // Dựng nội dung HTML xem trước mẫu chứng chỉ (kết hợp dữ liệu khóa học + constant trung tâm)
  const buildPreviewSrcDoc = () => {
    const values = form.getFieldsValue(true);

    const scoresObj: Record<string, number> = activeRule
      ? Object.fromEntries(
          Object.entries((values.ruleScores ?? {}) as Record<string, number | undefined>).filter(
            (entry): entry is [string, number] =>
              typeof entry[1] === 'number' && !Number.isNaN(entry[1]),
          ),
        )
      : Object.fromEntries(
          ((values.skillScores ?? []) as SkillScoreItem[])
            .filter(
              (s): s is { skill: string; score: number } =>
                Boolean(s.skill?.trim()) && typeof s.score === 'number' && !Number.isNaN(s.score),
            )
            .map((s) => [s.skill.trim(), s.score]),
        );

    const presetKey: keyof typeof INTERNAL_CERTIFICATE_PRESETS =
      resolvedRuleCode?.toUpperCase().includes('VSTEP') ||
      resolvedRuleCode?.toUpperCase().includes('ENG')
        ? 'CENTER_ENGLISH_4_SKILLS'
        : 'CENTER_COMPLETION';

    const certPayload = buildInternalCertificatePayload({
      presetKey,
      certificateNumber: editingDoc?.documentNo,
      course: {
        id: course?.id ?? targetEnrollment?.courseId ?? 0,
        code: course?.code ?? `CRS-${targetEnrollment?.courseId ?? '000'}`,
        title: course?.title ?? targetEnrollment?.courseTitle ?? 'Khóa học đào tạo tại Trung tâm',
        courseType: course?.courseType ?? targetEnrollment?.enrollmentType ?? 'OFFLINE',
        totalSessionsExpected: course?.totalSessionsExpected ?? null,
        startDate: course?.startDate ?? null,
        endDate: course?.endDate ?? null,
        teacherName: course?.teacherName ?? null,
      },
      student: {
        studentCode,
        fullName: studentName,
      },
      scores: scoresObj,
      certificateScore:
        (activeRule ? scoresObj[activeRule.totalColumn.key] : undefined) ?? null,
      cefrLevel: values.cefrLevel ?? null,
      resultStatus:
        values.overallResult === 'FAILED'
          ? 'FAILED'
          : values.overallResult
            ? 'PASSED'
            : undefined,
    });

    const fallbackCenterTemplate = buildCenterCertificateHtml(
      certPayload,
      defaultTemplate.name || activeRule?.name,
      scoresObj,
    );

    const rawHtml =
      values.templateHtml?.trim() ||
      defaultTemplate.html ||
      fallbackCenterTemplate.html;

    const rawCss =
      values.templateCss?.trim() ||
      defaultTemplate.css ||
      fallbackCenterTemplate.css;

    const scoresSummary = Object.entries(scoresObj)
      .map(([k, v]) => `${k.toUpperCase()}: ${v}`)
      .join(' • ');

    const renderedHtml = rawHtml
      .replace(/\{\{\s*centerName\s*\}\}/g, CENTER_BRANDING.nameVi)
      .replace(/\{\{\s*courseTitle\s*\}\}/g, certPayload.course.title)
      .replace(/\{\{\s*courseCode\s*\}\}/g, certPayload.course.code)
      .replace(/\{\{\s*studentName\s*\}\}/g, studentName)
      .replace(/\{\{\s*studentCode\s*\}\}/g, studentCode)
      .replace(/\{\{\s*documentNo\s*\}\}/g, editingDoc?.documentNo ?? certPayload.certificateNumber)
      .replace(/\{\{\s*issuedDate\s*\}\}/g, certPayload.issuedDate)
      .replace(/\{\{\s*signerName\s*\}\}/g, CENTER_BRANDING.signer.fullName)
      .replace(/\{\{\s*cefrLevel\s*\}\}/g, values.cefrLevel ? `(${values.cefrLevel})` : '')
      .replace(/\{\{\s*overallResult\s*\}\}/g, values.overallResult ?? 'PASSED')
      .replace(/\{\{\s*scoresSummary\s*\}\}/g, scoresSummary || 'Chưa nhập điểm');

    return `<!DOCTYPE html><html><head><meta charset="utf-8"/><style>${rawCss}</style></head><body>${renderedHtml}</body></html>`;
  };

  return (
    <>
      <Drawer
        open={open}
        onClose={onCancel}
        width={660}
        destroyOnHidden
        styles={{
          header: { padding: '14px 20px', borderBottom: '1px solid #f1f5f9' },
          body: { padding: '12px 20px 24px' },
          footer: {
            padding: '12px 20px',
            borderTop: '1px solid #f1f5f9',
            background: '#fafafa',
          },
        }}
        title={
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-2">
              <span className="text-[15px] font-semibold text-slate-800">
                {editingDoc
                  ? `Cập nhật bản nháp (${editingDoc.documentNo})`
                  : 'Tạo bản nháp Chứng chỉ / Bảng điểm'}
              </span>
              {activeRule ? (
                <Tag color="blue" className="!m-0 font-mono text-[11px]">
                  {activeRule.code}
                </Tag>
              ) : (
                <Tag color="cyan" className="!m-0 font-mono text-[11px]">
                  {INTERNAL_CERTIFICATE_PRESETS.CENTER_COMPLETION.code}
                </Tag>
              )}
            </div>
            <span className="text-[12px] font-normal text-slate-400">
              Học viên: {studentName} ({studentCode}) • Ghi danh #{enrollmentId}
            </span>
          </div>
        }
        footer={
          <div className="flex items-center justify-between gap-2">
            <Button
              icon={<EyeOutlined />}
              onClick={() => setPreviewOpen(true)}
            >
              Xem mẫu
            </Button>

            <div className="flex items-center gap-2">
              <Button onClick={onCancel} disabled={loading}>
                Hủy
              </Button>
              <Tooltip title={!canEditScore ? blockReason : undefined}>
                <Button
                  type="primary"
                  loading={loading}
                  disabled={!canEditScore}
                  onClick={() => void handleOk()}
                >
                  {editingDoc ? 'Lưu bản nháp' : 'Tạo bản nháp'}
                </Button>
              </Tooltip>
            </div>
          </div>
        }
      >
        <Descriptions bordered size="small" column={2} className="mb-3">
          <Descriptions.Item label="Học viên">{studentName}</Descriptions.Item>
          <Descriptions.Item label="Mã học viên">{studentCode}</Descriptions.Item>
          {course && (
            <Descriptions.Item label="Khóa học" span={2}>
              <span className="font-medium text-slate-800">
                {course.code} — {course.title}
              </span>
            </Descriptions.Item>
          )}
          {targetEnrollment && (
            <Descriptions.Item label="Trạng thái học viên" span={2}>
              {targetEnrollment.status === 'COMPLETED' && targetEnrollment.completionResult ? (
                <Tag color="purple">
                  Hoàn thành ({targetEnrollment.completionResult === 'PASSED' ? 'Đạt' : 'Không đạt'})
                </Tag>
              ) : (
                <EnrollmentStatusTag status={targetEnrollment.status} />
              )}
            </Descriptions.Item>
          )}
        </Descriptions>

        {/* Chú thích khi khóa học chưa gắn chứng chỉ ngoài -> áp dụng phôi nội bộ của Trung tâm */}
        {!loadingRule && !activeRule && (
          <div className="mb-3 flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-[12px] text-blue-800">
            <InfoCircleOutlined className="mt-0.5 text-blue-500 shrink-0" />
            <span>
              Đang áp dụng phôi <strong>Chứng nhận nội bộ của {CENTER_BRANDING.nameVi}</strong>.
              Bạn có thể nhập các đầu điểm thành phần bên dưới hoặc gắn chứng chỉ chuẩn (IELTS,
              TOEIC, VSTEP...) trong phần thông tin khóa học.
            </span>
          </div>
        )}

        {!canEditScore && blockReason && (
          <Alert
            type="warning"
            showIcon
            className="mb-3"
            message="Không thể nhập / lưu điểm"
            description={blockReason}
          />
        )}

        <Form form={form} layout="vertical" disabled={!canEditScore}>
          <Tabs
            defaultActiveKey="scores"
            size="small"
            items={[
              {
                key: 'scores',
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <FormOutlined /> Điểm số & Xếp loại
                  </span>
                ),
                children: (
                  <div className="pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-3">
                      <Form.Item
                        name="documentKind"
                        label="Loại văn bằng"
                        rules={[{ required: true }]}
                      >
                        <Select
                          disabled={!canEditScore || Boolean(editingDoc)}
                          options={[
                            { value: 'CERTIFICATE', label: 'Chứng chỉ (Certificate)' },
                            { value: 'TRANSCRIPT', label: 'Bảng điểm (Transcript)' },
                          ]}
                        />
                      </Form.Item>

                      <Form.Item name="cefrLevel" label="Mức năng lực CEFR">
                        <Select
                          allowClear
                          placeholder="Tự động theo thang điểm"
                          options={CEFR_OPTIONS}
                        />
                      </Form.Item>

                      <Form.Item name="overallResult" label="Kết quả xếp loại">
                        <Select
                          allowClear
                          placeholder="Chọn kết quả..."
                          options={RESULT_OPTIONS}
                        />
                      </Form.Item>
                    </div>

                    {/* KHUNG ĐIỂM THEO QUY ƯỚC CHUẨN CỦA KHÓA HỌC */}
                    {activeRule ? (
                      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 mb-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                          <span className="text-[13px] font-semibold text-slate-800">
                            Khung điểm chuẩn: {activeRule.name}
                          </span>
                          <Tag color="geekblue" className="!m-0 text-[11px]">
                            {activeRule.method === 'SUM' && 'Tính tổng (SUM)'}
                            {activeRule.method === 'AVERAGE_ROUND_HALF' &&
                              'Trung bình làm tròn 0.5'}
                            {activeRule.method === 'WEIGHTED_AVERAGE' &&
                              'Trung bình có trọng số'}
                          </Tag>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
                          {activeRule.columns.map((col) => (
                            <Form.Item
                              key={col.key}
                              name={['ruleScores', col.key]}
                              label={
                                <span className="text-[12.5px]">
                                  {col.label}{' '}
                                  <Text type="secondary" className="text-[11px]">
                                    ({col.min}–{col.max}, bước {col.step}
                                    {col.weight != null ? ` • w=${col.weight}` : ''}
                                    {col.optional ? ' • tùy chọn' : ''})
                                  </Text>
                                </span>
                              }
                              rules={[
                                {
                                  required: !col.optional,
                                  message: `Vui lòng nhập điểm ${col.label}`,
                                },
                              ]}
                            >
                              <InputNumber
                                min={col.min}
                                max={col.max}
                                step={col.step}
                                placeholder={`${col.min} – ${col.max}`}
                                className="w-full"
                              />
                            </Form.Item>
                          ))}
                        </div>

                        <div className="mt-2 pt-3 border-t border-slate-200/80">
                          <Form.Item
                            name={['ruleScores', activeRule.totalColumn.key]}
                            label={
                              <span className="font-semibold text-slate-700">
                                {activeRule.totalColumn.label}{' '}
                                <Text type="secondary" className="font-normal text-[11px]">
                                  (Thang {activeRule.totalColumn.min}–{activeRule.totalColumn.max}{' '}
                                  - Tự động tính)
                                </Text>
                              </span>
                            }
                            className="!mb-0"
                          >
                            <InputNumber
                              min={activeRule.totalColumn.min}
                              max={activeRule.totalColumn.max}
                              step={activeRule.totalColumn.step}
                              className="w-full font-semibold"
                              placeholder="Tự động tính từ các điểm thành phần"
                            />
                          </Form.Item>
                        </div>
                      </div>
                    ) : (
                      /* KHUNG NHẬP TỰ DO / CHỨNG NHẬN NỘI BỘ TRUNG TÂM */
                      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 mb-2">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[12.5px] font-semibold text-slate-700">
                            Bảng điểm thành phần (Chứng nhận Trung tâm)
                          </span>
                          <Button
                            type="link"
                            size="small"
                            disabled={!canEditScore}
                            onClick={() => {
                              const presetComponents =
                                INTERNAL_CERTIFICATE_PRESETS.CENTER_COMPLETION.scoreScale.components.map(
                                  (c) => ({ skill: c.labelVi, score: undefined }),
                                );
                              form.setFieldValue('skillScores', presetComponents);
                            }}
                          >
                            Nạp 4 kỹ năng mẫu
                          </Button>
                        </div>

                        <Form.List name="skillScores">
                          {(fields, { add, remove }) => (
                            <div className="space-y-2">
                              {fields.map(({ key, name, ...restField }) => (
                                <div key={key} className="flex items-center gap-2">
                                  <Form.Item
                                    {...restField}
                                    name={[name, 'skill']}
                                    className="!mb-0 flex-1"
                                    rules={[{ required: true, message: 'Nhập tên cột điểm' }]}
                                  >
                                    <Input placeholder="VD: Listening, Reading, certificateScore..." />
                                  </Form.Item>
                                  <Form.Item
                                    {...restField}
                                    name={[name, 'score']}
                                    className="!mb-0 w-36"
                                    rules={[{ required: true, message: 'Nhập điểm' }]}
                                  >
                                    <InputNumber
                                      min={0}
                                      max={1000}
                                      step={0.5}
                                      placeholder="Điểm"
                                      className="w-full"
                                    />
                                  </Form.Item>
                                  <Button
                                    type="text"
                                    danger
                                    disabled={!canEditScore}
                                    icon={<DeleteOutlined />}
                                    onClick={() => remove(name)}
                                  />
                                </div>
                              ))}

                              <Button
                                type="dashed"
                                size="small"
                                disabled={!canEditScore}
                                icon={<PlusOutlined />}
                                onClick={() => add({ skill: '', score: undefined })}
                                className="mt-1"
                              >
                                Thêm cột điểm
                              </Button>
                            </div>
                          )}
                        </Form.List>
                      </div>
                    )}
                  </div>
                ),
              },
              {
                key: 'template',
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <CodeOutlined /> Tùy chỉnh mẫu in (Tùy chọn)
                  </span>
                ),
                children: (
                  <div className="pt-1 space-y-3">
                    <Alert
                      type="info"
                      showIcon
                      message="Nếu để trống, hệ thống tự động dùng phôi chứng chỉ của Trung tâm (hỗ trợ biến {{centerName}}, {{courseTitle}}, {{courseCode}}, {{studentName}}, {{studentCode}}, {{documentNo}}, {{issuedDate}}, {{signerName}}, {{cefrLevel}}, {{overallResult}}, {{scoresSummary}})."
                    />
                    <Form.Item name="templateHtml" label="Mẫu HTML riêng (Override)">
                      <TextArea
                        rows={6}
                        placeholder="<html><body>...</body></html>"
                        className="font-mono text-xs"
                      />
                    </Form.Item>
                    <Form.Item name="templateCss" label="CSS riêng (Override)">
                      <TextArea
                        rows={4}
                        placeholder=".cert-title { font-size: 28px; }"
                        className="font-mono text-xs"
                      />
                    </Form.Item>
                  </div>
                ),
              },
            ]}
          />
        </Form>
      </Drawer>

      {/* Modal xem trước mẫu chứng chỉ / bảng điểm */}
      <Modal
        open={previewOpen}
        onCancel={() => setPreviewOpen(false)}
        footer={null}
        width={860}
        title={`Xem trước mẫu — ${studentName} (${studentCode})`}
        destroyOnHidden
      >
        <iframe
          title="Certificate Preview"
          srcDoc={buildPreviewSrcDoc()}
          className="w-full h-[580px] rounded-lg border border-slate-200 bg-white"
        />
      </Modal>
    </>
  );
};

export default IssuedDocumentFormDrawer;
