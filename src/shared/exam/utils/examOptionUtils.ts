import type { OptionKey } from '../types/examTypes';

const VALID_OPTIONS: ReadonlySet<string> = new Set(['A', 'B', 'C', 'D']);

/** Type guard xác thực chuỗi đầu vào có khớp 1 trong 4 đáp án chuẩn TOEIC (A/B/C/D) hay không. */
export function isValidOptionKey(value: string): value is OptionKey {
    return VALID_OPTIONS.has(value);
}

/**
 * Trích xuất an toàn ký hiệu đáp án A/B/C/D từ chuỗi đơn (`"A"`)
 * hoặc chuỗi JSON (`{"selected":"A"}`, `{"key":"A"}`) lưu trong DB / localStorage.
 */
export function parseExamOptionKey(raw: unknown): OptionKey | null {
    if (typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;

    const upper = trimmed.toUpperCase();
    if (isValidOptionKey(upper)) {
        return upper;
    }

    if (trimmed.startsWith('{')) {
        try {
            const parsed: unknown = JSON.parse(trimmed);
            if (typeof parsed === 'object' && parsed !== null) {
                const selectedVal =
                    'selected' in parsed &&
                    typeof (parsed as { selected: unknown }).selected === 'string'
                        ? (parsed as { selected: string }).selected.trim().toUpperCase()
                        : null;
                if (selectedVal && isValidOptionKey(selectedVal)) {
                    return selectedVal;
                }

                const keyVal =
                    'key' in parsed && typeof (parsed as { key: unknown }).key === 'string'
                        ? (parsed as { key: string }).key.trim().toUpperCase()
                        : null;
                if (keyVal && isValidOptionKey(keyVal)) {
                    return keyVal;
                }
            }
        } catch {
            return null;
        }
    }

    return null;
}

/** Đóng gói ký hiệu đáp án A/B/C/D thành chuỗi JSON `{"selected":"A"}` chuẩn Backend yêu cầu. */
export function toExamJsonAnswer(option: OptionKey | null | undefined): string | null {
    if (!option) return null;
    return JSON.stringify({ selected: option });
}
