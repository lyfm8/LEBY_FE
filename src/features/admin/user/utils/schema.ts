import { z } from 'zod';
import { extractApiErrorMessage, isApiErrorCode } from '@/core/api/apiErrorUtils';
import { formatDateVi, formatDurationVi } from '@/shared/utils/formatters';
import type { LearnerType, UserRole } from '../types';

// Kiểm tra chuỗi ngày ISO YYYY-MM-DD có nằm trong quá khứ (nhỏ hơn ngày hôm nay) hay không
function isPastIsoDateString(isoDate: string): boolean {
  // Bỏ qua kiểm tra nếu người dùng không nhập ngày sinh
  if (!isoDate) return true;
  // Tách năm, tháng, ngày từ chuỗi YYYY-MM-DD
  const parts = isoDate.split('-').map(Number);
  // Đảm bảo đủ 3 thành phần hợp lệ
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return false;
  // Khởi tạo đối tượng Date theo múi giờ cục bộ để so sánh chính xác ngày
  const inputDate = new Date(parts[0], parts[1] - 1, parts[2]);
  // Lấy mốc đầu ngày hôm nay
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  // Ngày sinh hợp lệ phải nhỏ hơn ngày hiện tại
  return inputDate < today;
}

// Schema Zod kiểm tra giá trị vai trò hợp lệ khi nâng/hạ quyền (chỉ STUDENT <-> TEACHER)
export const updateUserRoleSchema = z.object({
  // Chỉ chấp nhận hai vai trò STUDENT hoặc TEACHER
  role: z.enum(['STUDENT', 'TEACHER']),
});

// Kiểu dữ liệu trích xuất từ schema cập nhật vai trò
export type UpdateUserRoleFormValues = z.infer<typeof updateUserRoleSchema>;

// Schema Zod kiểm tra form Admin tạo tài khoản mới trực tiếp (khớp CreateAdminUserRequest phía Backend)
export const createAdminUserSchema = z
  .object({
    // Họ tên bắt buộc từ 2 đến 150 ký tự
    fullName: z
      .string()
      .trim()
      .min(2, 'Họ và tên phải có từ 2 ký tự trở lên.')
      .max(150, 'Họ và tên không được vượt quá 150 ký tự.'),
    // Email bắt buộc đúng định dạng và tối đa 150 ký tự
    email: z
      .string()
      .trim()
      .min(1, 'Vui lòng nhập địa chỉ email.')
      .email('Địa chỉ email không đúng định dạng.')
      .max(150, 'Email không được vượt quá 150 ký tự.'),
    // Chỉ cho phép cấp tài khoản Giáo viên hoặc Học viên
    role: z.enum(['TEACHER', 'STUDENT'], {
      message: 'Vui lòng chọn vai trò hợp lệ.',
    }),
    // Đối tượng học tập khớp Enum ELearnerType phía Backend
    learnerType: z.enum([
      'PRIMARY_STUDENT',
      'SECONDARY_STUDENT',
      'HIGH_SCHOOL_STUDENT',
      'UNIVERSITY_STUDENT',
      'WORKING',
      'OTHER',
    ]),
    // Ngày sinh tùy chọn; nếu có nhập thì phải là ngày trong quá khứ
    dob: z
      .string()
      .trim()
      .refine((val) => isPastIsoDateString(val), {
        message: 'Ngày sinh phải là ngày trong quá khứ.',
      }),
    // Mật khẩu đồng bộ quy chuẩn: 8-72 ký tự, có chữ hoa, chữ thường và chữ số
    password: z
      .string()
      .min(8, 'Mật khẩu phải từ 8 ký tự trở lên.')
      .max(72, 'Mật khẩu không được vượt quá 72 ký tự.')
      .regex(/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, 'Mật khẩu cần có chữ hoa, chữ thường và số.'),
    // Nhập lại mật khẩu để tránh gõ nhầm khi cấp tài khoản
    confirmPassword: z.string().min(1, 'Vui lòng xác nhận mật khẩu.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Mật khẩu xác nhận không khớp.',
    path: ['confirmPassword'],
  });

// Kiểu dữ liệu trích xuất từ schema tạo tài khoản trực tiếp
export type CreateAdminUserFormValues = z.infer<typeof createAdminUserSchema>;

// Danh sách lựa chọn đối tượng học tập hiển thị trên form tạo tài khoản
export const LEARNER_TYPE_OPTIONS: ReadonlyArray<{ value: LearnerType; label: string }> = [
  { value: 'WORKING', label: 'Người đi làm' },
  { value: 'UNIVERSITY_STUDENT', label: 'Sinh viên' },
  { value: 'HIGH_SCHOOL_STUDENT', label: 'Học sinh THPT' },
  { value: 'SECONDARY_STUDENT', label: 'Học sinh THCS' },
  { value: 'PRIMARY_STUDENT', label: 'Học sinh Tiểu học' },
  { value: 'OTHER', label: 'Khác' },
];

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
