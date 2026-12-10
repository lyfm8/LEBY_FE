import React, { useState, useMemo, useEffect } from 'react';
import type { ModuleThresholdMatrixResponse, ModuleThresholdItemDto } from '../types';
import type { PartResponse } from '@/features/admin/part/types';
import { Save, RotateCcw, Search, Filter, AlertCircle } from 'lucide-react';

interface ModuleThresholdMatrixTableProps {
  data: ModuleThresholdMatrixResponse | null;
  parts: PartResponse[];
  selectedPartId?: number;
  onSelectPartId: (partId?: number) => void;
  onSaveBatch: (items: ModuleThresholdItemDto[]) => Promise<void>;
  isLoading: boolean;
  isSaving: boolean;
  onDirtyCountChange?: (count: number) => void;
}

/**
 * Bảng Ma trận cấu hình điểm chuẩn đỗ Module Test theo từng mốc AIM (Target Profile).
 * 
 * Tính năng chính:
 * 1. Hiển thị động các cột AIM (AIM 550, 650, 750, 850, 990...).
 * 2. Phân biệt rõ điểm tùy biến (isCustom = true) và điểm mặc định hệ thống.
 * 3. Chỉnh sửa inline trực tiếp trên từng ô, theo dõi trạng thái thay đổi (dirty cells).
 * 4. Hỗ trợ nút lưu hàng loạt (Save All) và hoàn tác (Discard).
 * 5. Bộ lọc nhanh theo Part và tìm kiếm theo tiêu đề Module.
 */
