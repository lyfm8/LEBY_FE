import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { extractApiErrorMessage, parseApiError } from '@/core/api/apiErrorUtils';
import { formatClockTime } from '@/shared/utils/formatters';
import { AuthCard } from '../components/AuthCard';
import { OtpVerifyForm } from '../components/OtpVerifyForm';
import { authService } from '../services/authService';
import { useAuth } from '../hooks/useAuth';
import { useOtpCountdown } from '../hooks/useOtpCountdown';
import type { OtpFormValues } from '../schemas/authSchema';
import type { PendingRegister, RegisterRequest } from '../types/authTypes';
import '../auth.css';

/**
 * Hàm tiện ích ẩn một phần ký tự email nhằm bảo vệ quyền riêng tư người dùng
 * Ví dụ: user123@gmail.com -> use***@gmail.com
 */
function maskEmail(email: string): string {
    const [local, domain] = email.split('@');
    if (!domain) return email;
    const visible = local.slice(0, 3);
    return `${visible}***@${domain}`;
}

/**
 * Smart / Container Component: Trang Xác thực mã OTP và hoàn tất đăng ký tài khoản (UC01).
 * Tự động kích hoạt gửi mã OTP ngay khi điều hướng từ trang Đăng ký, giúp người dùng không phải
 * chờ gửi mail xong mới chuyển trang, và vẫn có nút Gửi lại OTP nếu cần.
 */
