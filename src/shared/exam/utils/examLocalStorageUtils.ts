import type { OptionKey } from '../types/examTypes';
import { parseExamOptionKey } from './examOptionUtils';

/** Cấu trúc trường lõi dùng chung cho bản nháp phòng thi lưu tại localStorage (BR12). */
export interface BaseLocalExamDraft {
    answers: Record<number, OptionKey | null>;
    flagged: number[];
    playedAudios: string[];
    currentStepIndex: number;
    secondsLeft?: number;
}

/** Đọc và giải mã an toàn giá trị JSON từ localStorage (trả về null nếu chưa có hoặc lỗi). */
export function readStorageJson<T = unknown>(key: string): T | null {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return null;
        return JSON.parse(raw) as T;
    } catch {
        return null;
    }
}

/** Ghi an toàn giá trị dạng JSON xuống localStorage (chống lỗi QuotaExceededError / ẩn danh). */
export function writeStorageJson(key: string, value: unknown): void {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // Bỏ qua lỗi ghi storage để không gián đoạn quá trình làm bài thi
    }
}

/** Xóa an toàn một khóa khỏi localStorage. */
export function removeStorageKey(key: string): void {
    try {
        localStorage.removeItem(key);
    } catch {
        // Bỏ qua nếu trình duyệt chặn truy cập storage
    }
}

/**
 * Làm sạch và chuẩn hóa các trường nền của bản nháp phòng thi đọc từ localStorage:
 * - `answers`: chỉ giữ orderNo nguyên dương và đáp án hợp lệ (A/B/C/D hoặc null).
 * - `flagged`: chỉ giữ số nguyên dương.
 * - `playedAudios`: chỉ giữ chuỗi hợp lệ.
 * - `currentStepIndex`: số >= 0 (mặc định 0).
 * - `secondsLeft`: số >= 0 hoặc undefined.
 */
export function sanitizeExamDraftBase(parsed: unknown): BaseLocalExamDraft | null {
    if (typeof parsed !== 'object' || parsed === null) return null;

    const data = parsed as Partial<BaseLocalExamDraft>;
    const safeAnswers: Record<number, OptionKey | null> = {};

    if (data.answers && typeof data.answers === 'object') {
        for (const [key, value] of Object.entries(data.answers)) {
            const orderNo = Number(key);
            if (Number.isFinite(orderNo) && orderNo > 0) {
                safeAnswers[orderNo] = value === null ? null : parseExamOptionKey(value);
            }
        }
    }

    const safeFlagged = Array.isArray(data.flagged)
        ? data.flagged.filter((item): item is number => typeof item === 'number' && item > 0)
        : [];

    const safePlayedAudios = Array.isArray(data.playedAudios)
        ? data.playedAudios.filter((item): item is string => typeof item === 'string')
        : [];

    return {
        answers: safeAnswers,
        flagged: safeFlagged,
        playedAudios: safePlayedAudios,
        currentStepIndex:
            typeof data.currentStepIndex === 'number' && data.currentStepIndex >= 0
                ? data.currentStepIndex
                : 0,
        secondsLeft:
            typeof data.secondsLeft === 'number' && data.secondsLeft >= 0
                ? data.secondsLeft
                : undefined,
    };
}
