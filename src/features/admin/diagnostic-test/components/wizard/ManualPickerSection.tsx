import React, { useState, useEffect, useCallback } from 'react';
import { Search, Trash2, GripVertical, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { useToast } from '@/core/ui';
import { adminQuestionService } from '@/features/admin/question/services/adminQuestionService';
import type { QuestionDetail, QuestionListItem } from '@/features/admin/question/types';
import type { ExamQuestionItem } from '../../types';

interface ManualPickerSectionProps {
  selectedQuestions: ExamQuestionItem[];
  targetTotal: number;
  onAddQuestion: (question: ExamQuestionItem) => void;
  onAddQuestions?: (questions: ExamQuestionItem[]) => void;
  onRemoveQuestion: (questionId: number) => void;
  onRemoveQuestions?: (questionIds: number[]) => void;
  onReorderQuestions?: (newQuestions: ExamQuestionItem[]) => void;
}

function mapGroupDetailToExamItems(detail: QuestionDetail, startOrder: number): ExamQuestionItem[] {
  const partNo = detail.partId || 1;
  return (detail.items || [])
    .filter((it): it is typeof it & { id: number } => typeof it.id === 'number' && it.id > 0)
    .map((it, idx) => ({
      questionId: it.id,
      orderNo: startOrder + idx,
      points: 5,
      questionCode: formatQuestionCode(partNo, it.id),
      questionName: it.name || `${detail.name} - Câu ${idx + 1}`,
      partId: detail.partId,
      partNumber: partNo,
      partName: detail.partName || `Part ${partNo}`,
      section: detail.section || 'LISTENING',
      difficulty: it.difficulty ?? detail.difficulty,
      abilityNames: [],
    }));
}

function formatQuestionCode(partId: number | undefined, questionId: number): string {
  const partNo = partId || 1;
  return `Q-P${partNo}-${String(questionId).padStart(4, '0')}`;
}

/**
 * Giao diện Bước 2 - Phương thức A: Chọn câu hỏi thủ công từ Question Bank.
 * Bố cục: Cột trái nhỏ gọn cho Câu hỏi đã chọn, cột phải rộng rãi cho Ngân hàng câu hỏi.
 */
export const ManualPickerSection: React.FC<ManualPickerSectionProps> = ({
  selectedQuestions,
  targetTotal,
  onAddQuestion,
  onAddQuestions,
  onRemoveQuestion,
  onRemoveQuestions,
}) => {
  const toast = useToast();
  // State ngân hàng câu hỏi
  const [bankQuestions, setBankQuestions] = useState<QuestionListItem[]>([]);
  const [totalBankItems, setTotalBankItems] = useState(0);
  const [loading, setLoading] = useState(false);
  const [groupChildrenCache, setGroupChildrenCache] = useState<Record<number, ExamQuestionItem[]>>({});
  const [loadingGroupId, setLoadingGroupId] = useState<number | null>(null);

  // Bộ lọc ngân hàng
  const [searchKeyword, setSearchKeyword] = useState('');
  const [selectedPartId, setSelectedPartId] = useState<number | undefined>(undefined);
  const [page, setPage] = useState(0);
  const pageSize = 5;

  const fetchBankQuestions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminQuestionService.getQuestions({
        page,
        size: pageSize,
        keyword: searchKeyword.trim() || undefined,
        partId: selectedPartId ? Number(selectedPartId) : undefined,
      });

      if (res.data) {
        setBankQuestions(res.data);
        if (res.pagination) {
          setTotalBankItems(res.pagination.totalItems);
        }
      }
    } catch {
      // Fallback
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, searchKeyword, selectedPartId]);

  useEffect(() => {
    void fetchBankQuestions();
  }, [fetchBankQuestions]);

  const selectedIds = new Set(selectedQuestions.map((q) => q.questionId));

  const handleToggleQuestion = async (q: QuestionListItem) => {
    if (!q.isGroup) {
      if (selectedIds.has(q.id)) {
        onRemoveQuestion(q.id);
      } else {
        const partNo = q.partId || 1;
        const newItem: ExamQuestionItem = {
          questionId: q.id,
          orderNo: selectedQuestions.length + 1,
          points: 5,
          questionCode: formatQuestionCode(partNo, q.id),
          questionName: q.name,
          partId: q.partId,
          partNumber: partNo,
          partName: q.partName || `Part ${partNo}`,
          section: q.section || 'LISTENING',
          difficulty: q.difficulty,
          abilityNames: q.abilityNames || [],
        };
        onAddQuestion(newItem);
      }
      return;
    }

    if (loadingGroupId === q.id) return;

    let childItems = groupChildrenCache[q.id];
    if (!childItems) {
      setLoadingGroupId(q.id);
      try {
        const res = await adminQuestionService.getById(q.id);
        if (!res.data) {
          toast.error('Không tải được danh sách câu hỏi con của chùm.');
          return;
        }
        childItems = mapGroupDetailToExamItems(res.data, selectedQuestions.length + 1);
        if (childItems.length === 0) {
          toast.warning('Chùm câu hỏi này chưa có câu hỏi con hợp lệ.');
          return;
        }
        setGroupChildrenCache((prev) => ({ ...prev, [q.id]: childItems! }));
      } catch {
        toast.error('Không thể tải chi tiết chùm câu hỏi.');
        return;
      } finally {
        setLoadingGroupId(null);
      }
    }

    const childIds = childItems.map((it) => it.questionId);
    const allSelected = childIds.every((id) => selectedIds.has(id));
    if (allSelected) {
      if (onRemoveQuestions) {
        onRemoveQuestions(childIds);
      } else {
        childIds.forEach((id) => onRemoveQuestion(id));
      }
    } else {
      const missing = childItems.filter((it) => !selectedIds.has(it.questionId));
      if (onAddQuestions) {
        onAddQuestions(missing);
      } else {
        missing.forEach((item) => onAddQuestion(item));
      }
    }
  };

  return (
    <div className="manual-picker-grid">
      {/* CỘT TRÁI (NHỎ GỌN): CÂU HỎI ĐÃ CHỌN */}
      <div className="manual-picker-panel">
        <div className="manual-picker-panel__header">
          <div className="manual-picker-panel__title-wrap">
            <h3 className="manual-picker-panel__title">Câu hỏi đã chọn</h3>
            <span className="manual-picker-panel__subtitle">Kéo mép thay đổi thứ tự hiển thị.</span>
          </div>
          <span className="manual-picker-panel__selected-count">
            {selectedQuestions.length}/{targetTotal}
          </span>
        </div>

        {/* Danh sách đã chọn */}
        <div className="manual-selected-list">
          {selectedQuestions.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 12px', color: '#94A3B8', fontSize: '13px' }}>
              Chưa có câu hỏi nào được chọn vào bộ đề.
            </div>
          ) : (
            selectedQuestions.map((q) => (
              <div key={q.questionId} className="manual-selected-row">
                <GripVertical size={16} className="manual-selected-grip" />
                <span className="manual-selected-part-badge">Part {q.partNumber}</span>
                <span className="manual-selected-title" title={q.questionName}>
                  {q.questionName}
                </span>
                <button
                  type="button"
                  className="manual-selected-remove"
                  onClick={() => onRemoveQuestion(q.questionId)}
                  title="Xóa câu hỏi khỏi đề"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* CỘT PHẢI (RỘNG HƠN): NGÂN HÀNG CÂU HỎI */}
      <div className="manual-picker-panel">
        <div className="manual-picker-panel__header">
          <div className="manual-picker-panel__title-wrap">
            <h3 className="manual-picker-panel__title">Ngân hàng câu hỏi</h3>
            <span className="manual-picker-panel__subtitle">Chọn câu hỏi phù hợp để thêm vào đề.</span>
          </div>
          <span className="manual-picker-panel__count">
            {totalBankItems.toLocaleString()} câu
          </span>
        </div>

        {/* Filters */}
        <div className="manual-bank-filters">
          <div className="manual-bank-search-wrap">
            <Search size={15} style={{ position: 'absolute', left: '10px', top: '11px', color: '#94A3B8', pointerEvents: 'none' }} />
            <input
              type="text"
              className="exam-search-input manual-bank-search-input"
              placeholder="Tìm theo mã hoặc nội dung..."
              value={searchKeyword}
              onChange={(e) => {
                setSearchKeyword(e.target.value);
                setPage(0);
              }}
            />
          </div>

          <select
            className="exam-select manual-bank-part-select"
            value={selectedPartId || ''}
            onChange={(e) => {
              setSelectedPartId(e.target.value ? Number(e.target.value) : undefined);
              setPage(0);
            }}
          >
            <option value="">Tất cả Part</option>
            {[1, 2, 3, 4, 5, 6, 7].map((p) => (
              <option key={p} value={p}>
                Part {p}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="exam-btn-reset is-compact"
            onClick={() => {
              setSearchKeyword('');
              setSelectedPartId(undefined);
              setPage(0);
            }}
            title="Đặt lại bộ lọc"
          >
            <RotateCcw size={14} />
            <span>Đặt lại</span>
          </button>
        </div>

        {/* Danh sách câu hỏi dạng Card */}
        <div className="manual-bank-list">
          {loading ? (
            <div style={{ textAlign: 'center', padding: '30px', color: '#64748B', fontSize: '13px' }}>
              Đang tải câu hỏi...
            </div>
          ) : bankQuestions.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '30px', color: '#94A3B8', fontSize: '13px' }}>
              Không tìm thấy câu hỏi phù hợp
            </div>
          ) : (
            bankQuestions.map((q) => {
              const cachedChildren = q.isGroup ? groupChildrenCache[q.id] : undefined;
              const isChecked = q.isGroup
                ? Boolean(cachedChildren && cachedChildren.length > 0 && cachedChildren.every((c) => selectedIds.has(c.questionId)))
                : selectedIds.has(q.id);
              const partNo = q.partId || 1;
              const code = formatQuestionCode(partNo, q.id);

              return (
                <div
                  key={q.id}
                  onClick={() => void handleToggleQuestion(q)}
                  className={`manual-bank-card ${isChecked ? 'is-selected' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => {}}
                    style={{ accentColor: '#F45B0B', marginTop: '3px', cursor: 'pointer', flexShrink: 0 }}
                  />

                  <div className="manual-bank-card__body">
                    <div style={{ fontSize: '12px', fontWeight: 700, color: '#F45B0B', marginBottom: '2px' }}>
                      {code} {loadingGroupId === q.id ? '· Đang nạp câu con...' : ''}
                    </div>
                    <div className="manual-bank-card__name">
                      {q.name}
                    </div>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '11px', padding: '1px 6px', backgroundColor: '#F1F5F9', borderRadius: '4px', color: '#475569' }}>
                        {q.partName || `Part ${partNo}`}
                      </span>
                      {q.isGroup && (
                        <span style={{ fontSize: '11px', padding: '1px 6px', backgroundColor: '#FFF7ED', borderRadius: '4px', color: '#EA580C', fontWeight: 600 }}>
                          Chùm {q.itemCount} câu
                        </span>
                      )}
                      {q.abilityNames && q.abilityNames.slice(0, 2).map((abName, i) => (
                        <span key={i} style={{ fontSize: '11px', padding: '1px 6px', backgroundColor: '#EFF6FF', borderRadius: '4px', color: '#2563EB', overflowWrap: 'anywhere' }}>
                          {abName}
                        </span>
                      ))}
                      <span style={{ fontSize: '11px', padding: '1px 6px', backgroundColor: '#F8FAFC', borderRadius: '4px', color: '#64748B' }}>
                        {q.section === 'LISTENING' ? 'Listening' : 'Reading'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Phân trang ngân hàng */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '14px', paddingTop: '10px', borderTop: '1px solid #F1F5F9', fontSize: '12px', color: '#64748B' }}>
          <span>
            {totalBankItems > 0 ? `${page * pageSize + 1}-${Math.min((page + 1) * pageSize, totalBankItems)} trong ${totalBankItems} câu` : '0 câu'}
          </span>
          <div style={{ display: 'flex', gap: '4px' }}>
            <button
              type="button"
              className="exam-btn-reset"
              style={{ width: '28px', height: '28px', padding: 0, justifyContent: 'center' }}
              disabled={page === 0}
              onClick={() => setPage((p) => p - 1)}
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              className="exam-btn-reset"
              style={{ width: '28px', height: '28px', padding: 0, justifyContent: 'center' }}
              disabled={(page + 1) * pageSize >= totalBankItems}
              onClick={() => setPage((p) => p + 1)}
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
