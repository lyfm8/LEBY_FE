import React, { useState, useEffect } from 'react';
import type { ModuleResponse } from '../../types';
import { adminModuleService } from '../../services/adminModuleService';
import { ThresholdNumberInput } from './ThresholdNumberInput';

interface ModuleThresholdsViewProps {
  // Danh sách module hiện có để hiển thị và chỉnh tỷ lệ hoàn thành
  modules: ModuleResponse[];
  // Hàm làm mới lại danh sách module từ server sau khi lưu hàng loạt
  onRefresh: () => void;
  // Callback mở màn hình chỉnh sửa chi tiết module khi bấm vào tên module
  onEditModule?: (id: number) => void;
}

interface LocalThresholdItem {
  // ID định danh của module
  id: number;
  // Tên hiển thị của module
  title: string;
  // Thứ tự sư phạm của module trong lộ trình
  sequence: number;
  // Tên Part TOEIC gắn với module (có thể null)
  partName: string | null;
  // Giữ lại điểm đỗ mặc định hiện có để truyền lại khi API update yêu cầu trường bắt buộc
  defaultPassScore: number;
  // Giá trị tỷ lệ hoàn thành gốc trên server để đối chiếu dirty chính xác
  originalCompletionRate: number;
  // Tỷ lệ hoàn thành bài giảng tối thiểu (%) để mở bài thi vượt ải
  requiredCompletionRate: number;
  // Cờ đánh dấu dòng đang có thay đổi chưa lưu
  isDirty: boolean;
}

/**
 * Kiểm tra tỷ lệ hoàn thành bài giảng tối thiểu phải là số nguyên trong đoạn [50, 100].
 * Trả về thông báo lỗi tiếng Việt hoặc null nếu hợp lệ.
 */
function validateCompletionRate(rate: number): string | null {
  if (Number.isNaN(rate)) {
    return 'Tỷ lệ hoàn thành không được để trống';
  }
  if (!Number.isInteger(rate)) {
    return 'Tỷ lệ hoàn thành phải là số nguyên';
  }
  if (rate < 50) {
    return 'Tỷ lệ hoàn thành tối thiểu là 50%';
  }
  if (rate > 100) {
    return 'Tỷ lệ hoàn thành tối đa là 100%';
  }
  return null;
}

