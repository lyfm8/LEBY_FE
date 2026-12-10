import { useExamReviewController } from '@/shared/exam/hooks/useExamReviewController';
import { moduleTestService } from '../services/moduleTestService';
import type { ModuleTestReviewData, ModuleTestReviewQuestion } from '../types/moduleTestTypes';

/**
 * Hook điều phối Chế độ Xem lại bài thi vượt ải mô-đun (UC14 Luồng 6a).
 * Ủy quyền toàn bộ quản lý bước, lời giải và gắn cờ cho `useExamReviewController`.
 */
export function useModuleTestReview(moduleIdParam?: string, attemptIdParam?: string) {
    const numericModuleId = Number(moduleIdParam);
    const numericAttemptId = Number(attemptIdParam);

    const controller = useExamReviewController<ModuleTestReviewData, ModuleTestReviewQuestion>({
        requestKey: `${moduleIdParam ?? ''}:${attemptIdParam ?? ''}`,
        validateParams: () =>
            !moduleIdParam ||
            !attemptIdParam ||
            !Number.isFinite(numericModuleId) ||
            !Number.isFinite(numericAttemptId) ||
            numericModuleId <= 0 ||
            numericAttemptId <= 0
                ? 'Đường dẫn xem lại bài kiểm tra không hợp lệ.'
                : null,
        fetcher: async () => {
            const response = await moduleTestService.getTestReview(
                numericModuleId,
                numericAttemptId
            );
            return response.data;
        },
        fallbackErrorMessage: 'Không thể tải dữ liệu xem lại bài kiểm tra.',
        classifyError: (parsed) =>
            parsed.status === 403 || parsed.code === 'MODULE_TEST_REVIEW_LOCKED'
                ? 'LOCKED'
                : 'ERROR',
        redirectOnUnauthorized: true,
    });

    return {
        controller,
        isReviewLocked: controller.errorKind === 'LOCKED',
    };
}
