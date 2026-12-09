import { isAxiosError } from 'axios';

export interface ParsedApiError {
    status?: number;
    code?: string;
    message: string;
    fieldErrors?: Record<string, string>;
    isNetworkError: boolean;
}

export interface ExtractApiErrorOptions {
    /** Ưu tiên ghép chi tiết lỗi từng trường từ `response.data.errors` khi BE trả lỗi validation. */
    preferFieldErrors?: boolean;
    /** Bỏ qua thông điệp chung chung (ví dụ "Validation failed") để dùng fallback thân thiện hơn. */
    ignoreGenericMessages?: readonly string[];
}

interface BackendErrorBody {
    message?: unknown;
    errorCode?: unknown;
    code?: unknown;
    errors?: unknown;
}

const DEFAULT_NETWORK_ERROR_MESSAGE =
    'Không thể kết nối đến máy chủ. Vui lòng kiểm tra đường truyền mạng.';

function isObjectRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

function extractFieldErrors(rawErrors: unknown): Record<string, string> | undefined {
    if (!isObjectRecord(rawErrors) || Array.isArray(rawErrors)) {
        return undefined;
    }

    const result: Record<string, string> = {};
    for (const [key, val] of Object.entries(rawErrors)) {
        if (typeof val === 'string' && val.trim().length > 0) {
            result[key] = val.trim();
        }
    }

    return Object.keys(result).length > 0 ? result : undefined;
}

function extractServerCode(body: BackendErrorBody): string | undefined {
    if (typeof body.errorCode === 'string' && body.errorCode.trim().length > 0) {
        return body.errorCode.trim();
    }
    if (typeof body.code === 'string' && body.code.trim().length > 0) {
        return body.code.trim();
    }
    return undefined;
}

function resolveBodyMessage(
    body: BackendErrorBody,
    fallbackMessage: string,
    options?: ExtractApiErrorOptions
): { message: string; fieldErrors?: Record<string, string> } {
    const fieldErrors = extractFieldErrors(body.errors);
    if (options?.preferFieldErrors && fieldErrors) {
        const joined = Object.values(fieldErrors).join(' ');
        if (joined.length > 0) {
            return { message: joined, fieldErrors };
        }
    }

    if (typeof body.message === 'string' && body.message.trim().length > 0) {
        const trimmed = body.message.trim();
        const ignored = options?.ignoreGenericMessages ?? (options?.preferFieldErrors ? ['Validation failed'] : undefined);
        if (!ignored || !ignored.includes(trimmed)) {
            return { message: trimmed, fieldErrors };
        }
    }

    return { message: fallbackMessage, fieldErrors };
}

/**
 * Chuẩn hóa thông tin lỗi trả về từ Axios / Backend ApiResponse mà không dùng `any`.
 * Dùng chung cho toàn bộ Frontend (Student, Exam Rooms và Admin Portal).
 */
export function parseApiError(
    error: unknown,
    fallbackMessage: string,
    options?: ExtractApiErrorOptions
): ParsedApiError {
    if (isAxiosError(error)) {
        if (!error.response) {
            return {
                message: DEFAULT_NETWORK_ERROR_MESSAGE,
                isNetworkError: true,
            };
        }

        const status = error.response.status;
        const rawData = error.response.data;

        if (isObjectRecord(rawData)) {
            const body = rawData as BackendErrorBody;
            const { message, fieldErrors } = resolveBodyMessage(body, fallbackMessage, options);
            return {
                status,
                code: extractServerCode(body),
                message,
                fieldErrors,
                isNetworkError: false,
            };
        }

        return {
            status,
            message: fallbackMessage,
            isNetworkError: false,
        };
    }

    // Hỗ trợ object lỗi giả lập cấu trúc Axios response (ví dụ trong unit test hoặc wrapper)
    if (isObjectRecord(error) && 'response' in error && isObjectRecord(error.response)) {
        const status = typeof error.response.status === 'number' ? error.response.status : undefined;
        const rawData = error.response.data;
        if (isObjectRecord(rawData)) {
            const body = rawData as BackendErrorBody;
            const { message, fieldErrors } = resolveBodyMessage(body, fallbackMessage, options);
            return {
                status,
                code: extractServerCode(body),
                message,
                fieldErrors,
                isNetworkError: false,
            };
        }
    }

    if (error instanceof Error && error.message.trim().length > 0) {
        return {
            message: error.message.trim(),
            isNetworkError: false,
        };
    }

    if (isObjectRecord(error) && typeof error.message === 'string' && error.message.trim().length > 0) {
        return {
            code: typeof error.code === 'string' ? error.code : undefined,
            message: error.message.trim(),
            isNetworkError: false,
        };
    }

    return {
        message: fallbackMessage,
        isNetworkError: false,
    };
}

/**
 * Trích xuất nhanh chuỗi thông điệp lỗi thân thiện từ ngoại lệ API.
 * Khi mất kết nối mạng, ưu tiên trả về `fallbackMessage` của ngữ cảnh màn hình nếu không rỗng.
 */
export function extractApiErrorMessage(
    error: unknown,
    fallbackMessage: string,
    options?: ExtractApiErrorOptions
): string {
    const parsed = parseApiError(error, fallbackMessage, options);
    if (parsed.isNetworkError && fallbackMessage.trim().length > 0) {
        return fallbackMessage;
    }
    return parsed.message;
}

/**
 * Kiểm tra ngoại lệ API có khớp mã HTTP status và (tùy chọn) mã lỗi nghiệp vụ từ Backend hay không.
 */
export function isApiErrorCode(error: unknown, status: number, code?: string): boolean {
    const parsed = parseApiError(error, '');
    if (parsed.status !== status) {
        return false;
    }
    if (!code) {
        return true;
    }
    return parsed.code === code;
}
