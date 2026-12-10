import { z } from 'zod';
import { extractApiErrorMessage, isApiErrorCode } from '@/core/api/apiErrorUtils';
import { formatDateVi, formatDurationVi } from '@/shared/utils/formatters';
import type { UserRole } from '../types';

// Schema Zod kiểm tra giá trị vai trò hợp lệ khi nâng/hạ quyền (chỉ STUDENT <-> TEACHER)
export const updateUserRoleSchema = z.object({
  // Chỉ chấp nhận hai vai trò STUDENT hoặc TEACHER
  role: z.enum(['STUDENT', 'TEACHER']),
});

// Kiểu dữ liệu trích xuất từ schema cập nhật vai trò
export type UpdateUserRoleFormValues = z.infer<typeof updateUserRoleSchema>;

// Bảng ánh xạ mã vai trò sang tên hiển thị tiếng Việt thống nhất toàn phân hệ
export const ROLE_LABELS: Record<UserRole, string> = {
  STUDENT: 'Học viên',
  TEACHER: 'Giáo viên',
  ADMIN: 'Quản trị viên',
};

export { extractApiErrorMessage, isApiErrorCode };

export function formatDurationSeconds(durationSeconds: number | null | undefined): string {
  return formatDurationVi(durationSeconds);
}

export function formatDateTimeVi(dateTime: string | null | undefined, includeTime = true): string {
  return formatDateVi(dateTime, { includeTime });
}
