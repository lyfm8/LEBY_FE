import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { moduleFormSchema, type ModuleFormValues } from '../../utils/schema';
import type { ModuleResponse, CreateModuleRequest } from '../../types';
import { adminModuleService } from '../../services/adminModuleService';
import type { PartResponse, AbilityResponse } from '@/features/admin/part/types';
import {
  Save,
  RotateCcw,
  Sliders,
  Layers,
  BookOpen,
  CheckCircle2,
  Trash2,
} from 'lucide-react';
import { ThresholdNumberInput } from './ThresholdNumberInput';

const DEFAULT_TOEIC_PARTS: PartResponse[] = [
  { id: 1, name: 'Part 1: Photographs', sections: 'LISTENING' },
  { id: 2, name: 'Part 2: Question-Response', sections: 'LISTENING' },
  { id: 3, name: 'Part 3: Conversations', sections: 'LISTENING' },
  { id: 4, name: 'Part 4: Talks', sections: 'LISTENING' },
  { id: 5, name: 'Part 5: Incomplete Sentences', sections: 'READING' },
  { id: 6, name: 'Part 6: Text Completion', sections: 'READING' },
  { id: 7, name: 'Part 7: Reading Comprehension', sections: 'READING' },
];

interface ModuleEditorViewProps {
  moduleId?: number; // Nếu có là edit, không có là create
  existingModule?: ModuleResponse | null;
  parts?: PartResponse[];
  onSave: (data: CreateModuleRequest, isEdit: boolean, id?: number) => Promise<void>;
  onCancel: () => void;
  onDelete?: (id: number) => void;
  isSubmitting: boolean;
}

