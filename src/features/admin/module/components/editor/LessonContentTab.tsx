import React, { useState, useRef, useEffect } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import type { LessonFormValues } from '../../utils/schema';
import type { AbilityResponse } from '@/features/admin/part/types';
import { useMediaUpload } from '@/features/media/hooks/useMediaUpload';
import { formatClockTime } from '@/shared/utils/formatters';
import {
  Upload,
  Video,
  Trash2,
  Bold,
  Italic,
  List,
  Heading1,
  Heading2,
  Quote,
  ClipboardList,
  Clock,
  Loader2,
  AlertCircle,
} from 'lucide-react';

interface LessonContentTabProps {
  form: UseFormReturn<LessonFormValues>;
  abilities: AbilityResponse[];
  onUploadingChange?: (isUploading: boolean) => void;
}

const formatDuration = (totalSeconds: number): string =>
  formatClockTime(totalSeconds, { includeHours: true });

export const LessonContentTab: React.FC<LessonContentTabProps> = ({
  form,
  abilities,
  onUploadingChange,
}) => {
  const {
    register,
    watch,
    setValue,
    formState: { errors },
  } = form;

  const videoUrl = watch('videoUrl');
  const lessonType = watch('lessonType');
  const durationSeconds = watch('durationSeconds') ?? 0;

  // Định dạng hiển thị chỉ đọc của thời lượng video (hỗ trợ cả video dài >= 1 giờ)
  const durationDisplay = formatDuration(durationSeconds);

  // Quản lý tên file hiển thị cục bộ, preview blob tách riêng khỏi form, trạng thái tải lên và lỗi upload
  const [videoFileName, setVideoFileName] = useState<string>('');
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string>('');
  const [isUploadingVideo, setIsUploadingVideo] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    onUploadingChange?.(isUploadingVideo);
  }, [isUploadingVideo, onUploadingChange]);

  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  // Số thứ tự phiên upload để bỏ qua kết quả của request cũ khi người dùng xóa hoặc chọn tệp mới
  const uploadSeqRef = useRef<number>(0);
  // Theo dõi blob URL tạm thời để luôn thu hồi bộ nhớ trình duyệt khi xong hoặc unmount
  const activeBlobUrlRef = useRef<string | null>(null);
  // Lưu URL video và thời lượng hợp lệ cuối cùng (không phải blob:) để rollback khi upload lỗi
  const lastStableVideoRef = useRef<{ url: string; duration: number }>({
    url: '',
    duration: 0,
  });

  const { uploadSingle } = useMediaUpload();

  // Ghi nhận URL video và thời lượng ổn định mỗi khi form nạp dữ liệu thật (không phải blob tạm)
  useEffect(() => {
    if (videoUrl && !videoUrl.startsWith('blob:')) {
      lastStableVideoRef.current = {
        url: videoUrl,
        duration: durationSeconds,
      };
    } else if (!videoUrl) {
      lastStableVideoRef.current = {
        url: '',
        duration: 0,
      };
    }
  }, [videoUrl, durationSeconds]);

  // Thu hồi blob URL và vô hiệu hóa callback upload đang chạy khi component unmount
  useEffect(() => {
    return () => {
      uploadSeqRef.current += 1;
      if (activeBlobUrlRef.current) {
        URL.revokeObjectURL(activeBlobUrlRef.current);
        activeBlobUrlRef.current = null;
      }
    };
  }, []);

  const revokeActiveBlob = () => {
    if (activeBlobUrlRef.current) {
      URL.revokeObjectURL(activeBlobUrlRef.current);
      activeBlobUrlRef.current = null;
    }
  };

  // Upload tệp video lên Cloudinary, xem trước tạm bằng blob và rollback sạch nếu lỗi
  const uploadVideo = async (file: File) => {
    const currentSeq = uploadSeqRef.current + 1;
    uploadSeqRef.current = currentSeq;

    const rollbackSnapshot = { ...lastStableVideoRef.current };

    setVideoFileName(file.name);
    setUploadError(null);

    revokeActiveBlob();
    const blobUrl = URL.createObjectURL(file);
    activeBlobUrlRef.current = blobUrl;

    // Hiển thị xem trước ngay bằng state local (không ghi blob: vào form videoUrl)
    setPreviewBlobUrl(blobUrl);

    const probeEl = document.createElement('video');
    probeEl.preload = 'metadata';
    probeEl.src = blobUrl;
    probeEl.onloadedmetadata = () => {
      if (uploadSeqRef.current !== currentSeq) return;
      const detected = Math.round(probeEl.duration);
      if (!Number.isNaN(detected) && detected > 0) {
        setValue('durationSeconds', detected, { shouldDirty: true });
      }
    };

    setIsUploadingVideo(true);
    try {
      const saved = await uploadSingle(file);

      // Nếu người dùng đã xóa video, chọn tệp khác hoặc rời trang trong lúc đang tải lên -> bỏ qua
      if (uploadSeqRef.current !== currentSeq) {
        URL.revokeObjectURL(blobUrl);
        return;
      }

      revokeActiveBlob();
      setPreviewBlobUrl('');
      const resolvedDuration =
        typeof saved.duration === 'number' && saved.duration > 0
          ? Math.round(saved.duration)
          : form.getValues('durationSeconds') ?? 0;

      lastStableVideoRef.current = {
        url: saved.url,
        duration: resolvedDuration,
      };
      setValue('videoUrl', saved.url, { shouldDirty: true });
      if (resolvedDuration > 0) {
        setValue('durationSeconds', resolvedDuration, { shouldDirty: true });
      }
    } catch (err: unknown) {
      if (uploadSeqRef.current !== currentSeq) {
        URL.revokeObjectURL(blobUrl);
        return;
      }

      // Thu hồi blob tạm và hoàn tác về video ổn định trước đó để tránh lưu URL blob hỏng vào DB
      revokeActiveBlob();
      setPreviewBlobUrl('');
      setValue('videoUrl', rollbackSnapshot.url, { shouldDirty: false });
      setValue('durationSeconds', rollbackSnapshot.duration, { shouldDirty: false });
      setVideoFileName('');
      if (videoInputRef.current) {
        videoInputRef.current.value = '';
      }

      let detail = err instanceof Error ? err.message : String(err);
      if (typeof err === 'object' && err !== null && 'response' in err) {
        const respData = (
          err as { response?: { data?: { message?: string; errors?: Record<string, string> } } }
        ).response?.data;
        if (respData?.errors && Object.keys(respData.errors).length > 0) {
          detail = Object.values(respData.errors).join('; ');
        } else if (respData?.message) {
          detail = respData.message;
        }
      }
      setUploadError(`Tải video lên thất bại: ${detail}`);
    } finally {
      if (uploadSeqRef.current === currentSeq) {
        setIsUploadingVideo(false);
      }
    }
  };

  // Xử lý chọn file Video từ máy tính
  const handleVideoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void uploadVideo(file);
    }
  };

  // Xóa video, hủy phiên upload đang chạy (nếu có) và đặt lại thời lượng bài giảng về 0
  const removeVideo = () => {
    uploadSeqRef.current += 1;
    revokeActiveBlob();
    setPreviewBlobUrl('');
    setIsUploadingVideo(false);
    setUploadError(null);
    lastStableVideoRef.current = { url: '', duration: 0 };
    setValue('videoUrl', '', { shouldDirty: true });
    setValue('durationSeconds', 0, { shouldDirty: true });
    setVideoFileName('');
    if (videoInputRef.current) videoInputRef.current.value = '';
  };

  // Chèn cú pháp định dạng Markdown tại vị trí con trỏ trong khung nội dung bài học
  const insertTextFormatting = (prefix: string, suffix: string = '') => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const currentVal = textarea.value;
    const selectedText = currentVal.substring(start, end);

    const replacement = `${prefix}${selectedText || 'Văn bản'}${suffix}`;
    const nextVal =
      currentVal.substring(0, start) + replacement + currentVal.substring(end);

    setValue('descriptions', nextVal, { shouldDirty: true });

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(
        start + prefix.length,
        start + prefix.length + (selectedText.length || 7)
      );
    }, 0);
  };

  return (
    <div className="tab-content-wrapper">
      {/* 1. Thông tin cơ bản bài học */}
      <div className="tab-card">
        <h3 className="tab-card-title">Cấu hình bài học</h3>

        <div className="form-group">
          <label className="form-label">
            Tên bài học <span className="text-red">*</span>
          </label>
          <input
            {...register('title')}
            type="text"
            className="form-input"
            placeholder="VD: At the Restaurant - Chi tiết gọi món & thanh toán"
          />
          {errors.title && <p className="form-error">{errors.title.message}</p>}
        </div>

        <div className="form-row-3">
          <div className="form-group">
            <label className="form-label">
              Thứ tự bài học <span className="text-red">*</span>
            </label>
            <input
              {...register('orderNo', { valueAsNumber: true })}
              type="number"
              min="1"
              className="form-input"
            />
            {errors.orderNo && <p className="form-error">{errors.orderNo.message}</p>}
          </div>

          <div className="form-group">
            <label className="form-label">Năng lực rèn luyện (Ability)</label>
            <select
              {...register('abilityId', {
                setValueAs: (v) => (v === '' ? null : Number(v)),
              })}
              className="form-input"
            >
              <option value="">-- Không gán năng lực --</option>
              {abilities.map((ab) => (
                <option key={ab.id} value={ab.id}>
                  {ab.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Chế độ học viên</label>
            <div className="checkbox-toggle-wrapper">
              <label className="toggle-switch">
                <input type="checkbox" {...register('isFree')} />
                <span className="slider round" />
              </label>
              <span className="toggle-label">
                {watch('isFree') ? 'Bài học Miễn phí' : 'Yêu cầu Trả phí (Pro)'}
              </span>
            </div>
          </div>
        </div>

        {/* Loại bài học và Thời lượng */}
        <div className="form-row-2">
          <div className="form-group">
            <label className="form-label">
              Loại bài học <span className="text-red">*</span>
            </label>
            <div className="radio-pill-group">
              <label className={`radio-pill ${lessonType === 'VIDEO' ? 'selected' : ''}`}>
                <input
                  type="radio"
                  {...register('lessonType')}
                  value="VIDEO"
                />
                <Video size={14} />
                <span>Video bài giảng</span>
              </label>
              <label className={`radio-pill ${lessonType === 'PRACTICE' ? 'selected' : ''}`}>
                <input
                  type="radio"
                  {...register('lessonType')}
                  value="PRACTICE"
                />
                <ClipboardList size={14} />
                <span>Bài thực hành</span>
              </label>
            </div>
            {errors.lessonType && <p className="form-error">{errors.lessonType.message}</p>}
          </div>

          {/* Giữ trường ẩn durationSeconds để gửi đúng thời lượng tự động từ video về Backend */}
          <input
            type="hidden"
            {...register('durationSeconds', { valueAsNumber: true })}
          />

          {/* Chỉ hiển thị thời lượng tự động (chỉ đọc) đối với Video bài giảng */}
          {lessonType === 'VIDEO' && (
            <div className="form-group">
              <label className="form-label">
                Thời lượng video (tự động từ tệp tải lên)
              </label>
              <div className="duration-readonly-box" aria-live="polite">
                <Clock size={15} className="duration-readonly-icon" />
                {isUploadingVideo ? (
                  <span className="duration-readonly-placeholder">
                    Đang tải lên và đọc thời lượng video...
                  </span>
                ) : videoUrl && durationSeconds > 0 ? (
                  <span className="duration-readonly-value">
                    <strong>{durationDisplay}</strong>
                    <span className="duration-readonly-seconds">({durationSeconds} giây)</span>
                  </span>
                ) : (
                  <span className="duration-readonly-placeholder">
                    Chưa có video — sẽ tự cập nhật khi tải video lên
                  </span>
                )}
              </div>
              {errors.durationSeconds && <p className="form-error">{errors.durationSeconds.message}</p>}
            </div>
          )}
        </div>
      </div>

      {/* 2. Video bài giảng: chỉ hiển thị cho loại bài học Video */}
      {lessonType === 'VIDEO' && (
        <div className="tab-card">
          <div className="card-header-with-hint">
            <h3 className="tab-card-title">Video bài giảng</h3>
          </div>

          {uploadError && (
            <div
              className="form-error"
              role="alert"
              style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}
            >
              <AlertCircle size={14} />
              <span>{uploadError}</span>
            </div>
          )}

          <div className={`media-dropzone-box ${previewBlobUrl || videoUrl ? 'has-media' : ''}`}>
            <div className="dropzone-header">
              <div className="icon-tag text-blue">
                <Video size={16} />
                <span>Tệp Video bài giảng (.mp4, .webm)</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {isUploadingVideo && (
                  <span className="upload-loading-badge">
                    <Loader2 size={12} className="spin-icon" /> Đang tải lên...
                  </span>
                )}
                {(previewBlobUrl || videoUrl) && (
                  <button
                    type="button"
                    className="btn-remove-media"
                    onClick={removeVideo}
                    title="Xóa video"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            </div>

            {previewBlobUrl || videoUrl ? (
              <div className="media-file-info">
                <p className="file-name" title={videoFileName || videoUrl}>
                  {videoFileName || 'Video bài giảng đã tải lên'}
                </p>
                <div className="video-preview-wrapper">
                  <video
                    src={previewBlobUrl || videoUrl}
                    controls
                    className="preview-video-player"
                    onLoadedMetadata={(event) => {
                      // Tự đồng bộ thời lượng thực tế từ tệp video khi xem trước mà không làm bẩn form nếu đang đọc từ DB
                      const resolved = Math.round(event.currentTarget.duration);
                      if (!Number.isNaN(resolved) && resolved > 0 && resolved !== durationSeconds) {
                        setValue('durationSeconds', resolved, { shouldDirty: Boolean(previewBlobUrl) });
                      }
                    }}
                  />
                </div>
              </div>
            ) : (
              <div
                className="dropzone-empty-area"
                onClick={() => videoInputRef.current?.click()}
              >
                <Upload size={22} className="dropzone-icon" />
                <p className="dropzone-text">Bấm để chọn Video từ máy tính</p>
                <span className="dropzone-subtext">Hỗ trợ MP4, WEBM tối đa 200MB</span>
              </div>
            )}
            <input
              ref={videoInputRef}
              type="file"
              accept="video/mp4,video/webm"
              onChange={handleVideoFileChange}
              style={{ display: 'none' }}
            />
          </div>
        </div>
      )}

      {/* 3. Soạn thảo Nội dung Văn bản (Chỉ hiển thị cho Video bài giảng lý thuyết) */}
      {lessonType === 'VIDEO' && (
        <div className="tab-card">
          <h3 className="tab-card-title">Nội dung bài học văn bản (Lý thuyết & Từ vựng)</h3>

          <div className="rich-editor-toolbar">
            <button
              type="button"
              className="toolbar-btn"
              title="In đậm"
              onClick={() => insertTextFormatting('**', '**')}
            >
              <Bold size={14} />
            </button>
            <button
              type="button"
              className="toolbar-btn"
              title="In nghiêng"
              onClick={() => insertTextFormatting('*', '*')}
            >
              <Italic size={14} />
            </button>
            <button
              type="button"
              className="toolbar-btn"
              title="Tiêu đề 1"
              onClick={() => insertTextFormatting('# ')}
            >
              <Heading1 size={14} />
            </button>
            <button
              type="button"
              className="toolbar-btn"
              title="Tiêu đề 2"
              onClick={() => insertTextFormatting('## ')}
            >
              <Heading2 size={14} />
            </button>
            <button
              type="button"
              className="toolbar-btn"
              title="Danh sách gạch đầu dòng"
              onClick={() => insertTextFormatting('- ')}
            >
              <List size={14} />
            </button>
            <button
              type="button"
              className="toolbar-btn"
              title="Trích dẫn"
              onClick={() => insertTextFormatting('> ')}
            >
              <Quote size={14} />
            </button>
          </div>

          <textarea
            {...register('descriptions')}
            ref={(e) => {
              register('descriptions').ref(e);
              textareaRef.current = e;
            }}
            rows={10}
            className="rich-textarea"
            placeholder="Nhập nội dung giảng dạy, mẹo làm bài, danh sách từ vựng trọng tâm..."
          />
        </div>
      )}
    </div>
  );
};
