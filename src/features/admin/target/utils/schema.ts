import { z } from 'zod';
import { extractApiErrorMessage } from '@/core/api/apiErrorUtils';

/**
 * Schema Zod kiểm tra dữ liệu biểu mẫu Tạo / Sửa mốc mục tiêu AIM,
 * đồng bộ chặt chẽ với ràng buộc Bean Validation của Backend (10 - 990 điểm, mô tả tối đa 500 ký tự).
 */
export const targetProfileSchema = z.object({
  // Điểm mục tiêu bắt buộc là số nguyên trong thang TOEIC 10 - 990
  aimScore: z
    .number({ message: 'Vui lòng nhập điểm mục tiêu AIM hợp lệ' })
    .int('Điểm mục tiêu AIM phải là số nguyên')
    .min(10, 'Điểm mục tiêu AIM tối thiểu là 10')
    .max(990, 'Điểm mục tiêu AIM tối đa là 990'),
  // Mô tả không bắt buộc nhưng giới hạn tối đa 500 ký tự khớp cột DB
  description: z
    .string()
    .max(500, 'Mô tả mục tiêu không được vượt quá 500 ký tự')
    .optional(),
});

// Kiểu dữ liệu suy diễn từ schema để dùng cho React Hook Form
export type TargetProfileFormValues = z.infer<typeof targetProfileSchema>;

export const extractTargetErrorMessage = extractApiErrorMessage;
