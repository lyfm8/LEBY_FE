import { describe, expect, it } from 'vitest';
import {
    lessonFormSchema,
    moduleFormSchema,
    scriptItemSchema,
} from './schema';

// Bộ Unit Test kiểm tra các schema validate form Zod của trang quản trị Mô-đun & Bài giảng.
describe('admin module Zod schemas', () => {
    it('chấp nhận dữ liệu hợp lệ khi tạo/sửa mô-đun', () => {
        const result = moduleFormSchema.safeParse({
            title: 'Part 5: 12 Thì cơ bản',
            type: 'THEORY',
            sequence: 1,
            status: 'PUBLISHED',
            defaultPassScore: 70,
            requiredCompletionRate: 80,
            abilityIds: [1, 2],
        });

        expect(result.success).toBe(true);
    });

    it('từ chối mô-đun khi thiếu năng lực mục tiêu hoặc điểm đỗ dưới ngưỡng 50', () => {
        const result = moduleFormSchema.safeParse({
            title: 'Part 5: Test biên',
            type: 'THEORY',
            sequence: 1,
            status: 'DRAFT',
            defaultPassScore: 40,
            requiredCompletionRate: 80,
            abilityIds: [],
        });

        expect(result.success).toBe(false);
    });

    it('từ chối bài giảng có thời lượng âm hoặc tên quá ngắn', () => {
        const result = lessonFormSchema.safeParse({
            title: 'A',
            orderNo: 1,
            status: 'PUBLISHED',
            lessonType: 'VIDEO',
            durationSeconds: -10,
        });

        expect(result.success).toBe(false);
    });

    it('chấp nhận dòng kịch bản phụ đề đầy đủ thông tin bắt buộc', () => {
        const result = scriptItemSchema.safeParse({
            orderNo: 1,
            startTime: '00:05',
            endTime: '00:12',
            speaker: 'Narrator',
            contentEn: 'Look at the picture marked number 1.',
            contentVi: 'Hãy nhìn vào bức tranh đánh số 1.',
        });

        expect(result.success).toBe(true);
    });
});
