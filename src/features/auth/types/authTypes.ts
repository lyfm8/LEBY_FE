import type { ELearnerType } from '@/features/profile/types/profileTypes';
import type { UserRole } from '@/shared/types/commonTypes';

// ─── Request types (khớp với BE DTO) ─────────────────────────────────────────

/**
 * Request gửi mã xác thực OTP qua email.
 */
export interface SendOtpRequest {
    /** Email người nhận mã OTP */
    email: string;
    /** Mục đích gửi mã: "REGISTER" | "FORGOT_PASSWORD" */
    purpose: string;
}

/**
 * Request hoàn tất đăng ký tài khoản mới kèm mã OTP.
 */
export interface RegisterRequest {
    /** Địa chỉ email đăng ký */
    email: string;
    /** Họ và tên học viên */
    fullName: string;
    /** Ngày sinh (định dạng ISO YYYY-MM-DD khớp LocalDate Backend) */
    dob: string;
    /** Phân loại đối tượng người học */
    learnerType: ELearnerType;
    /** Mật khẩu tài khoản */
    password: string;
    /** Xác nhận mật khẩu */
    confirmPassword: string;
    /** Mã OTP 6 chữ số đã gửi qua email */
    otp: string;
}

/** Dữ liệu đăng ký tạm thời (chưa có OTP) được truyền giữa RegisterPage và OtpVerifyPage. */
export type PendingRegister = Omit<RegisterRequest, 'otp'>;

/**
 * Request đăng nhập tài khoản.
 */
export interface LoginRequest {
    /** Địa chỉ email đã đăng ký */
    email: string;
    /** Mật khẩu tài khoản */
    password: string;
}

/**
 * Request đặt lại mật khẩu mới qua mã OTP (UC04 - Quên mật khẩu).
 */
export interface ResetPasswordRequest {
    /** Địa chỉ email tài khoản cần đặt lại mật khẩu */
    email: string;
    /** Mã OTP 6 chữ số nhận qua email */
    otp: string;
    /** Mật khẩu mới (tối thiểu 8 ký tự, gồm chữ hoa, chữ thường và số) */
    newPassword: string;
    /** Nhập lại mật khẩu mới để đối chiếu */
    confirmPassword: string;
}

// ─── Response types (khớp với AuthResponse.java) ─────────────────────────────

export type { UserRole };

/**
 * Thông tin học viên / người dùng đã xác thực thành công.
 */
export interface AuthUser {
    /** ID định danh người dùng */
    id: number;
    /** Địa chỉ email */
    email: string;
    /** Họ và tên hiển thị */
    fullName: string;
    /** Ngày sinh (YYYY-MM-DD hoặc null nếu chưa cập nhật) */
    dob: string | null;
    /** URL ảnh đại diện */
    avatar: string | null;
    /** Vai trò / quyền hạn trong hệ thống */
    role: UserRole;
    /** Phân loại đối tượng người học */
    learnerType?: ELearnerType | null;
    /** Học viên đã chọn mục tiêu AIM ít nhất một lần hay chưa (UC05) */
    hasSelectedTarget?: boolean;
    /** ID mốc mục tiêu AIM hiện tại của người dùng */
    targetProfileId?: number | null;
    /** Điểm mục tiêu AIM hiện tại của người dùng */
    targetTotalScore?: number | null;
}
