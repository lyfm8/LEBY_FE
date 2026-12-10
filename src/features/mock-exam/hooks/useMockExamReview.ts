import { useExamReviewController } from '@/shared/exam/hooks/useExamReviewController';
import { mockExamService } from '../services/mockExamService';
import type { MockExamReviewData, MockExamReviewQuestion } from '../types/mockExamTypes';

/**
 * Hook điều phối màn hình Xem lại chi tiết 200 câu bài thi thử ETS (BR14).
 * Ủy quyền toàn bộ quản lý bước, lời giải và gắn cờ cho `useExamReviewController`.
 */
export function useMockExamReview(attemptIdParam?: string) {
    const numericAttemptId = Number(attemptIdParam);

    const controller = useExamReviewController<MockExamReviewData, MockExamReviewQuestion>({
        requestKey: String(attemptIdParam ?? ''),
        validateParams: () =>
            !attemptIdParam || !Number.isFinite(numericAttemptId) || numericAttemptId <= 0
                ? 'Đường dẫn xem lại bài thi thử không hợp lệ.'
                : null,
        fetcher: async () => {
            const res = await mockExamService.getReview(numericAttemptId);
            return res.data;
        },
        fallbackErrorMessage: 'Không thể tải dữ liệu xem lại bài thi thử.',
        classifyError: (parsed) =>
            parsed.status === 403 || parsed.code === 'MOCK_EXAM_REVIEW_LOCKED'
                ? 'LOCKED'
                : 'ERROR',
        redirectOnUnauthorized: true,
    });

    const fallbackReportRoute =
        Number.isFinite(numericAttemptId) && numericAttemptId > 0
            ? `/mock-exam/report/${numericAttemptId}`
            : '/mock-exam';

    const reportRoute = controller.reviewData
        ? controller.reviewData.examTag === 'OUTPUT'
            ? `/mock-exam/report/${controller.reviewData.attemptId}`
            : `/mock-exam/results/${controller.reviewData.attemptId}`
        : fallbackReportRoute;

    return {
        controller,
        isReviewLocked: controller.errorKind === 'LOCKED',
        reportRoute,
    };
}
