import {
    readStorageJson,
    removeStorageKey,
    sanitizeExamDraftBase,
    writeStorageJson,
} from '@/shared/exam/utils/examLocalStorageUtils';
import type { OptionKey, SubmitDiagnosticRequest } from '../types/diagnosticTypes';

const DRAFT_STORAGE_PREFIX = 'leby_diag_draft_';
const PENDING_SUBMIT_KEY = 'leby_diag_pending_submit';

function buildDraftStorageKey(userId: number | null | undefined, attemptId: number): string {
    if (typeof userId === 'number' && Number.isFinite(userId) && userId > 0) {
        return `${DRAFT_STORAGE_PREFIX}u${userId}_a${attemptId}`;
    }
    return `${DRAFT_STORAGE_PREFIX}${attemptId}`;
}

function buildLegacyDraftStorageKey(attemptId: number): string {
    return `${DRAFT_STORAGE_PREFIX}${attemptId}`;
}

/** Cấu trúc dữ liệu nháp phòng thi được lưu real-time vào localStorage (BR12). */
export interface DiagnosticDraft {
    answers: Record<number, OptionKey | null>;
    flagged: number[];
    playedAudios: string[];
    currentStepIndex?: number;
    secondsLeft?: number;
}

/** Cấu trúc payload nộp bài chờ gửi lại sau khi đăng nhập lại (UC06 Ngoại lệ 9a). */
export interface PendingSubmitPayload {
    userId: number;
    request: SubmitDiagnosticRequest;
}

/**
 * Đọc bản nháp bài thi từ localStorage theo userId và attemptId (tự động migrate từ key cũ nếu có).
 */
export function readDiagnosticDraft(
    userId: number | null | undefined,
    attemptId: number
): DiagnosticDraft | null {
    const primaryKey = buildDraftStorageKey(userId, attemptId);
    const parsedPrimary = readStorageJson(primaryKey);
    if (parsedPrimary !== null) {
        return sanitizeExamDraftBase(parsedPrimary);
    }

    const legacyKey = buildLegacyDraftStorageKey(attemptId);
    if (primaryKey !== legacyKey) {
        const parsedLegacy = readStorageJson(legacyKey);
        const migratedDraft = sanitizeExamDraftBase(parsedLegacy);
        if (migratedDraft) {
            writeStorageJson(primaryKey, migratedDraft);
            removeStorageKey(legacyKey);
            return migratedDraft;
        }
    }

    return null;
}

/** Lưu bản nháp bài thi vào localStorage ngay khi học viên thay đổi đáp án, cờ, audio hoặc rời trang. */
export function writeDiagnosticDraft(
    userId: number | null | undefined,
    attemptId: number,
    draft: DiagnosticDraft
): void {
    writeStorageJson(buildDraftStorageKey(userId, attemptId), draft);
}

/** Xóa bản nháp bài thi khỏi localStorage sau khi nộp bài thành công hoặc làm lại lượt mới. */
export function clearDiagnosticDraft(
    userId: number | null | undefined,
    attemptId: number
): void {
    removeStorageKey(buildDraftStorageKey(userId, attemptId));
    removeStorageKey(buildLegacyDraftStorageKey(attemptId));
}

/** Đọc payload nộp bài đang chờ xử lý sau khi đăng nhập lại. */
export function readPendingSubmit(): PendingSubmitPayload | null {
    return readStorageJson<PendingSubmitPayload>(PENDING_SUBMIT_KEY);
}

/** Lưu tạm payload nộp bài trước khi gọi API để bảo toàn nếu hết hạn phiên 401 đúng lúc nộp. */
export function writePendingSubmit(payload: PendingSubmitPayload): void {
    writeStorageJson(PENDING_SUBMIT_KEY, payload);
}

/** Xóa payload nộp bài tạm khi nộp thành công hoặc gặp lỗi không phải 401. */
export function clearPendingSubmit(): void {
    removeStorageKey(PENDING_SUBMIT_KEY);
}

/** Kiểm tra có giao dịch nộp bài chẩn đoán chờ xử lý thuộc đúng tài khoản `userId` hay không. */
export function hasPendingDiagnosticSubmitForUser(userId: number): boolean {
    const pending = readPendingSubmit();
    return Boolean(pending && pending.userId === userId && pending.request?.attemptId);
}
