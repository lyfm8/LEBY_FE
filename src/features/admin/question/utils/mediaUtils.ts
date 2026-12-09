import type { MediaKind } from '../types';

export const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB
export const MAX_AUDIO_SIZE = 20 * 1024 * 1024; // 20 MB
export const MAX_VIDEO_SIZE = 100 * 1024 * 1024; // 100 MB
export const MAX_FILES_PER_BATCH = 10;

export const AUDIO_FORMATS = ['mp3', 'wav', 'm4a', 'ogg', 'aac', 'flac'] as const;
export const VIDEO_FORMATS = ['mp4', 'webm', 'mov', 'avi', 'mkv'] as const;
export const IMAGE_FORMATS = ['jpg', 'jpeg', 'png', 'webp', 'gif'] as const;

interface MediaKindCandidate {
    kind?: string | null;
    format?: string | null;
    resourceType?: string | null;
}

/**
 * Suy luận loại media chuẩn (`IMAGE` | `AUDIO` | `VIDEO`) từ metadata lưu trữ hoặc định dạng tệp.
 */
export function resolveMediaKind(media: MediaKindCandidate): MediaKind {
    if (media.kind === 'IMAGE' || media.kind === 'AUDIO' || media.kind === 'VIDEO') {
        return media.kind;
    }
    const fmt = media.format?.toLowerCase() || '';
    if ((AUDIO_FORMATS as readonly string[]).includes(fmt)) return 'AUDIO';
    if ((VIDEO_FORMATS as readonly string[]).includes(fmt)) return 'VIDEO';
    if (media.resourceType?.toLowerCase() === 'video') return 'VIDEO';
    return 'IMAGE';
}

export interface ValidateMediaFileOptions {
    allowedKinds?: readonly MediaKind[];
    includeFilename?: boolean;
}

/**
 * Kiểm tra định dạng, quyền cho phép theo loại câu hỏi và giới hạn dung lượng của một tệp media.
 */
export function validateMediaFile(
    file: File,
    options?: ValidateMediaFileOptions
): string | null {
    const allowedKinds = options?.allowedKinds;
    const includeFilename = options?.includeFilename ?? false;

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const isAudio = (AUDIO_FORMATS as readonly string[]).includes(ext) || file.type.startsWith('audio/');
    const isVideo = (VIDEO_FORMATS as readonly string[]).includes(ext) || file.type.startsWith('video/');
    const isImage = (IMAGE_FORMATS as readonly string[]).includes(ext) || file.type.startsWith('image/');

    if (isAudio) {
        if (allowedKinds && !allowedKinds.includes('AUDIO')) {
            return 'Phần thi này không cho phép đính kèm tệp âm thanh (Audio)';
        }
        if (file.size > MAX_AUDIO_SIZE) {
            return includeFilename
                ? `Tệp âm thanh "${file.name}" vượt quá giới hạn 20 MB`
                : 'Dung lượng tệp âm thanh không được vượt quá 20 MB';
        }
        return null;
    }

    if (isVideo) {
        if (allowedKinds && !allowedKinds.includes('VIDEO')) {
            return 'Loại câu hỏi này không hỗ trợ đính kèm Video';
        }
        if (file.size > MAX_VIDEO_SIZE) {
            return includeFilename
                ? `Tệp video "${file.name}" vượt quá giới hạn 100 MB`
                : 'Dung lượng video không được vượt quá 100 MB';
        }
        return null;
    }

    if (isImage) {
        if (allowedKinds && !allowedKinds.includes('IMAGE')) {
            return 'Loại câu hỏi này không hỗ trợ đính kèm hình ảnh';
        }
        if (file.size > MAX_IMAGE_SIZE) {
            return includeFilename
                ? `Hình ảnh "${file.name}" vượt quá giới hạn 5 MB`
                : 'Dung lượng hình ảnh không được vượt quá 5 MB';
        }
        return null;
    }

    return includeFilename
        ? `Tệp "${file.name}" không đúng định dạng hỗ trợ (JPG, PNG, WEBP, MP3, WAV, M4A, MP4)`
        : 'Định dạng tệp tin không được hỗ trợ (chỉ nhận JPG, PNG, WEBP, MP3, WAV, MP4)';
}

/**
 * Kiểm tra danh sách nhiều tệp media trước khi tải hàng loạt trong Media Library.
 */
export function validateMediaBatch(
    files: File[],
    maxFiles = MAX_FILES_PER_BATCH
): string | null {
    if (files.length > maxFiles) {
        return `Mỗi lần chỉ được tải lên tối đa ${maxFiles} tệp media`;
    }
    for (const file of files) {
        const error = validateMediaFile(file, { includeFilename: true });
        if (error) return error;
    }
    return null;
}
