import React, { useRef, useState } from 'react';
import { AlertCircle, Loader2, UploadCloud } from 'lucide-react';
import { useMediaUpload } from '@/features/media';
import type { MediaKind, QuestionMediaItem } from '../../types';
import { resolveMediaKind, validateMediaFile } from '../../utils/mediaUtils';
import { MediaPreview } from './MediaPreview';

interface MediaUploaderProps {
    medias: QuestionMediaItem[];
    onChange: (medias: QuestionMediaItem[]) => void;
    maxFiles?: number;
    allowedKinds?: MediaKind[];
    label?: string;
    hint?: string;
}

export const MediaUploader: React.FC<MediaUploaderProps> = ({
    medias,
    onChange,
    maxFiles = 3,
    allowedKinds = ['IMAGE', 'AUDIO', 'VIDEO'],
    label = 'Tệp đa phương tiện (Ảnh / Audio / Video)',
    hint = 'Kéo thả hoặc chọn tệp tin từ máy tính. Hệ thống sẽ tự nhận diện loại tệp.',
}) => {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const replaceIndexRef = useRef<number | null>(null);
    const [validationError, setValidationError] = useState<string | null>(null);
    const { uploadSingle, isUploading } = useMediaUpload();

    const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setValidationError(null);
        const error = validateMediaFile(file, { allowedKinds });
        if (error) {
            setValidationError(error);
            if (fileInputRef.current) fileInputRef.current.value = '';
            return;
        }

        try {
            const savedMedia = await uploadSingle(file);
            const kind = resolveMediaKind(savedMedia);

            const newItem: QuestionMediaItem = {
                mediaId: savedMedia.id,
                publicId: savedMedia.publicId,
                url: savedMedia.url,
                kind,
                format: savedMedia.format,
                bytes: savedMedia.bytes,
                originalFilename: savedMedia.originalFilename || file.name,
                duration: savedMedia.duration,
                width: savedMedia.width,
                height: savedMedia.height,
                orderNo: medias.length + 1,
            };

            if (replaceIndexRef.current !== null && replaceIndexRef.current >= 0) {
                const nextMedias = [...medias];
                nextMedias[replaceIndexRef.current] = {
                    ...newItem,
                    orderNo: replaceIndexRef.current + 1,
                };
                onChange(nextMedias);
                replaceIndexRef.current = null;
            } else {
                onChange([...medias, newItem]);
            }
        } catch (uploadErr) {
            setValidationError(
                uploadErr instanceof Error
                    ? uploadErr.message
                    : 'Tải tệp tin lên máy chủ thất bại, vui lòng thử lại'
            );
        } finally {
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        }
    };

    const handleRemoveMedia = (index: number) => {
        const nextMedias = medias
            .filter((_, idx) => idx !== index)
            .map((item, idx) => ({ ...item, orderNo: idx + 1 }));
        onChange(nextMedias);
    };

    const handleReplaceMedia = (index: number) => {
        replaceIndexRef.current = index;
        fileInputRef.current?.click();
    };

    const canAddMore = medias.length < maxFiles;

    return (
        <div className="media-uploader-component">
            {/* Input file ẩn */}
            <input
                ref={fileInputRef}
                type="file"
                style={{ display: 'none' }}
                accept="image/*,audio/*,video/*,.mp3,.wav,.m4a,.mp4,.webm,.png,.jpg,.jpeg,.webp"
                onChange={handleFileSelected}
                disabled={isUploading}
            />

            {/* Vùng Dropzone nếu còn chỗ trống */}
            {canAddMore && (
                <div
                    className={`media-dropzone ${isUploading ? 'disabled' : ''}`}
                    onClick={() => {
                        if (!isUploading) {
                            replaceIndexRef.current = null;
                            fileInputRef.current?.click();
                        }
                    }}
                >
                    {isUploading ? (
                        <div className="media-dropzone-loading">
                            <Loader2 className="animate-spin" size={28} color="#ea580c" />
                            <span className="media-dropzone-loading-text">
                                Đang tải tệp tin lên Cloudinary và lưu dữ liệu...
                            </span>
                        </div>
                    ) : (
                        <div className="media-dropzone-empty">
                            <UploadCloud className="media-dropzone-icon" size={32} />
                            <span className="media-dropzone-title">
                                Bấm để tải lên hoặc kéo thả tệp vào đây
                            </span>
                            <span className="media-dropzone-hint">
                                {hint}
                            </span>
                        </div>
                    )}
                </div>
            )}

            {/* Cảnh báo lỗi validation */}
            {validationError && (
                <div className="media-error-alert">
                    <AlertCircle size={16} style={{ flexShrink: 0 }} />
                    <span>{validationError}</span>
                </div>
            )}

            {/* Danh sách media đã upload - hiển thị nội dung bên dưới có thể play được */}
            {medias.length > 0 && (
                <div className="media-preview-list">
                    {medias.map((media, idx) => (
                        <MediaPreview
                            key={`${media.mediaId}-${idx}`}
                            media={media}
                            onRemove={() => handleRemoveMedia(idx)}
                            onReplace={() => handleReplaceMedia(idx)}
                        />
                    ))}
                </div>
            )}
        </div>
    );
};

