import React, { useState } from 'react';
import type { ExamMatrixAvailability, ExamQuestionItem, ExamType } from '../../types';
import { DEFAULT_EXAM_CONFIGS } from '../../utils/matrixConstants';
import type { ValidationResult } from '../../utils/checklistValidation';
import { ManualPickerSection } from './ManualPickerSection';
import { MatrixConfigSection } from './MatrixConfigSection';
import { ChecklistCard } from './ChecklistCard';

interface Step2Props {
  testType: ExamType;
  targetTotalQuestions: number;
  selectedQuestions: ExamQuestionItem[];
  availability: ExamMatrixAvailability | null;
  validationResult: ValidationResult;
  showSaveDraft?: boolean;
  isDirty?: boolean;
  isSaving?: boolean;
  onAddQuestion: (q: ExamQuestionItem) => void;
  onAddQuestions?: (qs: ExamQuestionItem[]) => void;
  onRemoveQuestion: (id: number) => void;
  onRemoveQuestions?: (ids: number[]) => void;
  onAutoSelect: () => void;
  isAutoSelecting: boolean;
  onBack: () => void;
  onSaveDraft: () => void;
  onNext: () => void;
}

/**
 * Bước 2: Cấu hình và chọn câu hỏi (khớp Ảnh 3 & Ảnh 4).
 */
export const Step2_Questions: React.FC<Step2Props> = ({
  testType,
  targetTotalQuestions,
  selectedQuestions,
  availability,
  validationResult,
  showSaveDraft = true,
  isDirty = false,
  isSaving = false,
  onAddQuestion,
  onAddQuestions,
  onRemoveQuestion,
  onRemoveQuestions,
  onAutoSelect,
  isAutoSelecting,
  onBack,
  onSaveDraft,
  onNext,
}) => {
  const [method, setMethod] = useState<'MANUAL' | 'MATRIX'>('MANUAL');

  const targetTotal =
    testType === 'FULL_MOCK_TEST'
      ? DEFAULT_EXAM_CONFIGS.FULL_MOCK_TEST.totalQuestions
      : (targetTotalQuestions || DEFAULT_EXAM_CONFIGS.DIAGNOSTIC.totalQuestions);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 320px', gap: '24px', alignItems: 'start', minWidth: 0 }}>
      {/* CỘT CHÍNH BÊN TRÁI: KHU VỰC CHỌN CÂU HỎI */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', minWidth: 0 }}>
        {/* Segmented Controls chọn phương thức */}
        <div>
          <div style={{ fontSize: '13px', fontWeight: 600, color: '#0F172A', marginBottom: '6px' }}>
            Phương thức chọn câu hỏi
          </div>


          <div className="segmented-control">
            <button
              type="button"
              className={`segmented-btn ${method === 'MANUAL' ? 'active' : ''}`}
              onClick={() => setMethod('MANUAL')}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span>Chọn thủ công</span>
              </span>
            </button>

            <button
              type="button"
              className={`segmented-btn ${method === 'MATRIX' ? 'active' : ''}`}
              onClick={() => setMethod('MATRIX')}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span>Tự động theo ma trận</span>
              </span>
            </button>
          </div>
        </div>

        {/* Nội dung theo phương thức */}
        {method === 'MANUAL' ? (
          <ManualPickerSection
            selectedQuestions={selectedQuestions}
            targetTotal={targetTotal}
            onAddQuestion={onAddQuestion}
            onAddQuestions={onAddQuestions}
            onRemoveQuestion={onRemoveQuestion}
            onRemoveQuestions={onRemoveQuestions}
          />
        ) : (
          <MatrixConfigSection
            testType={testType}
            targetTotal={targetTotal}
            selectedQuestions={selectedQuestions}
            availability={availability}
            onAutoSelect={onAutoSelect}
            isAutoSelecting={isAutoSelecting}
          />
        )}
      </div>

      {/* CỘT PHỤ BÊN PHẢI: CHECKLIST CARD KIỂM TRA TRƯỚC KHI LƯU */}
      <div>
        <ChecklistCard validationResult={validationResult} />
      </div>

      {/* Action Footer */}
      <div className="wizard-footer" style={{ gridColumn: '1 / -1' }}>
        <button type="button" className="btn-outline-gray" onClick={onBack}>
          &lt; Quay lại
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {showSaveDraft && (
            <button
              type="button"
              className="btn-outline-gray"
              onClick={onSaveDraft}
              disabled={isSaving || !isDirty}
            >
              Lưu bản nháp
            </button>
          )}
          <button
            type="button"
            className="btn-primary-orange"
            disabled={!validationResult.isAllPassed}
            onClick={onNext}
          >
            <span>Tiếp tục</span>
            <span>&gt;</span>
          </button>
        </div>
      </div>
    </div>
  );
};

