import { apiClient } from '@/core/api/apiClient';
import type { ApiResponse } from '@/core/api/apiResponse';
import type { DashboardSummary, TimeRangeFilter } from '../types';

/**
 * Service quản lý gọi API liên quan đến thống kê Dashboard (A01).
 * Tuân thủ chuẩn URL tiền tố /api/admin/... (CẤM tiền tố /v1/).
 */
export const adminDashboardService = {
  /**
   * Lấy tổng quan dữ liệu hệ thống hiển thị trên Admin Dashboard theo bộ lọc thời gian.
   *
   * @param {TimeRangeFilter} timeRange - Mốc thời gian lọc ('all' | 'today' | '7d' | '30d' | 'custom')
   * @param {string} [startDate] - Ngày bắt đầu (yyyy-MM-dd) khi chọn 'custom'
   * @param {string} [endDate] - Ngày kết thúc (yyyy-MM-dd) khi chọn 'custom'
   * @returns {Promise<ApiResponse<DashboardSummary>>} Object chứa các khối dữ liệu thống kê tổng hợp.
   */
  getSummary(
    timeRange: TimeRangeFilter = 'all',
    startDate?: string,
    endDate?: string
  ): Promise<ApiResponse<DashboardSummary>> {
    const params: Record<string, string> = { timeRange };
    if (timeRange === 'custom' && startDate && endDate) {
      params.startDate = startDate;
      params.endDate = endDate;
    }
    return apiClient.get<ApiResponse<DashboardSummary>>('/api/admin/dashboard/summary', {
      params,
    });
  },
};
