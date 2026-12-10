import { useCallback, useEffect, useState } from 'react';

export const DEFAULT_OTP_COOLDOWN_SECONDS = 60;
export const DEFAULT_OTP_EXPIRY_SECONDS = 600; // BR01: Mã OTP có hiệu lực chính xác 10 phút

export interface UseOtpCountdownOptions {
    /** Tự động kích hoạt đếm ngược ngay khi mount (vd: trang OTP vừa tự gửi mã từ màn hình Đăng ký). */
    initialActive?: boolean;
    cooldownSeconds?: number;
    expirySeconds?: number;
}

export interface UseOtpCountdownReturn {
    cooldown: number;
    expirySeconds: number;
    startTimers: () => void;
    resetCooldown: () => void;
    resetAll: () => void;
}

/**
 * Custom hook quản lý song song 2 bộ đếm OTP chuẩn BR01:
 * - Cooldown gửi lại mã (mặc định 60 giây)
 * - Thời hạn hiệu lực mã OTP (mặc định 10 phút = 600 giây)
 */
export function useOtpCountdown(options: UseOtpCountdownOptions = {}): UseOtpCountdownReturn {
    const {
        initialActive = false,
        cooldownSeconds = DEFAULT_OTP_COOLDOWN_SECONDS,
        expirySeconds: defaultExpirySeconds = DEFAULT_OTP_EXPIRY_SECONDS,
    } = options;

    const [cooldown, setCooldown] = useState<number>(initialActive ? cooldownSeconds : 0);
    const [expirySeconds, setExpirySeconds] = useState<number>(
        initialActive ? defaultExpirySeconds : 0
    );

    const hasCooldown = cooldown > 0;
    const hasExpiry = expirySeconds > 0;

    useEffect(() => {
        if (!hasCooldown) return;
        const timerId = setInterval(() => {
            setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
        }, 1000);
        return () => clearInterval(timerId);
    }, [hasCooldown]);

    useEffect(() => {
        if (!hasExpiry) return;
        const timerId = setInterval(() => {
            setExpirySeconds((prev) => (prev <= 1 ? 0 : prev - 1));
        }, 1000);
        return () => clearInterval(timerId);
    }, [hasExpiry]);

    const startTimers = useCallback(() => {
        setCooldown(cooldownSeconds);
        setExpirySeconds(defaultExpirySeconds);
    }, [cooldownSeconds, defaultExpirySeconds]);

    const resetCooldown = useCallback(() => {
        setCooldown(0);
    }, []);

    const resetAll = useCallback(() => {
        setCooldown(0);
        setExpirySeconds(0);
    }, []);

    return {
        cooldown,
        expirySeconds,
        startTimers,
        resetCooldown,
        resetAll,
    };
}
