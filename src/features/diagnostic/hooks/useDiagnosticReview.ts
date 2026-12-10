import { useExamReviewController } from '@/shared/exam/hooks/useExamReviewController';
import { diagnosticService } from '../services/diagnosticService';
import type { DiagnosticReviewData, DiagnosticReviewQuestion } from '../types/diagnosticTypes';

/**
 * Custom hook quản lý trạng thái chế độ Xem lại bài thi chẩn đoán (UC07 - BR14).
 * Ủy quyền toàn bộ quản lý bước câu hỏi, bảng đáp án, lời giải và gắn cờ cho `useExamReviewController`.
 */
export function useDiagnosticReview(attemptId: string | undefined) {
    const controller = useExamReviewController<DiagnosticReviewData, DiagnosticReviewQuestion>({
        requestKey: String(attemptId ?? ''),
        validateParams: () =>
            attemptId ? null : 'Không tìm thấy mã lượt thi chẩn đoán cần xem lại.',
        fetcher: async () => {
            const res = await diagnosticService.getReviewData(attemptId!);
            if (!res.success || !res.data) {
                throw new Error(res.message || 'Không thể tải dữ liệu xem lại bài thi.');
            }
            return res.data;
        },
        fallbackErrorMessage: 'Không thể tải dữ liệu xem lại bài thi. Vui lòng thử lại.',
        classifyError: (parsed) =>
            parsed.code === 'DIAGNOSTIC_NOT_COMPLETED' ? 'NOT_COMPLETED' : 'ERROR',
        redirectOnUnauthorized: false,
        includeSingleQuestionLabel: true,
    });

    return {
        controller,
        notCompletedYet: controller.errorKind === 'NOT_COMPLETED',
    };
}
