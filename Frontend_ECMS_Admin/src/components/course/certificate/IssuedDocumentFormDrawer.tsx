// src/components/course/certificate/IssuedDocumentFormDrawer.tsx
import { useEffect, useMemo, useState } from 'react';
import {
  Drawer,
  Form,
  Input,
  InputNumber,
  Button,
  Alert,
  Descriptions,
  Tooltip,
  Typography,
} from 'antd';
import {
  FormOutlined,
  PlusOutlined,
  DeleteOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import type {
  IssuedDocumentResponse,
  DocumentKind,
  IssueDocumentRequest,
  UpdateDraftDocumentRequest,
} from '../../../services/types/cetificate/issuedDocument';
import type { EnrollmentResponse } from '@/services/types/enrollment';
import type { CourseDetailResponse } from '@/services/types/course';
import { ENROLLMENT_STATUS_LABEL } from '@/constants/enrollment';
import {
  calculateRuleTotalScore,
  getCertificateScoreRule,
} from '@/constants/certificate-score-rules';
import {
  CENTER_BRANDING,
  INTERNAL_CERTIFICATE_PRESETS,
} from '@/constants/certificateTemplate';
import { certificateTypeApi } from '@/services/api/certificate/certificate_type';

const { Text } = Typography;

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

function getConfiguredScoreKeys(
  course: CourseDetailResponse | undefined,
  activeRule: ReturnType<typeof getCertificateScoreRule>,
): string[] {
  if (activeRule) {
    return activeRule.columns.map((c) => c.key);
  }
  const config = course?.certificateConfig as Record<string, unknown> | null | undefined;
  if (config) {
    const rawList = (config.columns ?? config.components ?? config.scoreColumns) as unknown;
    if (Array.isArray(rawList) && rawList.length > 0) {
      const keys = rawList
        .map((item) => {
          if (typeof item === 'string') return item.trim();
          if (item && typeof item === 'object') {
            const obj = item as Record<string, unknown>;
            return String(obj.key ?? obj.label ?? obj.labelVi ?? obj.name ?? '').trim();
          }
          return '';
        })
        .filter(Boolean);
      if (keys.length > 0) return keys;
    }
  }
  return INTERNAL_CERTIFICATE_PRESETS.CENTER_COMPLETION.scoreScale.components.map((c) => c.labelVi);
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
  const [loadingRule, setLoadingRule] = useState(false);
  const effectiveCertTypeId = useMemo(
    () => editingDoc?.certificateTypeId ?? certificateTypeId ?? null,
    [editingDoc?.certificateTypeId, certificateTypeId],
  );
  const effectiveCertTypeCode = useMemo(
    () => editingDoc?.certificateTypeCode ?? certificateTypeCode ?? null,
    [editingDoc?.certificateTypeCode, certificateTypeCode],
  );

  useEffect(() => {
    if (!open) return;
    setResolvedRuleCode(effectiveCertTypeCode ?? null);
    if (!effectiveCertTypeId) {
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
      })
      .catch(() => {
        // Fallback giữ nguyên code đã có từ prop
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

  const isEnrollmentEligible = !targetEnrollment || targetEnrollment.status === 'ACTIVE';
  const isCourseEligible = course?.status === 'ONGOING' || course?.status === 'FINISHED';

  const isDocumentEditable = !editingDoc || editingDoc.status === 'DRAFT';
  const canEditScore = isCourseEligible && isEnrollmentEligible && isDocumentEditable && !scoreEditingLocked;

  const blockReason = !targetEnrollment
    ? ''
    : !isEnrollmentEligible
      ? `Học viên đang ở trạng thái "${ENROLLMENT_STATUS_LABEL[targetEnrollment.status] ?? targetEnrollment.status}". Chỉ nhập điểm cho học viên đang học (ACTIVE).`
      : !isCourseEligible
        ? 'Chỉ nhập điểm khi khóa học đang diễn ra (ONGOING) hoặc đã kết thúc (FINISHED).'
        : scoreEditingLocked
          ? 'Bảng điểm chứng chỉ đang chờ duyệt hoặc đã được duyệt. Chỉ có thể chỉnh sửa sau khi ADMIN mở lại bảng điểm.'
          : !isDocumentEditable
            ? `Văn bằng hiện đang ở trạng thái "${editingDoc?.status}", không thể chỉnh sửa điểm.`
            : '';

  useEffect(() => {
    if (!open || loadingRule) return;

    form.resetFields();
    const existingScores = editingDoc?.scores ?? {};

    if (editingDoc && Object.keys(existingScores).length > 0) {
      const totalKey = activeRule?.totalColumn.key;
      const skillEntries: SkillScoreItem[] = Object.entries(existingScores)
        .filter(([key]) => !totalKey || key !== totalKey)
        .map(([skill, val]) => ({
          skill,
          score: typeof val === 'number' ? val : Number(val) || undefined,
        }));

      form.setFieldsValue({
        skillScores: skillEntries,
        totalScore: totalKey && typeof existingScores[totalKey] === 'number'
          ? existingScores[totalKey]
          : undefined,
      });
    } else {
      const configuredKeys = getConfiguredScoreKeys(course, activeRule);
      form.setFieldsValue({
        skillScores: configuredKeys.map((skill) => ({ skill, score: undefined })),
        totalScore: undefined,
      });
    }
  }, [open, loadingRule, activeRule, editingDoc, course, form]);

  const watchedSkills = Form.useWatch('skillScores', form) as SkillScoreItem[] | undefined;

  useEffect(() => {
    if (!activeRule || !Array.isArray(watchedSkills)) return;
    const scoreObj: Record<string, number | undefined> = {};
    watchedSkills.forEach((item) => {
      const k = item?.skill?.trim();
      if (k && typeof item.score === 'number' && !Number.isNaN(item.score)) {
        scoreObj[k] = item.score;
      }
    });
    const computed = calculateRuleTotalScore(activeRule, scoreObj);
    if (computed !== undefined) {
      form.setFieldValue('totalScore', computed);
    }
  }, [watchedSkills, activeRule, form]);

  const handleOk = async () => {
    if (!canEditScore) return;
    try {
      const raw = await form.validateFields();
      const scoresMap: Record<string, number> = {};
      const skillScores: SkillScoreItem[] = raw.skillScores ?? [];

      skillScores.forEach((item) => {
        const key = item.skill?.trim();
        if (key && item.score !== undefined && item.score !== null) {
          scoresMap[key] = Number(item.score);
        }
      });

      if (activeRule && typeof raw.totalScore === 'number' && !Number.isNaN(raw.totalScore)) {
        scoresMap[activeRule.totalColumn.key] = Number(raw.totalScore);
      }

      if (editingDoc) {
        await onUpdateDraft(editingDoc.id, {
          scores: scoresMap,
        });
      } else if (targetEnrollment) {
        await onCreateDraft({
          enrollmentId: targetEnrollment.enrollmentId,
          documentKind: defaultKind,
          scores: scoresMap,
        });
      }
    } catch (err) {
      if ((err as { errorFields?: unknown }).errorFields) return;
    }
  };

  const studentName = editingDoc?.studentName ?? targetEnrollment?.studentName ?? '—';
  const studentCode = editingDoc?.studentCode ?? targetEnrollment?.studentCode ?? '—';

  return (
    <Drawer
      open={open}
      onClose={onCancel}
      width={600}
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
        <span className="text-[15px] font-semibold text-slate-800">
          Bảng điểm
        </span>
      }
      footer={
        <div className="flex items-center justify-between gap-2">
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
                {editingDoc ? 'Lưu' : 'Tạo bản nháp'}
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
      </Descriptions>

      {!loadingRule && !activeRule && (
        <div className="mb-3 flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-[12px] text-blue-800">
          <InfoCircleOutlined className="mt-0.5 text-blue-500 shrink-0" />
          <span>
            Đang áp dụng cấu trúc điểm mặc định của <strong>{CENTER_BRANDING.nameVi}</strong>.
            Bạn có thể chỉnh sửa, xóa hoặc thêm cột điểm tùy theo khóa học.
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
        <div className="flex items-center gap-1.5 text-[14px] font-semibold text-slate-800 mb-3">
          <FormOutlined />
          <span>Điểm số</span>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[12.5px] font-semibold text-slate-700">
              {activeRule ? `Cấu trúc bảng điểm: ${activeRule.name}` : 'Cấu trúc bảng điểm'}
            </span>
            <Button
              type="link"
              size="small"
              disabled={!canEditScore}
              onClick={() => {
                const configuredKeys = getConfiguredScoreKeys(course, activeRule);
                form.setFieldValue(
                  'skillScores',
                  configuredKeys.map((skill) => ({ skill, score: undefined })),
                );
              }}
            >
              Khôi phục cột mặc định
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
                        max={activeRule?.totalColumn.max ?? 1500}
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

          {activeRule && (
            <div className="mt-3 pt-3 border-t border-slate-200/80">
              <Form.Item
                name="totalScore"
                label={
                  <span className="font-semibold text-slate-700">
                    {activeRule.totalColumn.label}{' '}
                    <Text type="secondary" className="font-normal text-[11px]">
                      (Thang {activeRule.totalColumn.min}–{activeRule.totalColumn.max})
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
          )}
        </div>
      </Form>
    </Drawer>
  );
};

export default IssuedDocumentFormDrawer;
