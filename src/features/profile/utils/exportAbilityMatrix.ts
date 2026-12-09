import type { UserSkillStatResponse } from '../types/profileTypes';

export interface AbilityExportOptions {
    fullName?: string;
    targetScore?: number | null;
}

const FORMULA_INJECTION_PATTERN = /^[\t\r\n ]*[=+\-@]/;

/**
 * Chống lỗi CSV Formula Injection (OWASP) và chuẩn hóa escape theo RFC 4180.
 */
export function sanitizeCsvCell(value: string | number | null | undefined): string {
    const raw = value === null || value === undefined ? '' : String(value);
    const safe = FORMULA_INJECTION_PATTERN.test(raw) ? `'${raw}` : raw;

    if (/[",\r\n]/.test(safe) || safe !== raw) {
        return `"${safe.replace(/"/g, '""')}"`;
    }
    return safe;
}

/**
 * Chuyển đổi mã trạng thái năng lực sang nhãn tiếng Việt thân thiện khi xuất báo cáo.
 */
export function getAbilityStatusLabel(status: UserSkillStatResponse['status']): string {
    switch (status) {
        case 'STABLE':
            return 'Vững vàng';
        case 'DEVELOPING':
            return 'Đang phát triển';
        case 'WEAK':
            return 'Cần cải thiện';
        case 'UNCERTAIN':
        default:
            return 'Chưa đủ dữ liệu';
    }
}

function formatLocalDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

/**
 * Sinh chuỗi CSV (có UTF-8 BOM + CRLF chuẩn RFC 4180) cho Ma trận năng lực học viên.
 */
export function buildAbilityMatrixCsv(
    skills: UserSkillStatResponse[],
    options?: AbilityExportOptions,
    now: Date = new Date()
): string {
    const rows: (string | number)[][] = [];

    if (options?.fullName) {
        rows.push(['Học viên', options.fullName]);
    }
    if (options?.targetScore) {
        rows.push(['Mục tiêu TOEIC', `AIM ${options.targetScore}`]);
    }
    rows.push(['Ngày xuất báo cáo', formatLocalDate(now)]);
    rows.push([]);
    rows.push([
        'STT',
        'Kỹ năng TOEIC',
        'Thuộc Part',
        'Tỷ lệ chính xác (%)',
        'Số câu đã làm',
        'Đánh giá hệ thống',
    ]);

    skills.forEach((skill, index) => {
        const percent = Math.min(100, Math.max(0, Math.round(skill.accuracyRate ?? 0)));
        rows.push([
            index + 1,
            skill.abilityName,
            skill.partNo ? `Part ${skill.partNo}` : 'Chung',
            percent,
            skill.evidenceCount ?? 0,
            getAbilityStatusLabel(skill.status),
        ]);
    });

    const csvBody = rows
        .map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(','))
        .join('\r\n');

    // Gắn UTF-8 BOM để Microsoft Excel trên Windows hiển thị chuẩn tiếng Việt có dấu
    return `\uFEFF${csvBody}`;
}

/**
 * Tải xuống tệp CSV Ma trận năng lực TOEIC trực tiếp trên trình duyệt học viên.
 */
export function exportAbilityMatrixToCsv(
    skills: UserSkillStatResponse[],
    options?: AbilityExportOptions
): void {
    if (!skills || skills.length === 0) return;

    const now = new Date();
    const csvContent = buildAbilityMatrixCsv(skills, options, now);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `ho-so-nang-luc-toeic-${formatLocalDate(now)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}
