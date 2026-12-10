import { describe, expect, it } from 'vitest';
import type { BaseExamQuestion } from '../types/examTypes';
import {
    buildExamSteps,
    buildQuestionToStepMap,
    checkAllListeningCompleted,
    getListeningAudioKeys,
    resolveStepAudioKey,
} from './examStepUtils';

// Hàm phụ tạo dữ liệu câu hỏi mẫu để tái sử dụng trong các test case bên dưới.
function createQuestion(overrides: Partial<BaseExamQuestion>): BaseExamQuestion {
    return {
        questionId: 1,
        orderNo: 1,
        parentId: null,
        partNo: 1,
        partName: 'Part 1: Photographs',
        section: 'LISTENING',
        title: 'Look at the picture.',
        audioUrl: 'https://cdn.example.com/audio-1.mp3',
        options: [
            { key: 'A', text: 'Option A' },
            { key: 'B', text: 'Option B' },
        ],
        ...overrides,
    };
}

// Bộ Unit Test cho logic gom màn hình câu hỏi và kiểm soát audio trong phòng thi TOEIC.
describe('examStepUtils', () => {
    it('tạo audioKey riêng cho câu đơn và audioKey chung theo parentId cho câu chùm', () => {
        const single = createQuestion({ questionId: 10, parentId: null });
        const grouped = createQuestion({ questionId: 11, parentId: 500 });
        const silent = createQuestion({ questionId: 12, audioUrl: null });

        expect(resolveStepAudioKey(single)).toBe('q_10');
        expect(resolveStepAudioKey(grouped)).toBe('parent_500');
        expect(resolveStepAudioKey(silent)).toBeNull();
    });

    it('gom các câu hỏi liên tiếp có cùng parentId vào chung 1 màn hình (step) theo đúng thứ tự', () => {
        const questions: BaseExamQuestion[] = [
            createQuestion({ questionId: 2, orderNo: 2, parentId: 90, partNo: 3 }),
            createQuestion({ questionId: 1, orderNo: 1, parentId: null, partNo: 1 }),
            createQuestion({ questionId: 3, orderNo: 3, parentId: 90, partNo: 3 }),
        ];

        const steps = buildExamSteps(questions);
        expect(steps).toHaveLength(2);
        expect(steps[0].questions.map((q) => q.questionId)).toEqual([1]);
        expect(steps[1].questions.map((q) => q.questionId)).toEqual([2, 3]);

        const map = buildQuestionToStepMap(steps);
        expect(map.get(1)).toBe(0);
        expect(map.get(2)).toBe(1);
        expect(map.get(3)).toBe(1);
    });

    it('kiểm tra đúng trạng thái đã nghe hết toàn bộ file audio Listening hay chưa', () => {
        const steps = buildExamSteps([
            createQuestion({ questionId: 1, orderNo: 1, section: 'LISTENING' }),
            createQuestion({
                questionId: 2,
                orderNo: 2,
                section: 'READING',
                partNo: 5,
                audioUrl: null,
            }),
        ]);

        const audioKeys = getListeningAudioKeys(steps);
        expect(audioKeys).toEqual(['q_1']);
        expect(checkAllListeningCompleted(audioKeys, new Set())).toBe(false);
        expect(checkAllListeningCompleted(audioKeys, new Set(['q_1']))).toBe(true);
        expect(checkAllListeningCompleted([], new Set())).toBe(true);
    });
});