export const ModuleEditorView: React.FC<ModuleEditorViewProps> = ({
  moduleId,
  existingModule,
  parts: partsProp,
  onSave,
  onCancel,
  onDelete,
  isSubmitting,
}) => {
  const isEdit = !!moduleId && !!existingModule;

  const [parts, setParts] = useState<PartResponse[]>(
    partsProp && partsProp.length > 0 ? partsProp : DEFAULT_TOEIC_PARTS
  );
  const [abilities, setAbilities] = useState<AbilityResponse[]>([]);
  const [selectedAbilityIds, setSelectedAbilityIds] = useState<number[]>([]);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isDirty },
  } = useForm<ModuleFormValues>({
    resolver: zodResolver(moduleFormSchema),
    defaultValues: {
      title: '',
      type: 'THEORY',
      sequence: 1,
      status: 'DRAFT',
      defaultPassScore: 65,
      requiredCompletionRate: 80,
      descriptions: '',
      partId: null,
      abilityIds: [],
    },
  });

  const selectedPartId = watch('partId');

  // Đồng bộ khi partsProp từ cha thay đổi
  useEffect(() => {
    if (partsProp && partsProp.length > 0) {
      setParts(partsProp);
    }
  }, [partsProp]);

  // Luôn thử tải danh sách Parts mới nhất từ API /api/admin/parts
  useEffect(() => {
    adminModuleService
      .getParts()
      .then((res) => {
        const raw = res as unknown;
        const responseData = raw as { data?: PartResponse[] | { data?: PartResponse[] } };
        const list: PartResponse[] = Array.isArray(raw)
          ? (raw as PartResponse[])
          : Array.isArray(responseData?.data)
          ? responseData.data
          : Array.isArray((responseData?.data as { data?: PartResponse[] })?.data)
          ? (responseData.data as { data: PartResponse[] }).data
          : [];
        if (list.length > 0) {
          setParts(list);
        }
      })
      .catch((err: unknown) => {
        console.warn('Không thể nạp Parts từ API, dùng fallback danh sách chuẩn:', err);
      });
  }, []);

  // Tải Abilities theo Part được chọn
  useEffect(() => {
    if (selectedPartId) {
      adminModuleService
        .getAbilities(Number(selectedPartId))
        .then((res) => {
          const raw = res as unknown;
          const responseData = raw as { data?: AbilityResponse[] };
          const list: AbilityResponse[] = Array.isArray(raw)
            ? (raw as AbilityResponse[])
            : Array.isArray(responseData?.data)
            ? responseData.data
            : [];
          setAbilities(list);
        })
        .catch((err: unknown) => {
          console.warn('Lỗi tải Năng lực theo Part:', err);
          setAbilities([]);
        });
    } else {
      setAbilities([]);
    }
  }, [selectedPartId]);

  // Tạo giá trị mặc định cho form tạo mới hoặc khôi phục lại giá trị gốc khi chỉnh sửa
  const buildInitialFormValues = (mod?: ModuleResponse | null): ModuleFormValues => {
    if (mod) {
      return {
        title: mod.title,
        type: mod.type,
        sequence: mod.sequence,
        status: mod.status,
        defaultPassScore: mod.defaultPassScore ?? 65,
        requiredCompletionRate: mod.requiredCompletionRate ?? 80,
        descriptions: mod.descriptions || '',
        partId: mod.partId,
        abilityIds: mod.abilityIds || [],
      };
    }
    return {
      title: '',
      type: 'THEORY',
      sequence: 1,
      status: 'DRAFT',
      defaultPassScore: 65,
      requiredCompletionRate: 80,
      descriptions: '',
      partId: null,
      abilityIds: [],
    };
  };

  // Nạp dữ liệu khi edit hoặc reset khi tạo mới
  useEffect(() => {
    if (isEdit && existingModule) {
      const initialValues = buildInitialFormValues(existingModule);
      setSelectedAbilityIds(initialValues.abilityIds);
      reset(initialValues);
    } else {
      setSelectedAbilityIds([]);
      reset(buildInitialFormValues(null));
    }
  }, [isEdit, existingModule, reset]);

  // Chế độ sửa: Hoàn tác các thay đổi cục bộ về dữ liệu gốc; Chế độ tạo mới: Xác nhận bỏ nháp trước khi thoát
  const handleSecondaryAction = () => {
    if (isEdit && existingModule) {
      if (!isDirty || isSubmitting) return;
      const initialValues = buildInitialFormValues(existingModule);
      setSelectedAbilityIds(initialValues.abilityIds);
      reset(initialValues);
      return;
    }
    if (isDirty) {
      const confirmed = window.confirm(
        'Bạn có thay đổi chưa lưu. Bạn có chắc chắn muốn hủy tạo mô-đun mới không?'
      );
      if (!confirmed) return;
    }
    onCancel();
  };

  const isSaveDisabled = isSubmitting || (isEdit && !isDirty);
  const isSecondaryDisabled = isSubmitting || (isEdit && !isDirty);

  const toggleAbility = (id: number) => {
    const updated = selectedAbilityIds.includes(id)
      ? selectedAbilityIds.filter((item) => item !== id)
      : [...selectedAbilityIds, id];
    setSelectedAbilityIds(updated);
    setValue('abilityIds', updated, { shouldDirty: true, shouldValidate: true });
  };

  const handleFormSubmit = async (values: ModuleFormValues) => {
    const payload: CreateModuleRequest = {
      title: values.title.trim(),
      type: values.type,
      sequence: values.sequence,
      status: values.status,
      defaultPassScore: values.defaultPassScore,
      requiredCompletionRate: values.requiredCompletionRate,
      descriptions: values.descriptions || '',
      partId: values.partId || null,
      abilityIds: selectedAbilityIds,
    };
    await onSave(payload, isEdit, moduleId);
  };

  return (
    <div className="editor-pane-container">
      {/* 1. Header Toolbar */}
      <div className="editor-pane-header">
        <div className="editor-header-left">
          <div className="badge-type-pill">
            <Layers size={15} />
            <span>{isEdit ? 'Chỉnh sửa Module' : 'Tạo Module Mới'}</span>
          </div>
          <h1 className="editor-main-title">
            {isEdit ? existingModule?.title : 'Thiết lập Thông tin Mô-đun Học tập'}
          </h1>
        </div>

        <div className="editor-header-right">
          {isEdit && onDelete && (
            <button
              type="button"
              className="btn-danger-outline"
              onClick={() => onDelete(moduleId)}
              title="Xóa Module"
            >
              <Trash2 size={15} />
              <span>Xóa Module</span>
            </button>
          )}

          <button
            type="button"
            className="btn-secondary"
            onClick={handleSecondaryAction}
            disabled={isSecondaryDisabled}
            title={isEdit ? 'Hoàn tác thay đổi chưa lưu' : 'Hủy tạo mô-đun mới'}
          >
            <RotateCcw size={15} />
            <span>{isEdit ? 'Hoàn tác' : 'Hủy'}</span>
          </button>

          <button
            type="button"
            className="btn-primary"
            onClick={handleSubmit(handleFormSubmit)}
            disabled={isSaveDisabled}
            title={isEdit && !isDirty ? 'Chưa có thay đổi để lưu' : undefined}
          >
            <Save size={15} />
            <span>
              {isSubmitting ? 'Đang lưu...' : isEdit ? 'Lưu thay đổi' : 'Tạo Module'}
            </span>
          </button>
        </div>
      </div>

      {/* 2. Form Content */}
      <form onSubmit={handleSubmit(handleFormSubmit)} className="editor-pane-body" noValidate>
        <div className="editor-form-grid">
          {/* Card 1: Thông tin cơ bản */}
          <div className="editor-card">
            <div className="card-header-row">
              <BookOpen size={16} className="text-orange" />
              <h3 className="card-section-title">Thông tin chung</h3>
            </div>

            <div className="form-group">
              <label className="form-label">
                Tên Module <span className="text-red">*</span>
              </label>
              <input
                {...register('title')}
                type="text"
                className="form-input"
                placeholder="VD: TOEIC Part 1 - Tổng quan & Kỹ năng cốt lõi"
              />
              {errors.title && <p className="form-error">{errors.title.message}</p>}
            </div>

            <div className="form-row-2">
              <div className="form-group">
                <label className="form-label">Loại Module</label>
                <select {...register('type')} className="form-input">
                  <option value="THEORY">Lý thuyết (Theory)</option>
                  <option value="PRACTICE">Luyện tập (Practice)</option>
                  <option value="EXAM">Đề thi (Exam)</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">
                  Thứ tự hiển thị (Sư phạm) <span className="text-red">*</span>
                </label>
                <input
                  {...register('sequence', { valueAsNumber: true })}
                  type="number"
                  min="1"
                  className="form-input"
                />
                {errors.sequence && <p className="form-error">{errors.sequence.message}</p>}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Trạng thái xuất bản</label>
              <div className="radio-pill-group">
                <label
                  className={`radio-pill ${watch('status') === 'DRAFT' ? 'selected' : ''}`}
                >
                  <input type="radio" value="DRAFT" {...register('status')} />
                  <span>Bản nháp (Draft)</span>
                </label>
                <label
                  className={`radio-pill ${
                    watch('status') === 'PUBLISHED' ? 'selected' : ''
                  }`}
                >
                  <input type="radio" value="PUBLISHED" {...register('status')} />
                  <span>Đã xuất bản (Published)</span>
                </label>
                <label
                  className={`radio-pill ${
                    watch('status') === 'ARCHIVED' ? 'selected' : ''
                  }`}
                >
                  <input type="radio" value="ARCHIVED" {...register('status')} />
                  <span>Tạm ẩn (Archived)</span>
                </label>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Mô tả mục tiêu bài học</label>
              <textarea
                {...register('descriptions')}
                rows={3}
                className="form-input textarea"
                placeholder="Cung cấp mục tiêu rèn luyện và chuẩn kiến thức cần đạt..."
              />
            </div>
          </div>

          {/* Card 2: Part & Năng lực (Ability) */}
          <div className="editor-card">
            <div className="card-header-row">
              <Layers size={16} className="text-orange" />
              <h3 className="card-section-title">Phần thi & Năng lực mục tiêu</h3>
            </div>

            <div className="form-group">
              <label className="form-label">Phần thi TOEIC (Part)</label>
              <select
                {...register('partId', {
                  setValueAs: (v) => (v === '' ? null : Number(v)),
                })}
                className="form-input"
              >
                <option value="">Tổng ôn toàn diện (Không chia Part)</option>
                {parts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sections})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">
                Năng lực rèn luyện (Ability) <span className="text-red">*</span>
                <span className="label-hint"> (Có thể chọn nhiều năng lực)</span>
              </label>

              {abilities.length > 0 ? (
                <div className="abilities-chip-grid">
                  {abilities.map((ab) => {
                    const isSelected = selectedAbilityIds.includes(ab.id);
                    return (
                      <button
                        key={ab.id}
                        type="button"
                        onClick={() => toggleAbility(ab.id)}
                        className={`ability-chip ${isSelected ? 'selected' : ''}`}
                      >
                        {isSelected && <CheckCircle2 size={13} />}
                        <span>{ab.name}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-muted text-sm italic">
                  {selectedPartId
                    ? 'Part này hiện chưa có danh mục Năng lực.'
                    : 'Vui lòng chọn Part ở trên để hiển thị danh sách Năng lực.'}
                </p>
              )}
              {errors.abilityIds && <p className="form-error">{errors.abilityIds.message}</p>}
            </div>
          </div>

          {/* Card 3: Tham số nghiệp vụ động */}
          <div className="editor-card full-width">
            <div className="card-header-row">
              <Sliders size={16} className="text-orange" />
              <h3 className="card-section-title">
                Tham số nghiệp vụ động (Cho phép tùy chỉnh 100%)
              </h3>
            </div>

            <div className="form-row-2 thresholds-row">
              {/* Điểm đỗ mặc định bài thi vượt ải */}
              <div className="threshold-box">
                <label className="form-label font-bold">
                  1. Điểm đỗ mặc định bài thi vượt ải
                </label>
                <div style={{ marginTop: '0.35rem' }}>
                  {/* Ô nhập số trực tiếp cho điểm đỗ mặc định (50-100đ) */}
                  <ThresholdNumberInput
                    value={watch('defaultPassScore')}
                    onChange={(val) =>
                      setValue('defaultPassScore', val, {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                    unit="đ"
                    min={50}
                    max={100}
                    size="large"
                    hasError={Boolean(errors.defaultPassScore)}
                    ariaLabel="Điểm đỗ mặc định bài thi vượt ải"
                  />
                </div>
                {errors.defaultPassScore && (
                  <p className="form-error">{errors.defaultPassScore.message}</p>
                )}
              </div>

              {/* Tỷ lệ hoàn thành bài học tối thiểu */}
              <div className="threshold-box">
                <label className="form-label font-bold">
                  2. Tỷ lệ bài giảng hoàn thành tối thiểu
                </label>
                <div style={{ marginTop: '0.35rem' }}>
                  {/* Ô nhập số trực tiếp cho tỷ lệ hoàn thành bài giảng (50-100%) */}
                  <ThresholdNumberInput
                    value={watch('requiredCompletionRate')}
                    onChange={(val) =>
                      setValue('requiredCompletionRate', val, {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                    unit="%"
                    min={50}
                    max={100}
                    size="large"
                    hasError={Boolean(errors.requiredCompletionRate)}
                    ariaLabel="Tỷ lệ bài giảng hoàn thành tối thiểu"
                  />
                </div>
                {errors.requiredCompletionRate && (
                  <p className="form-error">
                    {errors.requiredCompletionRate.message}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </form>

      {/* 3. Thanh thao tác cố định phía dưới để lưu hoặc hoàn tác nhanh sau khi cuộn */}
      <div className="editor-pane-footer">
        <div className={`editor-dirty-status ${isDirty ? 'is-dirty' : ''}`}>
          <span className="editor-dirty-dot" />
          <span>
            {isEdit
              ? isDirty
                ? 'Có thay đổi chưa lưu'
                : 'Chưa có thay đổi mới'
              : isDirty
              ? 'Đang soạn thảo mô-đun mới'
              : 'Nhập thông tin bắt buộc để tạo mô-đun'}
          </span>
        </div>

        <div className="editor-footer-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={handleSecondaryAction}
            disabled={isSecondaryDisabled}
          >
            <RotateCcw size={15} />
            <span>{isEdit ? 'Hoàn tác' : 'Hủy'}</span>
          </button>

          <button
            type="button"
            className="btn-primary"
            onClick={handleSubmit(handleFormSubmit)}
            disabled={isSaveDisabled}
          >
            <Save size={15} />
            <span>
              {isSubmitting ? 'Đang lưu...' : isEdit ? 'Lưu thay đổi' : 'Tạo Module'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
