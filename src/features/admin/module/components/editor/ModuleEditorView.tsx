import React, { useEffect, useMemo, useState } from 'react';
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
  Search,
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
  allAbilities?: AbilityResponse[];
  onSave: (data: CreateModuleRequest, isEdit: boolean, id?: number) => Promise<void>;
  onCancel: () => void;
  onDelete?: (id: number) => void;
  isSubmitting: boolean;
}

export const ModuleEditorView: React.FC<ModuleEditorViewProps> = ({
  moduleId,
  existingModule,
  parts: partsProp,
  allAbilities: allAbilitiesProp,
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
  const [fallbackAllAbilities, setFallbackAllAbilities] = useState<AbilityResponse[]>([]);
  const [abilitySearch, setAbilitySearch] = useState<string>('');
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

  // Nạp toàn bộ Abilities xuyên Part làm fallback nếu component cha chưa kịp truyền allAbilities
  const effectiveAllAbilities = useMemo(
    () => (allAbilitiesProp && allAbilitiesProp.length > 0 ? allAbilitiesProp : fallbackAllAbilities),
    [allAbilitiesProp, fallbackAllAbilities]
  );

  useEffect(() => {
    if (allAbilitiesProp && allAbilitiesProp.length > 0) return;
    let isCancelled = false;

    const loadAllAcrossParts = async () => {
      const collected: AbilityResponse[] = [];
      for (const part of parts) {
        try {
          const raw = (await adminModuleService.getAbilities(part.id)) as unknown;
          const responseData = raw as { data?: AbilityResponse[] };
          const list: AbilityResponse[] = Array.isArray(raw)
            ? (raw as AbilityResponse[])
            : Array.isArray(responseData?.data)
            ? responseData.data
            : [];
          collected.push(...list);
        } catch {
          // Bỏ qua lỗi riêng lẻ của từng Part
        }
      }
      if (!isCancelled && collected.length > 0) {
        setFallbackAllAbilities(collected);
      }
    };

    void loadAllAcrossParts();
    return () => {
      isCancelled = true;
    };
  }, [allAbilitiesProp, parts]);

  // Tải Abilities theo Part được chọn, hoặc hiển thị toàn bộ Abilities 7 Part khi tạo Module tổng (partId === null)
  useEffect(() => {
    let isCancelled = false;

    if (selectedPartId) {
      const cachedForPart = effectiveAllAbilities.filter((ab) => ab.partId === Number(selectedPartId));
      if (cachedForPart.length > 0) {
        setAbilities(cachedForPart);
      }

      adminModuleService
        .getAbilities(Number(selectedPartId))
        .then((res) => {
          if (isCancelled) return;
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
          if (isCancelled) return;
          console.warn('Lỗi tải Năng lực theo Part:', err);
          setAbilities(cachedForPart);
        });
    } else {
      // Module tổng ôn toàn diện (Không chia Part): cho phép chọn Ability từ tất cả các Part
      setAbilities(effectiveAllAbilities);
    }

    return () => {
      isCancelled = true;
    };
  }, [selectedPartId, effectiveAllAbilities]);

  // Gom nhóm Abilities theo Part và lọc theo từ khóa khi đang ở chế độ Module tổng (Không chia Part)
  const groupedAbilitiesForAllParts = useMemo(() => {
    if (selectedPartId) return [];
    const partNameById = new Map<number, string>(parts.map((p) => [p.id, p.name]));
    const keyword = abilitySearch.trim().toLowerCase();

    const filtered = keyword
      ? abilities.filter((ab) => {
          const partName = (partNameById.get(ab.partId) || '').toLowerCase();
          return ab.name.toLowerCase().includes(keyword) || partName.includes(keyword);
        })
      : abilities;

    const map = new Map<number, { partId: number; partName: string; items: AbilityResponse[] }>();
    for (const ab of filtered) {
      const existingGroup = map.get(ab.partId);
      if (existingGroup) {
        existingGroup.items.push(ab);
      } else {
        map.set(ab.partId, {
          partId: ab.partId,
          partName: partNameById.get(ab.partId) || `Part ${ab.partId}`,
          items: [ab],
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => a.partId - b.partId);
  }, [selectedPartId, parts, abilities, abilitySearch]);

  // Khi người dùng chủ động đổi Part sang một Part cụ thể, loại bỏ các Ability cũ không thuộc Part mới
  const handlePartChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const raw = e.target.value;
    const nextPartId = raw === '' ? null : Number(raw);
    setAbilitySearch('');
    setValue('partId', nextPartId, { shouldDirty: true, shouldValidate: true });

    if (nextPartId !== null && selectedAbilityIds.length > 0 && effectiveAllAbilities.length > 0) {
      const validIdsForPart = new Set(
        effectiveAllAbilities.filter((ab) => ab.partId === nextPartId).map((ab) => ab.id)
      );
      const pruned = selectedAbilityIds.filter((id) => validIdsForPart.has(id));
      if (pruned.length !== selectedAbilityIds.length) {
        setSelectedAbilityIds(pruned);
        setValue('abilityIds', pruned, { shouldDirty: true, shouldValidate: true });
      }
    }
  };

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
                value={selectedPartId ?? ''}
                onChange={handlePartChange}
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
              <div className="ability-picker-header">
                <label className="form-label" style={{ margin: 0 }}>
                  Năng lực rèn luyện (Ability) <span className="text-red">*</span>
                  <span className="label-hint"> (Có thể chọn nhiều năng lực)</span>
                </label>
                {selectedAbilityIds.length > 0 && (
                  <span className="ability-selected-count">
                    Đã chọn {selectedAbilityIds.length}
                  </span>
                )}
              </div>

              {/* Ô tìm nhanh năng lực khi chọn Module tổng (hiển thị toàn bộ 7 Part) */}
              {!selectedPartId && abilities.length > 0 && (
                <div className="ability-picker-search">
                  <Search size={14} className="ability-picker-search-icon" />
                  <input
                    type="text"
                    className="ability-picker-search-input"
                    placeholder="Tìm nhanh năng lực theo tên hoặc Part..."
                    value={abilitySearch}
                    onChange={(e) => setAbilitySearch(e.target.value)}
                  />
                </div>
              )}

              {selectedPartId ? (
                abilities.length > 0 ? (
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
                    Part này hiện chưa có danh mục Năng lực.
                  </p>
                )
              ) : groupedAbilitiesForAllParts.length > 0 ? (
                <div className="abilities-grouped-scroll">
                  {groupedAbilitiesForAllParts.map((group) => (
                    <div key={group.partId} className="ability-part-group">
                      <div className="ability-part-group-title">{group.partName}</div>
                      <div className="abilities-chip-grid">
                        {group.items.map((ab) => {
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
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted text-sm italic">
                  {abilities.length === 0
                    ? 'Đang tải danh mục Năng lực toàn hệ thống...'
                    : `Không tìm thấy năng lực nào khớp "${abilitySearch}".`}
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
