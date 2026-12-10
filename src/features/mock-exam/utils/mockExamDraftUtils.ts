import {
    readStorageJson,
    removeStorageKey,
    sanitizeExamDraftBase,
    writeStorageJson,
    type BaseLocalExamDraft,
} from '@/shared/exam/utils/examLocalStorageUtils';
import type { SubmitMockExamRequest } from '../types/mockExamTypes';

/** Cấu trúc dữ liệu nháp phòng thi thử ETS lưu cục bộ trên trình duyệt (BR12). */
export interface LocalMockExamDraftState extends BaseLocalExamDraft {
    updatedAt: number;
}

const DRAFT_PREFIX = 'leby_mock_exam_draft';
const PENDING_SUBMIT_PREFIX = 'leby_mock_exam_pending_submit';

function buildDraftKey(userId: number, attemptId: number): string {
    return `${DRAFT_PREFIX}_u${userId}_a${attemptId}`;
}

function buildPendingSubmitKey(userId: number): string {
    return `${PENDING_SUBMIT_PREFIX}_u${userId}`;
}

/** Đọc bản nháp phòng thi thử đã lưu cục bộ trên trình duyệt của học viên. */
export function readMockExamLocalDraft(
    userId: number,
    attemptId: number
): LocalMockExamDraftState | null {
    const parsed = readStorageJson<Partial<LocalMockExamDraftState>>(
        buildDraftKey(userId, attemptId)
    );
    const base = sanitizeExamDraftBase(parsed);
    if (!base) return null;

    return {
        ...base,
        updatedAt: typeof parsed?.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
}

/** Lưu trạng thái làm bài thi thử hiện tại vào localStorage (phòng khi mất mạng/F5). */
export function saveMockExamLocalDraft(
    userId: number,
    attemptId: number,
    state: LocalMockExamDraftState
): void {
    writeStorageJson(buildDraftKey(userId, attemptId), state);
}

/** Xóa bản nháp cục bộ sau khi đã nộp bài thành công lên máy chủ. */
export function clearMockExamLocalDraft(userId: number, attemptId: number): void {
    removeStorageKey(buildDraftKey(userId, attemptId));
}

/** Lưu tạm payload nộp bài vào localStorage khi submit thất bại do sự cố mạng (BR12). */
export function savePendingMockExamSubmit(
    userId: number,
    payload: SubmitMockExamRequest
): void {
    writeStorageJson(buildPendingSubmitKey(userId), payload);
}

/** Đọc lại payload nộp bài đang treo do mất kết nối ở lần nộp trước. */
export function readPendingMockExamSubmit(userId: number): SubmitMockExamRequest | null {
    const parsed = readStorageJson(buildPendingSubmitKey(userId));
    if (
        typeof parsed === 'object' &&
        parsed !== null &&
        'attemptId' in parsed &&
        typeof (parsed as { attemptId: unknown }).attemptId === 'number'
    ) {
        return parsed as SubmitMockExamRequest;
    }
    return null;
}

/** Xóa hàng đợi nộp bài sau khi máy chủ đã xác nhận lưu bài thành công. */
export function clearPendingMockExamSubmit(userId: number): void {
    removeStorageKey(buildPendingSubmitKey(userId));
}
