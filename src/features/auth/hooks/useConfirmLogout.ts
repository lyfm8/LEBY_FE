import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useConfirm } from '@/core/ui';
import { useAuth } from './useAuth';

export interface UseConfirmLogoutOptions {
    /** Callback chạy ngay trước khi mở hộp thoại xác nhận (vd: đóng dropdown menu tài khoản). */
    onBeforeConfirm?: () => void;
}

export interface UseConfirmLogoutReturn {
    isLoggingOut: boolean;
    handleLogout: () => Promise<void>;
}

/**
 * Custom hook xử lý Đăng xuất có xác nhận chuẩn UC03 cho cả Header học viên và Sidebar Admin/Giảng viên:
 * Mở hộp thoại xác nhận -> gọi API /api/auth/logout thu hồi tokenVersion & xóa Cookie -> điều hướng replace về /login.
 */
export function useConfirmLogout(options: UseConfirmLogoutOptions = {}): UseConfirmLogoutReturn {
    const { onBeforeConfirm } = options;
    const navigate = useNavigate();
    const confirm = useConfirm();
    const { logout } = useAuth();
    const [isLoggingOut, setIsLoggingOut] = useState(false);

    const handleLogout = useCallback(async () => {
        if (isLoggingOut) return;
        onBeforeConfirm?.();

        const isConfirmed = await confirm({
            title: 'Xác nhận đăng xuất',
            message: 'Bạn có chắc chắn muốn đăng xuất khỏi tài khoản hiện tại không?',
            confirmText: 'Đăng xuất',
            cancelText: 'Hủy',
        });
        if (!isConfirmed) return;

        setIsLoggingOut(true);
        try {
            await logout();
        } finally {
            setIsLoggingOut(false);
            navigate('/login', { replace: true });
        }
    }, [isLoggingOut, onBeforeConfirm, confirm, logout, navigate]);

    return {
        isLoggingOut,
        handleLogout,
    };
}