export const ModuleThresholdMatrixTable: React.FC<ModuleThresholdMatrixTableProps> = ({
  data,
  parts,
  selectedPartId,
  onSelectPartId,
  onSaveBatch,
  isLoading,
  isSaving,
  onDirtyCountChange,
}) => {
  // Quản lý các ô đang bị chỉnh sửa chưa lưu: key = `${moduleId}_${profileId}` -> value = passScore
  const [dirtyCells, setDirtyCells] = useState<Record<string, number>>({});
  const [searchQuery, setSearchQuery] = useState('');

  // Thông báo số lượng ô thay đổi ra component cha
  useEffect(() => {
    onDirtyCountChange?.(Object.keys(dirtyCells).length);
  }, [dirtyCells, onDirtyCountChange]);

  // Lọc danh sách rows theo từ khóa tìm kiếm
  const filteredRows = useMemo(() => {
    if (!data?.rows) return [];
    if (!searchQuery.trim()) return data.rows;
    const query = searchQuery.toLowerCase().trim();
    return data.rows.filter(
      row =>
        row.moduleTitle.toLowerCase().includes(query) ||
        row.moduleSequence.toString().includes(query) ||
        (row.partName && row.partName.toLowerCase().includes(query))
    );
  }, [data?.rows, searchQuery]);

  // Xử lý khi Admin nhập điểm mới vào ô (tự xóa khỏi dirtyCells nếu nhập lại đúng giá trị gốc)
  const handleCellChange = (moduleId: number, profileId: number, valStr: string) => {
    const key = `${moduleId}_${profileId}`;
    const row = data?.rows.find(r => r.moduleId === moduleId);
    const profKey = profileId.toString();
    const originalScore = row ? (row.thresholds[profKey] ?? row.defaultPassScore) : undefined;
    const wasCustom = row ? (row.isCustom[profKey] ?? false) : false;

    if (valStr === '') {
      setDirtyCells(prev => {
        if (!wasCustom) {
          const next = { ...prev };
          delete next[key];
          return next;
        }
        return { ...prev, [key]: -1 };
      });
      return;
    }

    const val = parseInt(valStr, 10);
    if (!isNaN(val) && val >= 0 && val <= 100) {
      setDirtyCells(prev => {
        if (originalScore !== undefined && val === originalScore) {
          const next = { ...prev };
          delete next[key];
          return next;
        }
        return { ...prev, [key]: val };
      });
    }
  };

  // Hủy toàn bộ thay đổi tạm thời
  const handleDiscardChanges = () => {
    setDirtyCells({});
  };

  // Lưu hàng loạt các ô đã thay đổi
  const handleSaveAll = async () => {
    const items: ModuleThresholdItemDto[] = Object.entries(dirtyCells).map(([key, val]) => {
      const [modIdStr, profIdStr] = key.split('_');
      return {
        moduleId: Number(modIdStr),
        targetProfileId: Number(profIdStr),
        passScore: val === -1 ? null : val, // -1 biểu thị xóa bản ghi ghi đè
      };
    });

    if (items.length === 0) return;

    await onSaveBatch(items);
    setDirtyCells({});
  };

  const dirtyCount = Object.keys(dirtyCells).length;

  return (
    <div className="matrix-table-container">
      {/* Header đồng bộ với các Tab khác */}
      <div className="threshold-table-header">
        <div>
          <h2 className="table-section-title">Ma trận Điểm đỗ Module theo AIM</h2>
          <p className="table-section-desc">
            Thiết lập điểm chuẩn đỗ Module Test theo từng mốc AIM. Nhập số trực tiếp vào ô để sửa.
          </p>
        </div>
      </div>

      {/* Thanh công cụ: Bộ lọc Part, Tìm kiếm, và Nút Lưu Thay Đổi */}
      <div className="matrix-toolbar">
        <div className="matrix-filters">
          <div className="filter-group">
            <Filter size={16} className="filter-icon" />
            <select
              value={selectedPartId ?? ''}
              onChange={e => {
                if (dirtyCount > 0) {
                  const confirmFilter = window.confirm(
                    `Bạn có ${dirtyCount} ô thay đổi chưa lưu trong Ma trận. Thay đổi bộ lọc Part sẽ hủy các thay đổi này. Bạn có chắc không?`
                  );
                  if (!confirmFilter) return;
                  handleDiscardChanges();
                }
                onSelectPartId(e.target.value ? Number(e.target.value) : undefined);
              }}
              className="select-input"
            >
              <option value="">Tất cả các Part (Part 1 - 7)</option>
              {parts.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="search-group">
            <Search size={16} className="search-icon" />
            <input
              type="text"
              placeholder="Tìm kiếm Module..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="search-input"
            />
          </div>

          <button
            type="button"
            className="threshold-reset-btn"
            onClick={() => {
              if (dirtyCount > 0 && selectedPartId !== undefined) {
                const confirmReset = window.confirm(
                  `Bạn có ${dirtyCount} ô thay đổi chưa lưu trong Ma trận. Đặt lại bộ lọc sẽ hủy các thay đổi này. Bạn có chắc không?`
                );
                if (!confirmReset) return;
                handleDiscardChanges();
              }
              setSearchQuery('');
              if (selectedPartId !== undefined) {
                onSelectPartId(undefined);
              }
            }}
            title="Đặt lại toàn bộ bộ lọc"
          >
            <RotateCcw size={14} />
            <span>Đặt lại</span>
          </button>
        </div>

        <div className="dirty-actions-bar">
          {dirtyCount > 0 && (
            <>
              <div className="dirty-notice">
                <AlertCircle size={16} className="text-amber-500" />
                <span>
                  <strong>{dirtyCount}</strong> ô đã thay đổi
                </span>
              </div>
              <button
                type="button"
                onClick={handleDiscardChanges}
                disabled={isSaving}
                className="btn-secondary btn-sm"
              >
                <RotateCcw size={14} /> Hoàn tác
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handleSaveAll}
            disabled={isSaving || dirtyCount === 0}
            className="btn-primary btn-sm"
          >
            <Save size={14} /> {isSaving ? 'Đang lưu...' : 'Lưu tất cả'}
          </button>
        </div>
      </div>

      {/* Bảng Ma trận */}
      <div className="threshold-table-wrapper matrix-scroll-wrapper">
        {isLoading ? (
          <div className="matrix-loading-state">
            <div className="loading-spinner"></div>
            <p>Đang tải dữ liệu ma trận điểm đỗ...</p>
          </div>
        ) : !data || filteredRows.length === 0 ? (
          <div className="matrix-empty-state">
            <AlertCircle size={32} className="text-gray-400" />
            <p>Không tìm thấy Module nào phù hợp với bộ lọc</p>
          </div>
        ) : (
          <table
            className="admin-table threshold-matrix-table"
            style={{ minWidth: `${61.5 + data.profileIds.length * 5.75}rem` }}
          >
            <thead>
              <tr>
                <th className="sticky-col col-seq text-center">#</th>
                <th className="sticky-col col-title">Tên Module</th>
                <th className="col-part">Phần thi (Part)</th>
                <th className="col-default text-center">Mặc định</th>
                {data.profileIds.map((profId, idx) => (
                  <th key={profId} className="col-aim text-center" title={data.profileNames[idx]}>
                    <span className="aim-badge">AIM {data.profileScores[idx]}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredRows.map(row => (
                <tr key={row.moduleId}>
                  <td className="sticky-col col-seq text-center threshold-seq-cell">
                    {row.moduleSequence}
                  </td>
                  <td className="sticky-col col-title">
                    <span className="module-title-cell" title={row.moduleTitle}>
                      {row.moduleTitle}
                    </span>
                  </td>
                  <td className="col-part admin-cell-muted">
                    {row.partName || '-'}
                  </td>
                  <td className="col-default text-center">
                    <span className="badge badge-gray">
                      {row.defaultPassScore}%
                    </span>
                  </td>
                  {data.profileIds.map(profId => {
                    const profKey = profId.toString();
                    const cellKey = `${row.moduleId}_${profId}`;
                    const isDirty = dirtyCells.hasOwnProperty(cellKey);
                    const originalScore = row.thresholds[profKey] ?? row.defaultPassScore;
                    const isCustom = row.isCustom[profKey] ?? false;

                    const displayValue = isDirty
                      ? dirtyCells[cellKey] === -1
                        ? ''
                        : dirtyCells[cellKey]
                      : originalScore;

                    return (
                      <td
                        key={profId}
                        className={`col-aim matrix-cell ${isCustom ? 'cell-custom' : 'cell-inherited'} ${isDirty ? 'cell-dirty' : ''
                          }`}
                      >
                        <div className="cell-input-wrapper">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={displayValue}
                            onChange={e => handleCellChange(row.moduleId, profId, e.target.value)}
                            className="matrix-cell-input"
                            title={`Mặc định: ${row.defaultPassScore}% ${isCustom ? '(Đang tùy biến)' : '(Kế thừa)'}`}
                          />
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
