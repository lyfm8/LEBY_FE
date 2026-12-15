import React, { useState } from 'react';
import { AlertCircle, Download, RotateCcw, UserPlus } from 'lucide-react';
import { AdminPagination } from '@/features/admin/layout/components/AdminPagination';
import { useAdminUsers } from '../hooks/useAdminUsers';
import { UserTable } from '../components/UserTable';
import { UserFilterBar } from '../components/UserFilterBar';
import { CreateUserModal } from '../components/CreateUserModal';
import '../admin-user.css';

/**
 * Trang Quản lý tài khoản người dùng (UC A02).
 * Toàn bộ logic tải dữ liệu, đồng bộ URL, tạo tài khoản trực tiếp và xuất Excel nằm trong useAdminUsers.
 */
export const AdminUserPage: React.FC = () => {
  // State bật/tắt hộp thoại tạo tài khoản trực tiếp
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);

  // Lấy toàn bộ state và hàm xử lý từ custom hook useAdminUsers
  const {
    users,
    targetProfiles,
    filters,
    hasActiveFilters,
    totalPages,
    totalItems,
    isLoading,
    errorMessage,
    isExporting,
    isCreating,
    handleFilterChange,
    handleResetFilters,
    handleExportExcel,
    handleCreateUser,
    refetch,
  } = useAdminUsers();

  // Render giao diện trang danh sách người dùng
  return (
    <div className="admin-page-container admin-user-page">
      <div className="admin-page-header">
        <div>
          <h1 className="admin-page-title">Quản lý Học viên &amp; Tài khoản</h1>
          <p className="admin-page-subtitle">
            Tra cứu tài khoản, cấp mới tài khoản trực tiếp, xem tiến trình học tập và quản lý quyền truy cập hệ thống
          </p>
        </div>

        {/* Nhóm nút hành động trên thanh tiêu đề: Xuất Excel và Tạo tài khoản trực tiếp */}
        <div className="user-header-actions">
          <button
            type="button"
            className="btn-secondary user-export-btn"
            onClick={() => void handleExportExcel()}
            disabled={isExporting}
          >
            <Download size={16} />
            <span>{isExporting ? 'Đang xuất file...' : 'Xuất danh sách'}</span>
          </button>

          <button
            type="button"
            className="btn-primary user-create-btn"
            onClick={() => setIsCreateModalOpen(true)}
          >
            <UserPlus size={16} />
            <span>Tạo tài khoản</span>
          </button>
        </div>
      </div>

      <UserFilterBar
        filters={filters}
        targetProfiles={targetProfiles}
        onFilterChange={handleFilterChange}
        onResetFilters={handleResetFilters}
      />

      {errorMessage ? (
        <div className="table-container user-state-box is-error">
          <AlertCircle size={28} color="#dc2626" />
          <p className="user-error-text">{errorMessage}</p>
          <button type="button" className="btn-primary" onClick={() => void refetch()}>
            <RotateCcw size={14} />
            <span>Thử lại</span>
          </button>
        </div>
      ) : (
        <>
          <UserTable
            users={users}
            isLoading={isLoading}
            hasActiveFilters={hasActiveFilters}
            onResetFilters={handleResetFilters}
          />

          <AdminPagination
            currentPage={filters.page}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={filters.size}
            itemLabel="tài khoản"
            onPageChange={(page) => handleFilterChange({ page })}
          />
        </>
      )}

      {/* Hộp thoại tạo mới tài khoản STUDENT / TEACHER kích hoạt sẵn */}
      <CreateUserModal
        isOpen={isCreateModalOpen}
        isSubmitting={isCreating}
        onClose={() => setIsCreateModalOpen(false)}
        onSubmit={handleCreateUser}
      />
    </div>
  );
};
