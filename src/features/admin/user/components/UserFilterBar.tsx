import React, { useState, useEffect, useRef } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { useDebounce } from '@/hooks/useDebounce';
import type { TargetProfileOption, UserFilterParams, UserRole } from '../types';

interface UserFilterBarProps {
  // Bộ lọc hiện tại đọc từ URL Search Params
  filters: UserFilterParams;
  // Danh sách các mốc điểm AIM lấy từ Backend
  targetProfiles: TargetProfileOption[];
  // Callback cập nhật bộ lọc
  onFilterChange: (newFilters: Partial<UserFilterParams>) => void;
  // Callback đặt lại toàn bộ bộ lọc
  onResetFilters: () => void;
}

/**
 * Thanh tìm kiếm, 3 bộ lọc (vai trò, mốc AIM, trạng thái) và nút Đặt lại nằm trên cùng 1 hàng,
 * đồng bộ font chữ và nút hành động với các trang quản trị khác.
 */
export const UserFilterBar: React.FC<UserFilterBarProps> = ({
  filters,
  targetProfiles,
  onFilterChange,
  onResetFilters,
}) => {
  // State cục bộ lưu giá trị ô tìm kiếm để gõ mượt mà trước khi debounce 500ms
  const [localKeyword, setLocalKeyword] = useState<string>(filters.keyword ?? '');
  // Ghi nhớ từ khóa đã đồng bộ lên URL gần nhất để tránh ghi ngược từ khóa cũ khi bấm Đặt lại
  const lastCommittedKeywordRef = useRef<string | undefined>(filters.keyword);
  // Trì hoãn cập nhật từ khóa 500ms nhằm tránh gọi API liên tục theo từng phím bấm
  const debouncedKeyword = useDebounce(localKeyword, 500);

  // Đồng bộ lại ô nhập nếu URL keyword bị thay đổi từ bên ngoài (ví dụ nhấn nút Đặt lại)
  useEffect(() => {
    lastCommittedKeywordRef.current = filters.keyword;
    setLocalKeyword(filters.keyword ?? '');
  }, [filters.keyword]);

  // Chỉ kích hoạt gọi filter khi debouncedKeyword khớp với nội dung người dùng vừa gõ và thực sự khác URL
  useEffect(() => {
    const normalizedLocal = localKeyword.trim().length > 0 ? localKeyword.trim() : undefined;
    const normalizedDebounced = debouncedKeyword.trim().length > 0 ? debouncedKeyword.trim() : undefined;
    if (normalizedDebounced !== normalizedLocal) {
      return;
    }
    if (normalizedDebounced !== lastCommittedKeywordRef.current) {
      lastCommittedKeywordRef.current = normalizedDebounced;
      onFilterChange({ keyword: normalizedDebounced, page: 0 });
    }
  }, [debouncedKeyword, localKeyword, onFilterChange]);

  // Xử lý khi người dùng thay đổi lựa chọn Vai trò
  const handleRoleChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    // Đọc giá trị chuỗi từ dropdown
    const rawValue = event.target.value;
    // Ép về kiểu UserRole hoặc undefined nếu chọn "Tất cả"
    const nextRole = rawValue ? (rawValue as UserRole) : undefined;
    // Cập nhật bộ lọc và reset về trang 0
    onFilterChange({ role: nextRole, page: 0 });
  };

  // Xử lý khi người dùng thay đổi lựa chọn Trạng thái tài khoản
  const handleStatusChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    // Đọc chuỗi 'true', 'false' hoặc ''
    const rawValue = event.target.value;
    // Quy đổi về boolean hoặc undefined
    const nextActive = rawValue === '' ? undefined : rawValue === 'true';
    // Cập nhật bộ lọc và reset về trang 0
    onFilterChange({ isActive: nextActive, page: 0 });
  };

  // Xử lý khi người dùng thay đổi lựa chọn Mốc AIM
  const handleAimChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    // Đọc chuỗi số điểm AIM hoặc ''
    const rawValue = event.target.value;
    // Chuyển sang kiểu number hoặc undefined
    const nextAim = rawValue === '' ? undefined : Number(rawValue);
    // Cập nhật bộ lọc và reset về trang 0
    onFilterChange({ aimScore: nextAim, page: 0 });
  };

  // Render thanh tìm kiếm và 3 bộ lọc trên cùng 1 hàng bằng class riêng (tránh đụng CSS global)
  return (
    <div className="user-filter-bar">
      <div className="user-filter-row">
        <div className="user-filter-search-wrapper">
          <Search className="user-filter-search-icon" size={15} />
          <input
            type="text"
            placeholder="Tìm theo tên hoặc email..."
            className="user-filter-search-input"
            value={localKeyword}
            onChange={(event) => setLocalKeyword(event.target.value)}
            aria-label="Tìm kiếm theo tên hoặc email"
          />
        </div>

        <select
          className="user-filter-select"
          value={filters.role ?? ''}
          onChange={handleRoleChange}
          aria-label="Lọc theo vai trò"
        >
          <option value="">Tất cả vai trò</option>
          <option value="STUDENT">Học viên</option>
          <option value="TEACHER">Giáo viên</option>
          <option value="ADMIN">Quản trị viên</option>
        </select>

        <select
          className="user-filter-select"
          value={filters.aimScore !== undefined ? String(filters.aimScore) : ''}
          onChange={handleAimChange}
          aria-label="Lọc theo mốc mục tiêu AIM"
        >
          <option value="">Tất cả mốc AIM</option>
          {targetProfiles.map((profile) => (
            <option key={profile.id} value={profile.aimScore}>
              AIM {profile.aimScore}
            </option>
          ))}
        </select>

        <select
          className="user-filter-select"
          value={filters.isActive !== undefined ? String(filters.isActive) : ''}
          onChange={handleStatusChange}
          aria-label="Lọc theo trạng thái tài khoản"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="true">Đang hoạt động</option>
          <option value="false">Bị tạm khóa</option>
        </select>

        <button
          type="button"
          className="btn-secondary user-filter-reset-btn"
          onClick={() => {
            setLocalKeyword('');
            onResetFilters();
          }}
          title="Đặt lại toàn bộ bộ lọc"
        >
          <RotateCcw size={14} />
          <span>Đặt lại</span>
        </button>
      </div>
    </div>
  );
};
