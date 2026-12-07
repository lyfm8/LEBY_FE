import React, { useState, useEffect } from 'react';
import { FileText, Layers, X } from 'lucide-react';
import type { QuestionCreateType } from '../../utils/navigation';
import '../../admin-question.css';

interface QuestionTypeChoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  partId?: number | null;
  partName?: string | null;
  onSelectType: (type: QuestionCreateType) => void;
}

const isGroupRecommended = (partId?: number | null, partName?: string | null): boolean => {
  if (partName) {
    const match = partName.match(/Part\s*([1-7])/i);
    if (match) {
      const num = Number(match[1]);
      return num === 3 || num === 4 || num === 6 || num === 7;
    }
  }
  return partId === 3 || partId === 4 || partId === 6 || partId === 7;
};

/**
 * Modal cho phép admin chọn loại câu hỏi (Câu hỏi đơn hoặc Chùm câu hỏi)
 * trước khi điều hướng sang trang biên soạn của Ngân hàng câu hỏi.
 */
export const QuestionTypeChoiceModal: React.FC<QuestionTypeChoiceModalProps> = ({
  isOpen,
  onClose,
  partId,
  partName,
  onSelectType,
}) => {
  const groupRecommended = isGroupRecommended(partId, partName);
  const standaloneRecommended = Boolean(partId || partName) && !groupRecommended;

  const [selectedType, setSelectedType] = useState<QuestionCreateType>(
    groupRecommended ? 'GROUP' : 'STANDALONE'
  );

  useEffect(() => {
    if (isOpen) {
      setSelectedType(groupRecommended ? 'GROUP' : 'STANDALONE');
    }
  }, [isOpen, groupRecommended]);

  if (!isOpen) return null;

  const isStandaloneSelected = selectedType === 'STANDALONE';
  const isGroupSelected = selectedType === 'GROUP';

  return (
    <div className="qtc-modal-overlay" onClick={onClose}>
      <div className="qtc-modal-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="qtc-modal-header">
          <div>
            <h3 className="qtc-modal-title">Chọn loại câu hỏi muốn tạo</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="qtc-modal-close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="qtc-modal-body">
          <button
            type="button"
            onClick={() => setSelectedType('STANDALONE')}
            aria-pressed={isStandaloneSelected}
            className={`qtc-choice-card ${isStandaloneSelected ? 'selected' : ''}`}
          >
            <div className="qtc-choice-top">
              <span className="qtc-choice-icon">
                <FileText size={18} />
              </span>
              {standaloneRecommended && (
                <span className="qtc-choice-badge">Phù hợp Part hiện tại</span>
              )}
            </div>
            <div className="qtc-choice-title">Câu hỏi đơn</div>
            <div className="qtc-choice-desc">
              Áp dụng cho Part 1, Part 2, Part 5.
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSelectedType('GROUP')}
            aria-pressed={isGroupSelected}
            className={`qtc-choice-card ${isGroupSelected ? 'selected' : ''}`}
          >
            <div className="qtc-choice-top">
              <span className="qtc-choice-icon">
                <Layers size={18} />
              </span>
              {groupRecommended && (
                <span className="qtc-choice-badge">Phù hợp Part hiện tại</span>
              )}
            </div>
            <div className="qtc-choice-title">Chùm câu hỏi</div>
            <div className="qtc-choice-desc">
              Áp dụng cho Part 3, Part 4, Part 6, Part 7.
            </div>
          </button>
        </div>

        <div className="qtc-modal-footer">
          <button type="button" onClick={onClose} className="qtc-btn-cancel">
            Hủy
          </button>
          <button
            type="button"
            onClick={() => onSelectType(selectedType)}
            className="qtc-btn-confirm"
          >
            Tạo câu hỏi mới
          </button>
        </div>
      </div>
    </div>
  );
};
