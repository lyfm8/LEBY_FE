import type { AbilityStatus } from '@/shared/types/commonTypes';

export type AbilityStatusClassName = 'is-stable' | 'is-developing' | 'is-weak' | 'is-uncertain';

export interface AbilityStatusMeta {
    label: string;
    className: AbilityStatusClassName;
}

export interface AbilityStatusMetaOptions {
    /** Hiển thị in hoa toàn bộ nhãn (dùng cho bảng Hồ sơ năng lực). */
    uppercase?: boolean;
    /** Nhãn/lớp mặc định khi trạng thái không khớp 4 mã chuẩn. */
    fallback?: 'weak' | 'uncertain';
}

const ABILITY_STATUS_META_MAP: Record<AbilityStatus, AbilityStatusMeta> = {
    STABLE: { label: 'Tốt', className: 'is-stable' },
    DEVELOPING: { label: 'Trung bình', className: 'is-developing' },
    WEAK: { label: 'Yếu', className: 'is-weak' },
    UNCERTAIN: { label: 'Chưa đủ dữ liệu', className: 'is-uncertain' },
};

/**
 * Trả về nhãn tiếng Việt và lớp CSS chuẩn thống nhất toàn hệ thống cho trạng thái năng lực TOEIC.
 */
export function getAbilityStatusMeta(
    status?: string | null,
    options: AbilityStatusMetaOptions = {}
): AbilityStatusMeta {
    const { uppercase = false, fallback = 'uncertain' } = options;
    const normalized = status?.trim().toUpperCase() as AbilityStatus | undefined;

    const baseMeta =
        (normalized && ABILITY_STATUS_META_MAP[normalized]) ||
        (fallback === 'weak' ? ABILITY_STATUS_META_MAP.WEAK : ABILITY_STATUS_META_MAP.UNCERTAIN);

    return uppercase
        ? { label: baseMeta.label.toUpperCase(), className: baseMeta.className }
        : baseMeta;
}

/**
 * Trả về nhãn tiếng Việt chuẩn cho trạng thái năng lực TOEIC (dùng cho bảng, thẻ báo cáo và xuất CSV).
 */
export function getAbilityStatusLabel(status?: string | null): string {
    return getAbilityStatusMeta(status).label;
}