export const OtpVerifyPage: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { setUser } = useAuth();

    const routerState = location.state as {
        pendingRegister?: PendingRegister;
        otpAlreadySent?: boolean;
        shouldAutoSendOtp?: boolean;
    } | null;
    const pending = routerState?.pendingRegister;
    const otpAlreadySent = Boolean(routerState?.otpAlreadySent);
    const shouldAutoSendOtp = Boolean(routerState?.shouldAutoSendOtp);

    // Nếu truy cập trực tiếp URL mà không qua form đăng ký → quay về /register
    useEffect(() => {
        if (!pending) {
            navigate('/register', { replace: true });
        }
    }, [pending, navigate]);

    const [globalError, setGlobalError] = useState('');
    const [successMessage, setSuccessMessage] = useState(
        otpAlreadySent
            ? 'Mã OTP 6 chữ số đã được gửi đến email của bạn (hiệu lực 10 phút).'
            : shouldAutoSendOtp
              ? 'Đang gửi mã OTP 6 chữ số đến email của bạn. Vui lòng kiểm tra hộp thư...'
              : ''
    );
    const [isSendingOtp, setIsSendingOtp] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Trạng thái đếm ngược OTP: cooldown 60s gửi lại + hiệu lực 10 phút (600s theo BR01)
    const [otpSent, setOtpSent] = useState(otpAlreadySent || shouldAutoSendOtp);
    const {
        cooldown,
        expirySeconds,
        startTimers: startCooldown,
        resetCooldown,
    } = useOtpCountdown({ initialActive: otpAlreadySent || shouldAutoSendOtp });
    // Chặn gọi trùng API sendOtp 2 lần khi React StrictMode mount lại component trong môi trường dev
    const initialSendTriggeredRef = useRef(false);

    /**
     * Gọi API gửi / gửi lại mã OTP.
     * Nếu lỗi nghiệp vụ (4xx như 409 email đã tồn tại) ở lần gửi đầu → quay lại /register kèm lỗi.
     */
    const dispatchSendOtp = useCallback(
        async (isInitialAutoSend: boolean) => {
            if (!pending) return;

            setIsSendingOtp(true);
            setGlobalError('');
            if (isInitialAutoSend) {
                setOtpSent(true);
                startCooldown();
                // Gỡ cờ shouldAutoSendOtp khỏi history state để F5 không tự gửi lại mã mới đè mã cũ
                navigate(location.pathname, {
                    replace: true,
                    state: { pendingRegister: pending, otpAlreadySent: true },
                });
            } else {
                setSuccessMessage('');
            }

            try {
                const res = await authService.sendOtp({ email: pending.email, purpose: 'REGISTER' });
                if (res.success) {
                    setOtpSent(true);
                    setSuccessMessage('Mã OTP 6 chữ số đã được gửi đến email của bạn (hiệu lực 10 phút).');
                    if (!isInitialAutoSend) {
                        startCooldown();
                    }
                } else {
                    const msg = res.message ?? 'Gửi OTP thất bại. Vui lòng thử lại.';
                    setSuccessMessage('');
                    if (isInitialAutoSend) {
                        navigate('/register', {
                            replace: true,
                            state: { savedForm: pending, serverError: msg },
                        });
                    } else {
                        setGlobalError(msg);
                    }
                }
            } catch (error: unknown) {
                setSuccessMessage('');
                const parsed = parseApiError(error, 'Không thể gửi OTP. Vui lòng kiểm tra kết nối.');
                const resolvedMessage = parsed.isNetworkError
                    ? 'Không thể gửi OTP. Vui lòng kiểm tra kết nối.'
                    : parsed.message;

                // Nếu BE trả về lỗi nghiệp vụ cụ thể (vd 409 email đã tồn tại) ở lần tự gửi đầu → đưa về /register để sửa email
                if (parsed.status !== undefined && parsed.status >= 400 && parsed.status < 500) {
                    if (isInitialAutoSend) {
                        navigate('/register', {
                            replace: true,
                            state: { savedForm: pending, serverError: resolvedMessage },
                        });
                    } else {
                        setGlobalError(resolvedMessage);
                    }
                    return;
                }

                setGlobalError(resolvedMessage);
                resetCooldown();
            } finally {
                setIsSendingOtp(false);
            }
        },
        [pending, location.pathname, navigate, startCooldown, resetCooldown]
    );

    useEffect(() => {
        if (pending && shouldAutoSendOtp && !initialSendTriggeredRef.current) {
            initialSendTriggeredRef.current = true;
            void dispatchSendOtp(true);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleSendOtp = async () => {
        await dispatchSendOtp(false);
    };

    const handleVerifyOtp = async (data: OtpFormValues) => {
        if (!pending) return;

        if (!otpSent) {
            setGlobalError('Vui lòng bấm gửi mã OTP trước khi xác nhận.');
            return;
        }

        // Cờ giữ nguyên trạng thái đang xác thực khi đã thành công để tránh nháy lại liên kết footer trước lúc chuyển trang
        let isRedirecting = false;
        // Bật trạng thái đang xác thực OTP (đồng thời ẩn dòng quay lại đăng ký)
        setIsSubmitting(true);
        // Xóa thông báo lỗi cũ trước lần gửi mới
        setGlobalError('');
        // Xóa thông báo thành công cũ trước khi xác thực
        setSuccessMessage('');

        try {
            // Ghép dữ liệu đăng ký tạm với mã OTP người dùng vừa nhập
            const payload: RegisterRequest = { ...pending, otp: data.otp };
            // Gửi yêu cầu hoàn tất đăng ký và xác thực OTP lên Backend
            const res = await authService.register(payload);

            // Kiểm tra kết quả xác thực thành công và có dữ liệu người dùng trả về
            if (res.success && res.data) {
                // Đánh dấu đang chuyển trang để không tắt cờ isSubmitting ở khối finally
                isRedirecting = true;
                // Cập nhật thông tin người dùng vào AuthContext toàn cục
                setUser(res.data);
                // UC01 Bước 8 → UC05: Sau khi đăng ký tài khoản học viên mới thành công, dẫn thẳng sang chọn mục tiêu AIM
                navigate('/target-selection', { replace: true });
            } else {
                // Hiển thị thông báo lỗi nghiệp vụ từ máy chủ khi xác thực không thành công
                setGlobalError(res.message ?? 'Xác thực thất bại. Vui lòng thử lại.');
            }
        } catch (error: unknown) {
            // Trích xuất và hiển thị thông điệp lỗi nếu yêu cầu thất bại
            setGlobalError(extractApiErrorMessage(error, 'Đã xảy ra lỗi. Vui lòng thử lại.'));
        } finally {
            // Chỉ mở lại trạng thái nút và footer khi xác thực thất bại để người dùng sửa hoặc quay lại
            if (!isRedirecting) {
                setIsSubmitting(false);
            }
        }
    };

    if (!pending) return null;

    const formattedExpiry = formatClockTime(expirySeconds);

    return (
        <AuthCard
            id="verify-otp-page"
            title="Xác thực email"
            subtitle={
                <>
                    Nhập mã OTP được gửi đến{' '}
                    <strong className="auth-card__email">{maskEmail(pending.email)}</strong>
                    {otpSent && (
                        <>
                            <br />
                            <span className={`auth-card__expiry${expirySeconds <= 0 ? ' auth-card__expiry--expired' : ''}`}>
                                {expirySeconds > 0
                                    ? `Mã có hiệu lực trong ${formattedExpiry}`
                                    : 'Mã OTP đã hết hạn 10 phút, vui lòng bấm Gửi lại OTP'}
                            </span>
                        </>
                    )}
                </>
            }
        >
            <OtpVerifyForm
                onSubmit={handleVerifyOtp}
                onSendOtp={handleSendOtp}
                isSubmitting={isSubmitting}
                isSendingOtp={isSendingOtp}
                otpSent={otpSent}
                cooldown={cooldown}
                globalError={globalError}
                successMessage={successMessage}
                pendingRegister={pending}
            />
        </AuthCard>
    );
};

export default OtpVerifyPage;
