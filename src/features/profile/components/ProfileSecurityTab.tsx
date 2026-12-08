import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Lock, AlertCircle, Pencil, X, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { profileService } from '../services/profileService';

// Giới hạn độ dài và quy tắc độ mạnh mật khẩu đồng bộ với màn hình Đăng ký (UC01)
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES = 72;
const PASSWORD_STRENGTH_REGEX = /(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/;

interface BackendErrorBody {
    message?: string;
    errors?: Record<string, string>;
}

/**
 * Trích xuất thông báo lỗi chi tiết từ phản hồi Backend (ưu tiên lỗi validation từng trường).
 *
 * @param err Đối tượng lỗi bắt được từ Axios
 * @returns Chuỗi thông báo lỗi tiếng Việt rõ ràng cho người dùng
 */
function extractChangePasswordError(err: unknown): string {
    // Kiểm tra có phải lỗi phản hồi HTTP từ Axios hay không
    if (axios.isAxiosError<BackendErrorBody>(err)) {
        const data = err.response?.data;
        // Ưu tiên lấy chi tiết lỗi validation theo từng field (trường hợp Backend trả "Validation failed")
        if (data?.errors && typeof data.errors === 'object') {
            const fieldMessages = Object.values(data.errors).filter(
                (item): item is string => typeof item === 'string' && item.trim().length > 0
            );
            if (fieldMessages.length > 0) {
                return fieldMessages.join(' ');
            }
        }
        // Fallback sang thông điệp nghiệp vụ trực tiếp từ Backend nếu không phải chuỗi chung chung
        if (data?.message && data.message !== 'Validation failed') {
            return data.message;
        }
    }
    return 'Đã xảy ra lỗi khi đổi mật khẩu. Vui lòng thử lại sau.';
}

/**
 * Tab quản lý bảo mật tài khoản và đổi mật khẩu người dùng (UC16).
 * Mặc định các trường mật khẩu bị khóa cho đến khi người dùng bấm nút Chỉnh sửa.
 */
export function ProfileSecurityTab() {
    const navigate = useNavigate();
    const { setUser } = useAuth();
    const [oldPassword, setOldPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    // Trạng thái cho phép chỉnh sửa mật khẩu (mặc định khóa các trường)
    const [isEditing, setIsEditing] = useState(false);
    // Trạng thái ẩn/hiện riêng biệt cho từng ô nhập mật khẩu
    const [isOldPasswordVisible, setIsOldPasswordVisible] = useState(false);
    const [isNewPasswordVisible, setIsNewPasswordVisible] = useState(false);
    const [isConfirmPasswordVisible, setIsConfirmPasswordVisible] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState('');

    /**
     * Hủy bỏ thao tác đổi mật khẩu, xóa trắng form và khóa lại các trường.
     */
    function handleCancel() {
        setOldPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setIsOldPasswordVisible(false);
        setIsNewPasswordVisible(false);
        setIsConfirmPasswordVisible(false);
        setError('');
        setIsEditing(false);
    }

    async function handlePasswordChange(e: React.FormEvent) {
        e.preventDefault();
        setError('');

        // Bước 1: Kiểm tra tính hợp lệ của mật khẩu hiện tại và mật khẩu mới
        if (!oldPassword) {
            setError('Vui lòng nhập mật khẩu hiện tại.');
            return;
        }

        if (newPassword.length < MIN_PASSWORD_LENGTH) {
            setError(`Mật khẩu mới phải có tối thiểu ${MIN_PASSWORD_LENGTH} ký tự.`);
            return;
        }

        // Kiểm tra giới hạn tối đa 72 byte UTF-8 khớp chuẩn BCrypt ở Backend
        const newPasswordBytes = new TextEncoder().encode(newPassword).length;
        if (newPassword.length > MAX_PASSWORD_BYTES || newPasswordBytes > MAX_PASSWORD_BYTES) {
            setError(`Mật khẩu mới không được vượt quá ${MAX_PASSWORD_BYTES} ký tự.`);
            return;
        }

        // Kiểm tra độ mạnh mật khẩu khớp quy tắc đăng ký: tối thiểu 1 chữ hoa, 1 chữ thường và 1 chữ số
        if (!PASSWORD_STRENGTH_REGEX.test(newPassword)) {
            setError('Mật khẩu mới phải chứa ít nhất 1 chữ hoa, 1 chữ thường và 1 chữ số.');
            return;
        }

        if (newPassword === oldPassword) {
            setError('Mật khẩu mới không được trùng với mật khẩu đang sử dụng.');
            return;
        }

        if (newPassword !== confirmPassword) {
            setError('Mật khẩu xác nhận không khớp với mật khẩu mới.');
            return;
        }

        // Bước 2: Gửi request cập nhật mật khẩu lên server
        setIsSubmitting(true);
        try {
            const res = await profileService.changePassword({ oldPassword, newPassword, confirmPassword });
            if (res.success) {
                setOldPassword('');
                setNewPassword('');
                setConfirmPassword('');
                setIsEditing(false);
                // Xóa trạng thái phiên phía client và đưa về trang đăng nhập để đăng nhập lại bằng mật khẩu mới
                setUser(null);
                navigate('/login', {
                    replace: true,
                    state: {
                        successMessage: 'Đổi mật khẩu thành công! Vui lòng đăng nhập lại bằng mật khẩu mới.',
                    },
                });
            } else {
                setError(res.message || 'Đổi mật khẩu thất bại. Vui lòng kiểm tra lại thông tin.');
            }
        } catch (err: unknown) {
            // Hiển thị chính xác thông báo lỗi validation / nghiệp vụ trả về từ Backend
            setError(extractChangePasswordError(err));
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <div className="pf-tab-content">
            {/* Đổi mật khẩu tài khoản (UC16) */}
            <div className="pf-card">
                <div className="pf-card__header-simple">
                    <Lock size={20} className="pf-icon-orange" />
                    <h3 className="pf-card__title">Đổi mật khẩu tài khoản</h3>
                </div>

                {error && (
                    <div className="pf-alert-error" role="alert">
                        <AlertCircle size={16} />
                        <span>{error}</span>
                    </div>
                )}

                <form className="pf-form" onSubmit={handlePasswordChange}>
                    <div className="pf-form__group">
                        <label className="pf-form__label" htmlFor="pf-old-password">
                            Mật khẩu hiện tại <span className="pf-required">*</span>
                        </label>
                        <div className="pf-password-wrapper">
                            <input
                                id="pf-old-password"
                                type={isOldPasswordVisible ? 'text' : 'password'}
                                className={`pf-form__input ${!isEditing ? 'is-disabled' : ''}`}
                                value={oldPassword}
                                onChange={(e) => setOldPassword(e.target.value)}
                                placeholder={isEditing ? 'Nhập mật khẩu đang dùng' : '••••••••'}
                                disabled={!isEditing}
                                required
                            />
                            {/* Nút bật/tắt hiển thị mật khẩu hiện tại */}
                            <button
                                type="button"
                                className="pf-password-toggle"
                                onClick={() => setIsOldPasswordVisible((prev) => !prev)}
                                disabled={!isEditing}
                                aria-label={isOldPasswordVisible ? 'Ẩn mật khẩu hiện tại' : 'Hiện mật khẩu hiện tại'}
                                title={isOldPasswordVisible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                            >
                                {isOldPasswordVisible ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                        </div>
                    </div>

                    <div className="pf-form__group">
                        <label className="pf-form__label" htmlFor="pf-new-password">
                            Mật khẩu mới <span className="pf-required">*</span>
                        </label>
                        <div className="pf-password-wrapper">
                            <input
                                id="pf-new-password"
                                type={isNewPasswordVisible ? 'text' : 'password'}
                                className={`pf-form__input ${!isEditing ? 'is-disabled' : ''}`}
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                placeholder={isEditing ? '8–72 ký tự gồm chữ hoa, chữ thường và số' : '••••••••'}
                                disabled={!isEditing}
                                required
                            />
                            {/* Nút bật/tắt hiển thị mật khẩu mới */}
                            <button
                                type="button"
                                className="pf-password-toggle"
                                onClick={() => setIsNewPasswordVisible((prev) => !prev)}
                                disabled={!isEditing}
                                aria-label={isNewPasswordVisible ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'}
                                title={isNewPasswordVisible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                            >
                                {isNewPasswordVisible ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                        </div>
                        {/* Hiển thị gợi ý quy tắc mật khẩu đồng bộ với đăng ký khi ở chế độ chỉnh sửa */}
                        {isEditing && (
                            <span className="pf-form__hint">
                                Từ 8 đến 72 ký tự, bao gồm ít nhất 1 chữ hoa, 1 chữ thường và 1 chữ số.
                            </span>
                        )}
                    </div>

                    <div className="pf-form__group">
                        <label className="pf-form__label" htmlFor="pf-confirm-password">
                            Xác nhận mật khẩu mới <span className="pf-required">*</span>
                        </label>
                        <div className="pf-password-wrapper">
                            <input
                                id="pf-confirm-password"
                                type={isConfirmPasswordVisible ? 'text' : 'password'}
                                className={`pf-form__input ${!isEditing ? 'is-disabled' : ''}`}
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                placeholder={isEditing ? 'Nhập lại mật khẩu mới' : '••••••••'}
                                disabled={!isEditing}
                                required
                            />
                            {/* Nút bật/tắt hiển thị xác nhận mật khẩu mới */}
                            <button
                                type="button"
                                className="pf-password-toggle"
                                onClick={() => setIsConfirmPasswordVisible((prev) => !prev)}
                                disabled={!isEditing}
                                aria-label={isConfirmPasswordVisible ? 'Ẩn xác nhận mật khẩu' : 'Hiện xác nhận mật khẩu'}
                                title={isConfirmPasswordVisible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                            >
                                {isConfirmPasswordVisible ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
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
                                disabled={isSubmitting}
                            >
                                <X size={16} />
                                <span>Hủy</span>
                            </button>
                        )}

                        <button
                            type="submit"
                            className="pf-btn-save"
                            disabled={!isEditing || isSubmitting}
                        >
                            {isSubmitting ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
