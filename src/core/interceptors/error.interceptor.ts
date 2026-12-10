import axios from 'axios';
import { axiosInstance } from '../api/axios';

const RBAC_FORBIDDEN_CODES = new Set(['FORBIDDEN']);

axiosInstance.interceptors.response.use(
    (response) => response,

    (error) => {
        if (axios.isAxiosError(error)) {
            const status = error.response?.status;
            const requestUrl = error.config?.url || '';
            const errorCode = (error.response?.data as { code?: string } | undefined)?.code;

            if (status === 401 && !requestUrl.includes('/auth/login') && !requestUrl.includes('/auth/me')) {
                // Session hết hạn → chuyển về login
                window.location.href = '/login?reason=expired';
            }

            // Chỉ chuyển sang trang 403 khi thực sự bị chặn phân quyền RBAC, không nuốt các lỗi khóa nghiệp vụ
            if (
                status === 403 &&
                !requestUrl.includes('/auth/login') &&
                (!errorCode || RBAC_FORBIDDEN_CODES.has(errorCode))
            ) {
                window.location.href = '/unauthorized';
            }
        }

        return Promise.reject(error);
    }
);
