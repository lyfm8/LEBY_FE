import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Check, AlertCircle, Pencil, X } from 'lucide-react';
import { isPastIsoDate } from '@/features/auth/utils/dateFormat';
import type { ProfileActionResult } from '../hooks/useProfile';
import type {
    UserInfoResponse,
    UserTargetResponse,
    UpdateProfileRequest,
    ELearnerType,
} from '../types/profileTypes';
import { LEARNER_TYPE_LABELS } from '../types/profileTypes';

// Giới hạn độ dài họ tên khớp @Size(min = 2, max = 150) ở UpdateProfileRequest
const MIN_FULL_NAME_LENGTH = 2;
const MAX_FULL_NAME_LENGTH = 150;

/**
 * Lấy ngày hôm qua theo giờ máy khách định dạng YYYY-MM-DD để gán vào thuộc tính max
 * của ô ngày sinh (khớp ràng buộc @Past của Backend: không cho phép hôm nay và tương lai).
 */
function getYesterdayIsoDate(): string {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const year = yesterday.getFullYear();
    const month = String(yesterday.getMonth() + 1).padStart(2, '0');
    const day = String(yesterday.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

interface ProfileInfoTabProps {
    user: UserInfoResponse;
    target: UserTargetResponse | null;
    onSave: (data: UpdateProfileRequest) => Promise<ProfileActionResult>;
}

/**
 * Tab hiển thị và cập nhật thông tin cá nhân cùng Mục tiêu điểm số TOEIC (AIM).
 * 
 * @param user Thông tin tài khoản người học hiện tại
 * @param target Mục tiêu điểm số TOEIC và ngày thiết lập
 * @param onSave Callback lưu thông tin cá nhân lên server
 */
export function ProfileInfoTab({ user, target, onSave }: ProfileInfoTabProps) {
    const [fullName, setFullName] = useState(user.fullName || '');
    const [dob, setDob] = useState(user.dob || '');
    const [learnerType, setLearnerType] = useState<ELearnerType | ''>(user.learnerType || '');
    // Trạng thái cho phép chỉnh sửa thông tin (mặc định khóa các field để tránh thao tác nhầm)
    const [isEditing, setIsEditing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [successMsg, setSuccessMsg] = useState('');
    const [errorMsg, setErrorMsg] = useState('');
    // Thông báo lỗi hiển thị trực tiếp dưới ô Họ và tên & Ngày sinh
    const [fullNameError, setFullNameError] = useState('');
    const [dobError, setDobError] = useState('');

    // Tính sẵn ngày lớn nhất hợp lệ (hôm qua) cho date picker
    const maxDobDate = useMemo(() => getYesterdayIsoDate(), []);

    useEffect(() => {
        setFullName(user.fullName || '');
        setDob(user.dob || '');
        setLearnerType(user.learnerType || '');
    }, [user]);

    /**
     * Hủy bỏ chỉnh sửa và hoàn tác các trường dữ liệu về thông tin gốc của người dùng.
     */
    function handleCancel() {
        setFullName(user.fullName || '');
        setDob(user.dob || '');
        setLearnerType(user.learnerType || '');
        setErrorMsg('');
        setFullNameError('');
        setDobError('');
        setIsEditing(false);
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setErrorMsg('');
        setSuccessMsg('');
        setFullNameError('');
        setDobError('');

        // Bước 1: Validate hợp lệ họ và tên (hiển thị lỗi inline ngay dưới ô input + banner)
        const trimmedName = fullName.trim();
        if (!trimmedName || trimmedName.length < MIN_FULL_NAME_LENGTH) {
            const msg = 'Họ và tên không được để trống (tối thiểu 2 ký tự).';
            setFullNameError(msg);
            setErrorMsg(msg);
            return;
        }
        if (trimmedName.length > MAX_FULL_NAME_LENGTH) {
            const msg = `Họ và tên không được vượt quá ${MAX_FULL_NAME_LENGTH} ký tự.`;
            setFullNameError(msg);
            setErrorMsg(msg);
            return;
        }

        // Bước 2: Validate ngày sinh phải nằm trong quá khứ (khớp @Past của Backend)
        if (dob && !isPastIsoDate(dob)) {
            const msg = 'Ngày sinh phải là ngày trong quá khứ.';
            setDobError(msg);
            setErrorMsg(msg);
            return;
        }

        // Bước 3: Gửi request cập nhật và hiển thị chính xác phản hồi thành công hoặc lỗi từ Backend
        setIsSaving(true);
        try {
            const result = await onSave({
                fullName: trimmedName,
                dob: dob || null,
                learnerType: learnerType ? learnerType : null,
            });

            if (result.success) {
                setSuccessMsg('Đã lưu thông tin cá nhân thành công!');
                setIsEditing(false);
            } else {
                setErrorMsg(result.error || 'Không thể lưu thông tin cá nhân. Vui lòng thử lại.');
            }
        } finally {
            setIsSaving(false);
        }
    }

    return (
        <div className="pf-tab-content">
            {/* Form chỉnh sửa thông tin tài khoản (UC16) & Mục tiêu điểm AIM */}
            <div className="pf-card">
                <div className="pf-card__header">
                    <h3 className="pf-card__title">Thông tin tài khoản</h3>
                    <Link to="/target-selection" className="pf-target-change-btn">
                        {target ? 'Thay đổi mục tiêu' : 'Thiết lập mục tiêu ngay'}
                    </Link>
                </div>

                {successMsg && (
                    <div className="pf-alert-success" role="alert">
                        <Check size={16} />
                        <span>{successMsg}</span>
                    </div>
                )}

                {errorMsg && (
                    <div className="pf-alert-error" role="alert">
                        <AlertCircle size={16} />
                        <span>{errorMsg}</span>
                    </div>
                )}

                <form className="pf-form" onSubmit={handleSubmit} noValidate>
                    <div className="pf-form__grid">
                        <div className="pf-form__group">
                            <div className="pf-form__label-row">
                                <label className="pf-form__label" htmlFor="pf-fullname-input">
                                    Họ và tên <span className="pf-required">*</span>
                                </label>
                                {isEditing && (
                                    <span
                                        className={`pf-char-count ${
                                            fullName.trim().length > MAX_FULL_NAME_LENGTH ? 'is-over' : ''
                                        }`}
                                    >
                                        {fullName.trim().length}/{MAX_FULL_NAME_LENGTH}
                                    </span>
                                )}
                            </div>
                            <input
                                id="pf-fullname-input"
                                type="text"
                                className={`pf-form__input ${!isEditing ? 'is-disabled' : ''} ${fullNameError ? 'is-error' : ''}`}
                                value={fullName}
                                onChange={(e) => {
                                    const nextVal = e.target.value;
                                    setFullName(nextVal);
                                    if (nextVal.trim().length > MAX_FULL_NAME_LENGTH) {
                                        setFullNameError(
                                            `Họ và tên không được vượt quá ${MAX_FULL_NAME_LENGTH} ký tự.`
                                        );
                                    } else if (fullNameError) {
                                        setFullNameError('');
                                    }
                                }}
                                placeholder="Nhập họ và tên của bạn"
                                disabled={!isEditing}
                                aria-invalid={Boolean(fullNameError)}
                                required
                            />
                            {fullNameError && (
                                <span className="pf-form__error" role="alert">
                                    {fullNameError}
                                </span>
                            )}
                        </div>

                        <div className="pf-form__group">
                            <label className="pf-form__label">Địa chỉ Email</label>
                            <input
                                type="email"
                                className="pf-form__input is-disabled"
                                value={user.email}
                                disabled
                                title="Địa chỉ email định danh không thể thay đổi"
                            />
                        </div>

                        <div className="pf-form__group">
                            <label className="pf-form__label" htmlFor="pf-dob-input">Ngày sinh</label>
                            <input
                                id="pf-dob-input"
                                type="date"
                                max={maxDobDate}
                                className={`pf-form__input ${!isEditing ? 'is-disabled' : ''} ${dobError ? 'is-error' : ''}`}
                                value={dob}
                                onChange={(e) => {
                                    // Cập nhật ngày sinh và xóa lỗi cũ ngay khi người dùng chỉnh lại giá trị
                                    setDob(e.target.value);
                                    if (dobError) setDobError('');
                                }}
                                disabled={!isEditing}
                            />
                            {/* Hiển thị lỗi ngay dưới ô Ngày sinh khi nhập ngày trong tương lai */}
                            {dobError && <span className="pf-form__error">{dobError}</span>}
                        </div>

                        <div className="pf-form__group">
                            <label className="pf-form__label" htmlFor="pf-aim-score">
                                Mục tiêu điểm TOEIC (AIM)
                            </label>
                            <input
                                id="pf-aim-score"
                                type="text"
                                className="pf-form__input is-disabled"
                                value={target ? String(target.targetTotalScore) : 'Chưa thiết lập'}
                                disabled
                                title={
                                    target?.description
                                        ? `${target.description} — Nhấn "Thay đổi mục tiêu" để cập nhật`
                                        : 'Nhấn "Thay đổi mục tiêu" ở góc phải để thiết lập điểm AIM'
                                }
                            />
                        </div>

                        <div className="pf-form__group pf-form__group--full">
                            <label className="pf-form__label">Đối tượng học tập</label>
                            <select
                                className={`pf-form__select ${!isEditing ? 'is-disabled' : ''}`}
                                value={learnerType}
                                onChange={(e) => setLearnerType(e.target.value as ELearnerType)}
                                disabled={!isEditing}
                            >
                                <option value="">-- Chọn đối tượng học tập phù hợp --</option>
                                {(Object.keys(LEARNER_TYPE_LABELS) as ELearnerType[]).map((key) => (
                                    <option key={key} value={key}>
                                        {LEARNER_TYPE_LABELS[key]}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="pf-form__actions">
                        {!isEditing ? (
                            <button
                                type="button"
                                className="pf-btn-edit"
                                onClick={() => setIsEditing(true)}
                            >
                                <Pencil size={16} />
                                <span>Chỉnh sửa</span>
                            </button>
                        ) : (
                            <button
                                type="button"
                                className="pf-btn-cancel"
                                onClick={handleCancel}
                                disabled={isSaving}
                            >
                                <X size={16} />
                                <span>Hủy</span>
                            </button>
                        )}

                        <button
                            type="submit"
                            className="pf-btn-save"
                            disabled={!isEditing || isSaving}
                        >
                            {isSaving ? 'Đang lưu...' : 'Lưu thay đổi'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