export const ModuleThresholdsView: React.FC<ModuleThresholdsViewProps> = ({
  modules,
  onRefresh,
  onEditModule,
}) => {
  // State lưu danh sách dòng cấu hình cục bộ theo từng module
  const [items, setItems] = useState<LocalThresholdItem[]>([]);
  // State lưu từ khóa tìm kiếm lọc module theo tên hoặc Part
  const [keyword, setKeyword] = useState<string>('');
  // Trạng thái đang gửi API lưu hàng loạt toàn bộ dòng thay đổi
  const [isSavingAll, setIsSavingAll] = useState<boolean>(false);
  // Thông báo lỗi hiển thị khi người dùng cố lưu dòng có dữ liệu không hợp lệ hoặc API trả lỗi
  const [saveError, setSaveError] = useState<string | null>(null);

  // Đồng bộ dữ liệu cục bộ mỗi khi danh sách modules từ component cha thay đổi
  useEffect(() => {
    setItems(
      modules.map((m) => {
        const rate = m.requiredCompletionRate ?? 80;
        return {
          id: m.id,
          title: m.title,
          sequence: m.sequence,
          partName: m.partName,
          defaultPassScore: m.defaultPassScore ?? 65,
          originalCompletionRate: rate,
          requiredCompletionRate: rate,
          isDirty: false,
        };
      })
    );
    setSaveError(null);
  }, [modules]);

  // Cập nhật tỷ lệ bài học nguyên bản khi quản trị viên nhập số (không tự ý ép giá trị về [50, 100])
  const handleRateChange = (id: number, val: number) => {
    setSaveError(null);
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              requiredCompletionRate: val,
              isDirty: Number.isNaN(val) || val !== item.originalCompletionRate,
            }
          : item
      )
    );
  };

  // Lưu lần lượt toàn bộ các dòng đang có thay đổi hợp lệ
  const handleSaveAllDirty = async () => {
    // Lọc ra các dòng có cờ isDirty === true
    const dirtyItems = items.filter((it) => it.isDirty);
    // Dừng lại nếu đang lưu hoặc chưa có dòng nào thay đổi
    if (dirtyItems.length === 0 || isSavingAll) return;

    // Chặn gửi API nếu còn bất kỳ dòng thay đổi nào vi phạm khoảng [50, 100] hoặc không phải số nguyên
    const invalidItems = dirtyItems.filter(
      (it) => validateCompletionRate(it.requiredCompletionRate) !== null
    );
    if (invalidItems.length > 0) {
      setSaveError(
        `Có ${invalidItems.length} mô-đun chứa tỷ lệ hoàn thành không hợp lệ. Vui lòng nhập số nguyên từ 50% đến 100% trước khi lưu.`
      );
      return;
    }

    setSaveError(null);
    setIsSavingAll(true);
    let hasError = false;

    try {
      // Lưu tuần tự từng dòng đang thay đổi sau khi đã qua kiểm tra hợp lệ
      for (const item of dirtyItems) {
        try {
          const res = await adminModuleService.updateModuleThresholds(item.id, {
            defaultPassScore: item.defaultPassScore,
            requiredCompletionRate: item.requiredCompletionRate,
          });
          if (res.success) {
            setItems((prev) =>
              prev.map((it) =>
                it.id === item.id
                  ? {
                      ...it,
                      originalCompletionRate: item.requiredCompletionRate,
                      isDirty: false,
                    }
                  : it
              )
            );
          } else {
            hasError = true;
          }
        } catch (error) {
          console.error('Lỗi cập nhật tỷ lệ hoàn thành:', error);
          hasError = true;
        }
      }

      if (hasError) {
        setSaveError('Một số thông số chưa thể cập nhật. Vui lòng kiểm tra lại dữ liệu và thử lại.');
      }
      // Làm mới dữ liệu danh sách module ở component cha
      onRefresh();
    } finally {
      setIsSavingAll(false);
    }
  };

  // Lọc danh sách hiển thị theo tên module hoặc tên Part khớp từ khóa tìm kiếm
  const filteredItems = items.filter(
    (it) =>
      it.title.toLowerCase().includes(keyword.toLowerCase()) ||
      (it.partName && it.partName.toLowerCase().includes(keyword.toLowerCase()))
  );

  // Đếm tổng số dòng đang chờ lưu để hiển thị trên nút Lưu tất cả
  const totalDirty = items.filter((it) => it.isDirty).length;

  return (
    <div className="editor-pane-container">
      {/* Thanh tiêu đề và nút lưu hàng loạt */}
      <div className="editor-pane-header compact-thresholds-header">
        <div className="editor-header-left">
          <h1 className="editor-main-title">
            Bảng Tỷ Lệ Hoàn Thành Module
          </h1>
        </div>

        <div className="editor-header-right">
          {/* Nút lưu tất cả các dòng đang sửa đổi */}
          <button
            type="button"
            className="btn-primary"
            onClick={handleSaveAllDirty}
            disabled={totalDirty === 0 || isSavingAll}
          >
            <span>{isSavingAll ? 'Đang lưu...' : `Lưu tất cả (${totalDirty})`}</span>
          </button>
        </div>
      </div>

      {/* Khu vực tìm kiếm và bảng tỷ lệ hoàn thành */}
      <div className="thresholds-management-body">
        {saveError && (
          <div className="thresholds-validation-banner" role="alert">
            {saveError}
          </div>
        )}

        {/* Thanh tìm kiếm module */}
        <div className="thresholds-filter-bar">
          <div className="search-box">
            <input
              type="text"
              placeholder="Tìm kiếm module để chỉnh thông số..."
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
          </div>
        </div>

        {/* Bảng cấu hình tỷ lệ hoàn thành 3 cột căn chỉnh cân đối */}
        <div className="thresholds-table-wrapper">
          <table className="thresholds-table">
            <thead>
              <tr>
                <th className="col-seq">STT</th>
                <th className="col-module">Tên Module & Part</th>
                <th className="col-rate">Tỷ lệ bài học (50–100%)</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={3} className="thresholds-empty-cell">
                    Không tìm thấy module nào phù hợp với từ khóa "{keyword}".
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const rateError = validateCompletionRate(item.requiredCompletionRate);
                  const rowClass = rateError
                    ? 'row-invalid'
                    : item.isDirty
                    ? 'row-dirty'
                    : '';

                  return (
                    <tr key={item.id} className={rowClass}>
                      {/* Cột thứ tự module */}
                      <td className="col-seq font-semibold text-muted">
                        #{item.sequence}
                      </td>

                      {/* Cột tên module và thẻ Part tương ứng */}
                      <td className="col-module">
                        <div className="module-name-cell">
                          {onEditModule ? (
                            <button
                              type="button"
                              className="name"
                              onClick={() => onEditModule(item.id)}
                              title="Bấm để mở chỉnh sửa chi tiết Module"
                            >
                              {item.title}
                            </button>
                          ) : (
                            <span className="name">{item.title}</span>
                          )}
                          {item.partName && (
                            <span className="part-tag">{item.partName}</span>
                          )}
                        </div>
                      </td>

                      {/* Cột nhập tỷ lệ hoàn thành bài học tối thiểu (hiển thị lỗi inline thay vì tự ép số) */}
                      <td className="col-rate">
                        <div className="thresholds-rate-cell">
                          <ThresholdNumberInput
                            value={item.requiredCompletionRate}
                            onChange={(val) => handleRateChange(item.id, val)}
                            unit="%"
                            min={50}
                            max={100}
                            hasError={Boolean(rateError)}
                            ariaLabel={`Tỷ lệ bài học của ${item.title}`}
                          />
                          {rateError && (
                            <span className="thresholds-inline-error" role="alert">
                              {rateError}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
