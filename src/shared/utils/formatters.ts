export interface FormatBytesOptions {
    /** Chuỗi hiển thị khi dung lượng rỗng hoặc <= 0. Mặc định: `'--'`. */
    emptyText?: string;
    /** Có hiển thị đơn vị `B` cho tệp nhỏ hơn 1 KB không. Mặc định: `false`. */
    showBytesUnit?: boolean;
    /** Số chữ số thập phân khi hiển thị MB. Mặc định: `1`. */
    mbDecimals?: number;
}

/**
 * Định dạng kích thước tệp từ byte sang chuỗi thân thiện (B / KB / MB).
 */
export function formatBytes(
    bytes: number | null | undefined,
    options?: FormatBytesOptions
): string {
    const emptyText = options?.emptyText ?? '--';
    if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes <= 0) {
        return emptyText;
    }
    if (options?.showBytesUnit && bytes < 1024) {
        return `${bytes} B`;
    }
    const kb = bytes / 1024;
    if (kb < 1024) {
        return `${kb.toFixed(1)} KB`;
    }
    const mbDecimals = options?.mbDecimals ?? 1;
    return `${(kb / 1024).toFixed(mbDecimals)} MB`;
}

export interface FormatClockTimeOptions {
    /** Đệm đủ 2 chữ số cho phần phút (`04:05` thay vì `4:05`). Mặc định: `true`. */
    padMinutes?: boolean;
    /** Hiển thị thêm giờ (`hh:mm:ss`) khi thời lượng >= 1 giờ. Mặc định: `false`. */
    includeHours?: boolean;
    /** Chuỗi trả về khi giá trị rỗng / âm / NaN. Mặc định: `'00:00'` hoặc `'0:00'` theo `padMinutes`. */
    emptyText?: string;
    /** Trả về `emptyText` ngay khi giá trị bằng `0`. Mặc định: `false`. */
    treatZeroAsEmpty?: boolean;
}

/**
 * Quy đổi tổng số giây sang định dạng đồng hồ `mm:ss`, `m:ss` hoặc `hh:mm:ss`.
 */
export function formatClockTime(
    totalSeconds: number | null | undefined,
    options?: FormatClockTimeOptions
): string {
    const padMinutes = options?.padMinutes ?? true;
    const defaultZero = padMinutes ? '00:00' : '0:00';
    const emptyText = options?.emptyText ?? defaultZero;

    if (
        totalSeconds === null ||
        totalSeconds === undefined ||
        !Number.isFinite(totalSeconds) ||
        totalSeconds < 0 ||
        (options?.treatZeroAsEmpty && totalSeconds <= 0)
    ) {
        return emptyText;
    }

    const safeSecs = Math.floor(totalSeconds);
    const hours = Math.floor(safeSecs / 3600);
    const minutes = options?.includeHours ? Math.floor((safeSecs % 3600) / 60) : Math.floor(safeSecs / 60);
    const seconds = safeSecs % 60;

    const secStr = String(seconds).padStart(2, '0');
    const minStr = padMinutes || (options?.includeHours && hours > 0)
        ? String(minutes).padStart(2, '0')
        : String(minutes);

    if (options?.includeHours && hours > 0) {
        return `${String(hours).padStart(2, '0')}:${minStr}:${secStr}`;
    }
    return `${minStr}:${secStr}`;
}

/**
 * Định dạng số giây làm bài sang chuỗi tiếng Việt gọn gàng (ví dụ: `"45 phút"`, `"12 phút 30 giây"`, `"45 giây"`).
 * Tự động ẩn `"0 giây"` khi thời lượng tròn phút.
 */
export function formatDurationVi(
    durationSeconds: number | null | undefined,
    emptyText = '--'
): string {
    if (
        durationSeconds === null ||
        durationSeconds === undefined ||
        !Number.isFinite(durationSeconds) ||
        durationSeconds < 0
    ) {
        return emptyText;
    }

    const total = Math.floor(durationSeconds);
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;

    if (minutes === 0) {
        return `${seconds} giây`;
    }
    if (seconds === 0) {
        return `${minutes} phút`;
    }
    return `${minutes} phút ${seconds} giây`;
}

export interface FormatDateViOptions {
    /** Hiển thị kèm giờ:phút (`dd/MM/yyyy, HH:mm`). Mặc định: `false`. */
    includeTime?: boolean;
    /** Chuỗi hiển thị khi ngày rỗng hoặc không hợp lệ. Mặc định: `'--'`. */
    emptyText?: string;
}

/**
 * Định dạng chuỗi ngày giờ ISO từ Backend sang chuẩn hiển thị Việt Nam (`dd/MM/yyyy` hoặc kèm `HH:mm`).
 */
export function formatDateVi(
    dateTime: string | null | undefined,
    options?: FormatDateViOptions
): string {
    const emptyText = options?.emptyText ?? '--';
    if (!dateTime) {
        return emptyText;
    }

    const parsed = new Date(dateTime);
    if (Number.isNaN(parsed.getTime())) {
        return emptyText;
    }

    if (options?.includeTime) {
        return parsed.toLocaleString('vi-VN', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    }

    return parsed.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    });
}

/**
 * Định dạng đối tượng `Date` theo múi giờ cục bộ sang `yyyy-MM-dd` (dùng cho `input[type="date"]` và tên file export).
 */
export function formatLocalIsoDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}
