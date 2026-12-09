import { z } from 'zod';

/**
 * @file Cấu hình Zod Schema để validate form tạo/sửa Part & Ability
 */

export const partFormSchema = z.object({
  // Giới hạn độ dài khớp cột parts.name (150 ký tự) phía BE
  name: z
    .string()
    .trim()
    .min(2, 'Tên phần thi phải từ 2 ký tự trở lên')
    .max(150, 'Tên phần thi không được vượt quá 150 ký tự'),
  description: z.string().optional(),
  sections: z.enum(['LISTENING', 'READING'], {
    error: 'Vui lòng chọn kỹ năng (Listening hoặc Reading)'
  }),
});

export type PartFormValues = z.infer<typeof partFormSchema>;

export const abilityFormSchema = z.object({
  // Giới hạn độ dài khớp cột abilities.name (150 ký tự) phía BE
  name: z
    .string()
    .trim()
    .min(2, 'Tên năng lực phải từ 2 ký tự trở lên')
    .max(150, 'Tên năng lực không được vượt quá 150 ký tự'),
  description: z
    .string()
    .trim()
    .min(1, 'Mô tả năng lực không được để trống')
    .max(200, 'Mô tả năng lực không được vượt quá 200 ký tự'),
});

export type AbilityFormValues = z.infer<typeof abilityFormSchema>;
