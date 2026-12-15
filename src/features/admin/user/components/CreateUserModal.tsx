import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Loader2, UserPlus, X } from 'lucide-react';
import type { CreateAdminUserRequest } from '../types';
import {
  createAdminUserSchema,
  extractApiErrorMessage,
  LEARNER_TYPE_OPTIONS,
  type CreateAdminUserFormValues,
} from '../utils/schema';

// Định nghĩa props đầu vào cho hộp thoại Admin tạo tài khoản mới trực tiếp
interface CreateUserModalProps {
  // Cờ điều khiển đóng/mở hộp thoại
  isOpen: boolean;
  // Trạng thái đang gọi API tạo tài khoản
  isSubmitting: boolean;
  // Hàm đóng hộp thoại
  onClose: () => void;
  // Callback gửi dữ liệu hợp lệ lên hook quản lý danh sách user
  onSubmit: (payload: CreateAdminUserRequest) => Promise<void>;
}

/**
 * Hộp thoại cho phép Quản trị viên cấp nhanh tài khoản Giáo viên (TEACHER) hoặc Học viên (STUDENT)
 * ở trạng thái kích hoạt sẵn mà không cần trải qua bước gửi mã OTP qua email.
 */
export const CreateUserModal: React.FC<CreateUserModalProps> = ({
  isOpen,
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  // State lưu thông báo lỗi trả về từ Backend (ví dụ 409 trùng email hoặc lỗi validate)
  const [serverError, setServerError] = useState<string>('');
  // State bật/tắt hiển thị ký tự mật khẩu
  const [showPassword, setShowPassword] = useState<boolean>(false);
  // State bật/tắt hiển thị ký tự xác nhận mật khẩu
  const [showConfirmPassword, setShowConfirmPassword] = useState<boolean>(false);

  // Khởi tạo React Hook Form kèm Zod resolver khớp chặt quy chuẩn Backend
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, dirtyFields },
  } = useForm<CreateAdminUserFormValues>({
    resolver: zodResolver(createAdminUserSchema),
    defaultValues: {
      fullName: '',
      email: '',
      role: 'TEACHER',
      learnerType: 'WORKING',
      dob: '',
      password: '',
      confirmPassword: '',
    },
  });

  // Theo dõi vai trò đang chọn để tự động gợi ý đối tượng học tập mặc định phù hợp
  const selectedRole = watch('role');

  // Tự động cập nhật đối tượng học tập mặc định khi Admin đổi vai trò (chỉ khi chưa tự chọn tay)
  useEffect(() => {
    if (!dirtyFields.learnerType) {
      // Giáo viên mặc định là Người đi làm, Học viên mặc định là Sinh viên
      setValue('learnerType', selectedRole === 'TEACHER' ? 'WORKING' : 'UNIVERSITY_STUDENT');
    }
  }, [selectedRole, dirtyFields.learnerType, setValue]);

  // Đặt lại toàn bộ form và thông báo lỗi mỗi khi hộp thoại được mở lại
  useEffect(() => {
    if (isOpen) {
      // Xóa lỗi server cũ của lần mở trước
      setServerError('');
      // Ẩn lại mật khẩu về mặc định
      setShowPassword(false);
      setShowConfirmPassword(false);
      // Reset giá trị form về trạng thái sạch ban đầu
      reset({
        fullName: '',
        email: '',
        role: 'TEACHER',
        learnerType: 'WORKING',
        dob: '',
        password: '',
        confirmPassword: '',
      });
    }
  }, [isOpen, reset]);

  // Hỗ trợ nhấn phím Escape để đóng hộp thoại nhanh khi không trong lúc gửi API
  useEffect(() => {
    if (!isOpen) return;
    // Hàm lắng nghe phím Escape trên toàn cửa sổ
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    // Gắn sự kiện keydown
    window.addEventListener('keydown', handleKeyDown);
    // Gỡ bỏ listener khi đóng hộp thoại
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  // Không render DOM khi hộp thoại đang đóng
  if (!isOpen) return null;

  // Xử lý submit form sau khi đã vượt qua toàn bộ kiểm tra Zod
  const handleFormSubmit = async (values: CreateAdminUserFormValues) => {
    // Xóa thông báo lỗi server cũ trước lần gửi mới
    setServerError('');
    try {
      // Chuẩn bị payload gửi lên endpoint POST /api/admin/users
      const payload: CreateAdminUserRequest = {
        fullName: values.fullName.trim(),
        email: values.email.trim(),
        password: values.password,
        role: values.role,
        learnerType: values.learnerType,
        // Chỉ gửi dob nếu người dùng có chọn ngày sinh
        ...(values.dob ? { dob: values.dob } : {}),
      };
      // Gọi callback tạo tài khoản từ hook cha
      await onSubmit(payload);
      // Đóng hộp thoại ngay khi tạo thành công
      onClose();
    } catch (error: unknown) {
      // Trích xuất thông điệp lỗi chi tiết từ Backend (ưu tiên lỗi field hoặc mã 409 trùng email)
      setServerError(
        extractApiErrorMessage(error, 'Không thể tạo tài khoản. Vui lòng kiểm tra lại thông tin.', {
          preferFieldErrors: true,
        })
      );
    }
  };

  // Xử lý khi click vào vùng nền tối bên ngoài để đóng hộp thoại an toàn
  const handleBackdropClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget && !isSubmitting) {
      onClose();
    }
  };

  return (
    <div
      className="user-create-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-user-modal-title"
      onClick={handleBackdropClick}
    >
      <div className="user-create-modal">
        {/* Phần tiêu đề hộp thoại và nút đóng */}
        <div className="user-create-modal__header">
          <div className="user-create-modal__title-wrap">
            <div className="user-create-modal__icon">
              <UserPlus size={18} />
            </div>
            <div>
              <h2 id="create-user-modal-title" className="user-create-modal__title">
                Tạo tài khoản mới
              </h2>
              <p className="user-create-modal__subtitle">
                Tài khoản được kích hoạt sẵn ngay lập tức, không cần xác thực OTP qua email
              </p>
            </div>
          </div>

          <button
            type="button"
            className="user-create-modal__close"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Đóng hộp thoại tạo tài khoản"
          >
            <X size={18} />
          </button>
        </div>

        {/* Nội dung biểu mẫu nhập thông tin tài khoản mới */}
        <form
          className="user-create-form"
          onSubmit={handleSubmit(handleFormSubmit)}
          noValidate
        >
          {/* Khối hiển thị lỗi nghiệp vụ trả về từ Backend (VD: Email đã tồn tại) */}
          {serverError && (
            <div className="user-create-form__banner" role="alert">
              {serverError}
            </div>
          )}

          {/* Hàng 1: Họ và tên + Địa chỉ Email */}
          <div className="user-create-form__grid">
            <div className="user-create-form__group">
              <label className="user-create-form__label" htmlFor="create-user-fullname">
                Họ và tên <span className="user-create-form__req">*</span>
              </label>
              <input
                id="create-user-fullname"
                type="text"
                placeholder="VD: Nguyễn Văn A"
                className={`user-create-form__input${errors.fullName ? ' is-error' : ''}`}
                disabled={isSubmitting}
                autoFocus
                {...register('fullName')}
              />
              {errors.fullName && (
                <span className="user-create-form__error">{errors.fullName.message}</span>
              )}
            </div>

            <div className="user-create-form__group">
              <label className="user-create-form__label" htmlFor="create-user-email">
                Địa chỉ Email <span className="user-create-form__req">*</span>
              </label>
              <input
                id="create-user-email"
                type="email"
                placeholder="VD: giaovien@gmail.com"
                className={`user-create-form__input${errors.email ? ' is-error' : ''}`}
                disabled={isSubmitting}
                {...register('email')}
              />
              {errors.email && (
                <span className="user-create-form__error">{errors.email.message}</span>
              )}
            </div>
          </div>

          {/* Hàng 2: Vai trò + Đối tượng học tập */}
          <div className="user-create-form__grid">
            <div className="user-create-form__group">
              <label className="user-create-form__label" htmlFor="create-user-role">
                Vai trò <span className="user-create-form__req">*</span>
              </label>
              <select
                id="create-user-role"
                className={`user-create-form__input${errors.role ? ' is-error' : ''}`}
                disabled={isSubmitting}
                {...register('role')}
              >
                <option value="TEACHER">Giáo viên (TEACHER)</option>
                <option value="STUDENT">Học viên (STUDENT)</option>
              </select>
              {errors.role && (
                <span className="user-create-form__error">{errors.role.message}</span>
              )}
            </div>

            <div className="user-create-form__group">
              <label className="user-create-form__label" htmlFor="create-user-learner-type">
                Đối tượng học tập
              </label>
              <select
                id="create-user-learner-type"
                className={`user-create-form__input${errors.learnerType ? ' is-error' : ''}`}
                disabled={isSubmitting}
                {...register('learnerType')}
              >
                {LEARNER_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              {errors.learnerType && (
                <span className="user-create-form__error">{errors.learnerType.message}</span>
              )}
            </div>
          </div>

          {/* Hàng 3: Ngày sinh (tùy chọn) */}
          <div className="user-create-form__group">
            <label className="user-create-form__label" htmlFor="create-user-dob">
              Ngày sinh <span className="user-create-form__opt">(tùy chọn)</span>
            </label>
            <input
              id="create-user-dob"
              type="date"
              className={`user-create-form__input${errors.dob ? ' is-error' : ''}`}
              disabled={isSubmitting}
              {...register('dob')}
            />
            {errors.dob && (
              <span className="user-create-form__error">{errors.dob.message}</span>
            )}
          </div>

          {/* Hàng 4: Mật khẩu khởi tạo + Xác nhận mật khẩu */}
          <div className="user-create-form__grid">
            <div className="user-create-form__group">
              <label className="user-create-form__label" htmlFor="create-user-password">
                Mật khẩu <span className="user-create-form__req">*</span>
              </label>
              <div className="user-create-form__pw-wrap">
                <input
                  id="create-user-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Ít nhất 8 ký tự (Hoa, thường, số)"
                  className={`user-create-form__input user-create-form__input--pw${errors.password ? ' is-error' : ''}`}
                  disabled={isSubmitting}
                  {...register('password')}
                />
                <button
                  type="button"
                  className="user-create-form__pw-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  tabIndex={-1}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {errors.password && (
                <span className="user-create-form__error">{errors.password.message}</span>
              )}
            </div>

            <div className="user-create-form__group">
              <label className="user-create-form__label" htmlFor="create-user-confirm-password">
                Xác nhận mật khẩu <span className="user-create-form__req">*</span>
              </label>
              <div className="user-create-form__pw-wrap">
                <input
                  id="create-user-confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Nhập lại mật khẩu"
                  className={`user-create-form__input user-create-form__input--pw${errors.confirmPassword ? ' is-error' : ''}`}
                  disabled={isSubmitting}
                  {...register('confirmPassword')}
                />
                <button
                  type="button"
                  className="user-create-form__pw-toggle"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  tabIndex={-1}
                  aria-label={showConfirmPassword ? 'Ẩn mật khẩu xác nhận' : 'Hiện mật khẩu xác nhận'}
                >
                  {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {errors.confirmPassword && (
                <span className="user-create-form__error">{errors.confirmPassword.message}</span>
              )}
            </div>
          </div>

          {/* Thanh nút hành động cuối hộp thoại */}
          <div className="user-create-modal__footer">
            <button
              type="button"
              className="btn-secondary"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Hủy
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={15} className="user-create-spin" />
                  <span>Đang tạo tài khoản...</span>
                </>
              ) : (
                <>
                  <UserPlus size={15} />
                  <span>Tạo tài khoản</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
