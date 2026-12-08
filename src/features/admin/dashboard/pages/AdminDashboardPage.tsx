import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { adminDashboardService } from '../services/adminDashboardService';
import type { DashboardSummary, TimeRangeFilter } from '../types';
import { StatCardGrid } from '../components/StatCardGrid';
import { ChartSection } from '../components/ChartSection';
import { RecentActivityTable } from '../components/RecentActivityTable';
import { Loader2, AlertCircle, RefreshCw, Download, Database, Calendar } from 'lucide-react';
import '../admin-dashboard.css';

function parseTimeRange(rawValue: string | null): TimeRangeFilter {
  if (rawValue === 'today' || rawValue === '7d' || rawValue === '30d' || rawValue === 'custom') {
    return rawValue;
  }
  return 'all';
}

/**
 * Định dạng Date theo múi giờ cục bộ thành yyyy-MM-dd để dùng cho input[type="date"].
 */
function toLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getDefaultCustomDates(): { start: string; end: string } {
  const today = new Date();
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(today.getDate() - 6);
  return {
    start: toLocalIsoDate(sevenDaysAgo),
    end: toLocalIsoDate(today),
  };
}

function validateCustomDates(start: string, end: string): string | null {
  if (!start || !end) {
    return 'Vui lòng chọn đầy đủ ngày bắt đầu và ngày kết thúc.';
  }
  if (start > end) {
    return 'Ngày bắt đầu không được lớn hơn ngày kết thúc.';
  }
  return null;
}

/**
 * Trích xuất thông điệp lỗi rõ ràng từ phản hồi API khi tải dữ liệu Dashboard thất bại.
 */
function extractApiError(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const axiosErr = err as { response?: { data?: { message?: string } } };
    const message = axiosErr.response?.data?.message;
    if (message && message.trim().length > 0) {
      return message;
    }
  }
  return fallback;
}

/**
 * Container Component (Smart) quản lý toàn bộ luồng dữ liệu và tương tác của Admin Dashboard (A01).
 *
 * Tiêu chuẩn kiến trúc tuân thủ:
 * - Đồng bộ tham số bộ lọc (bao gồm khoảng ngày tùy chọn) lên URL qua useSearchParams.
 * - Xử lý trọn vẹn 4 trạng thái giao diện: Loading, Error, Empty, Success.
 * - Tích hợp xuất file CSV native an toàn phía Client.
 */
export const AdminDashboardPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const timeRangeParam = parseTimeRange(searchParams.get('timeRange'));
  const urlStartDate = searchParams.get('startDate') || '';
  const urlEndDate = searchParams.get('endDate') || '';

  const [timeRange, setTimeRange] = useState<TimeRangeFilter>(timeRangeParam);
  const [draftStartDate, setDraftStartDate] = useState<string>(
    urlStartDate || getDefaultCustomDates().start
  );
  const [draftEndDate, setDraftEndDate] = useState<string>(
    urlEndDate || getDefaultCustomDates().end
  );
  const [dateError, setDateError] = useState<string | null>(null);

  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Đồng bộ local state khi URL search params thay đổi (ví dụ back/forward trình duyệt)
  useEffect(() => {
    setTimeRange(timeRangeParam);
    if (timeRangeParam === 'custom') {
      if (urlStartDate) setDraftStartDate(urlStartDate);
      if (urlEndDate) setDraftEndDate(urlEndDate);
    } else {
      setDateError(null);
    }
  }, [timeRangeParam, urlStartDate, urlEndDate]);

  /**
   * Gọi API nạp dữ liệu thống kê tổng hợp từ Backend.
   */
  const fetchSummary = useCallback(
    async (
      range: TimeRangeFilter,
      startDate?: string,
      endDate?: string
    ) => {
      try {
        setIsRefreshing(true);

        const response = await adminDashboardService.getSummary(range, startDate, endDate);

        if (response.success && response.data) {
          setData(response.data);
          setError(null);
        } else {
          setError(response.message || 'Lấy dữ liệu dashboard thất bại');
        }
      } catch (err: unknown) {
        console.error('[AdminDashboardPage] fetchSummary error:', err);
        setError(
          extractApiError(
            err,
            'Có lỗi xảy ra khi tải dữ liệu dashboard. Vui lòng thử lại sau.'
          )
        );
      } finally {
        setLoading(false);
        setIsRefreshing(false);
      }
    },
    []
  );

  // Tự động nạp dữ liệu mỗi khi bộ lọc hợp lệ trên URL thay đổi
  useEffect(() => {
    if (timeRangeParam === 'custom') {
      const validationMsg = validateCustomDates(urlStartDate, urlEndDate);
      if (validationMsg) {
        setDateError(validationMsg);
        setLoading(false);
        return;
      }
      setDateError(null);
      void fetchSummary('custom', urlStartDate, urlEndDate);
      return;
    }

    setDateError(null);
    void fetchSummary(timeRangeParam);
  }, [timeRangeParam, urlStartDate, urlEndDate, fetchSummary]);

  /**
   * Chuyển đổi bộ lọc thời gian và đồng bộ ngay lên URL.
   */
  const handleRangeChange = (newRange: TimeRangeFilter) => {
    setTimeRange(newRange);
    setDateError(null);

    if (newRange === 'all') {
      setSearchParams({});
      return;
    }

    if (newRange === 'custom') {
      const defaults = getDefaultCustomDates();
      const nextStart = draftStartDate || defaults.start;
      const nextEnd = draftEndDate || defaults.end;
      setDraftStartDate(nextStart);
      setDraftEndDate(nextEnd);

      const validationMsg = validateCustomDates(nextStart, nextEnd);
      if (validationMsg) {
        setDateError(validationMsg);
        return;
      }
      setSearchParams({
        timeRange: 'custom',
        startDate: nextStart,
        endDate: nextEnd,
      });
      return;
    }

    setSearchParams({ timeRange: newRange });
  };

  /**
   * Kiểm tra khoảng ngày tùy chọn (startDate <= endDate) và áp dụng lọc.
   */
  const handleApplyCustomRange = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const validationMsg = validateCustomDates(draftStartDate, draftEndDate);
    if (validationMsg) {
      setDateError(validationMsg);
      return;
    }
    setDateError(null);

    if (
      timeRangeParam === 'custom' &&
      urlStartDate === draftStartDate &&
      urlEndDate === draftEndDate
    ) {
      void fetchSummary('custom', draftStartDate, draftEndDate);
      return;
    }

    setSearchParams({
      timeRange: 'custom',
      startDate: draftStartDate,
      endDate: draftEndDate,
    });
  };

  const handleManualRefresh = () => {
    if (timeRange === 'custom') {
      const validationMsg = validateCustomDates(draftStartDate, draftEndDate);
      if (validationMsg) {
        setDateError(validationMsg);
        return;
      }
      void fetchSummary('custom', draftStartDate, draftEndDate);
      return;
    }
    void fetchSummary(timeRange);
  };

  /**
   * Xuất báo cáo CSV trực tiếp từ dữ liệu Client (Native Blob).
   */
  const handleExportCSV = () => {
    if (!data) return;

    const rows = [
      ['CHI SO', 'GIA TRI'],
      ['Tong hoc vien', data.stats.totalUsers],
      ['Tang truong hoc vien (%)', data.stats.totalUsersGrowthPercent],
      ['Hoc vien Active thang nay', data.stats.activeUsersThisMonth],
      ['Tang truong Active (%)', data.stats.activeUsersGrowthPercent],
      ['Ty le hoan thanh lo trinh (%)', data.stats.learningPathCompletionRate],
      ['Ty le do bai thi vuot ai (%)', data.stats.moduleTestPassRate],
      ['Tong luot thi hoan thanh', data.stats.totalTestsCompleted],
      ['Tong module hoc lieu', data.stats.totalModules],
      [],
      ['TOP MO-DUN KHO', 'PART', 'LUOT THI', 'LUOT TRUOT', 'TY LE TRUOT (%)'],
      ...data.topDifficultModules.map((m) => [
        `"${m.moduleTitle.replace(/"/g, '""')}"`,
        m.partName,
        m.totalAttempts,
        m.failCount,
        m.failPercent,
      ]),
    ];

    const csvContent = '\uFEFF' + rows.map((e) => e.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const rangeTag =
      timeRange === 'custom' && urlStartDate && urlEndDate
        ? `${urlStartDate}_to_${urlEndDate}`
        : timeRange;
    link.setAttribute('download', `leby_dashboard_report_${rangeTag}_${toLocalIsoDate(new Date())}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // 1. Trạng thái Đang tải lần đầu (Loading State)
  if (loading && !data) {
    return (
      <div className="dashboard-loading">
        <Loader2 size={36} className="spin-icon dashboard-loading-icon" />
        <p className="dashboard-loading-text">Đang tải và tính toán số liệu tổng quan...</p>
      </div>
    );
  }

  // 2. Trạng thái Lỗi khi chưa có dữ liệu (Error State)
  if ((error || !data) && !data) {
    return (
      <div className="admin-page-container">
        <div className="dashboard-error-message">
          <AlertCircle size={24} className="dashboard-error-icon" />
          <div className="dashboard-error-content">
            <h4 className="dashboard-error-title">Tải dữ liệu thất bại</h4>
            <p className="dashboard-error-desc">{error || 'Không tìm thấy dữ liệu thống kê'}</p>
          </div>
          <button
            type="button"
            onClick={handleManualRefresh}
            className="btn-dashboard-retry"
          >
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  // 3. Trạng thái Hệ thống rỗng hoàn toàn (Empty State)
  const isSystemEmpty =
    data !== null && data.stats.totalUsers === 0 && data.stats.totalTestsCompleted === 0;

  return (
    <div className="admin-page-container">
      {/* Thanh Header điều khiển và Bộ lọc */}
      <div className="admin-page-header dashboard-page-header">
        <div>
          <h1 className="admin-page-title">Tổng quan hệ thống</h1>
        </div>

        <div className="dashboard-controls">
          {/* Bộ lọc thời gian (Time Filter Tabs) */}
          <div className="time-filter-tabs">
            <button
              type="button"
              onClick={() => handleRangeChange('all')}
              className={`time-tab ${timeRange === 'all' ? 'active' : ''}`}
            >
              Tất cả
            </button>
            <button
              type="button"
              onClick={() => handleRangeChange('today')}
              className={`time-tab ${timeRange === 'today' ? 'active' : ''}`}
            >
              Hôm nay
            </button>
            <button
              type="button"
              onClick={() => handleRangeChange('7d')}
              className={`time-tab ${timeRange === '7d' ? 'active' : ''}`}
            >
              7 ngày qua
            </button>
            <button
              type="button"
              onClick={() => handleRangeChange('30d')}
              className={`time-tab ${timeRange === '30d' ? 'active' : ''}`}
            >
              30 ngày qua
            </button>
            <button
              type="button"
              onClick={() => handleRangeChange('custom')}
              className={`time-tab ${timeRange === 'custom' ? 'active' : ''}`}
            >
              Tùy chọn
            </button>
          </div>

          {/* Nút Làm mới (Refresh) */}
          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={isRefreshing}
            className="btn-dashboard-action"
            title="Làm mới dữ liệu tức thì"
          >
            <RefreshCw size={16} className={isRefreshing ? 'spin-icon' : ''} />
            <span>{isRefreshing ? 'Đang tính...' : 'Làm mới'}</span>
          </button>

          {/* Nút Xuất CSV */}
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={!data}
            className="btn-dashboard-action btn-dashboard-primary"
            title="Xuất file báo cáo thống kê CSV"
          >
            <Download size={16} />
            <span>Xuất CSV</span>
          </button>
        </div>
      </div>

      {/* Bộ chọn khoảng ngày tùy chỉnh khi chọn tab "Tùy chọn" */}
      {timeRange === 'custom' && (
        <form className="custom-date-range-bar" onSubmit={handleApplyCustomRange} noValidate>
          <div className="custom-date-inputs">
            <span className="custom-date-label">
              <Calendar size={15} />
              <span>Khoảng thời gian:</span>
            </span>

            <label className="date-input-group">
              <span>Từ ngày</span>
              <input
                type="date"
                className={`date-input-field ${dateError ? 'is-error' : ''}`}
                value={draftStartDate}
                onChange={(e) => {
                  setDraftStartDate(e.target.value);
                  setDateError(null);
                }}
              />
            </label>

            <label className="date-input-group">
              <span>Đến ngày</span>
              <input
                type="date"
                className={`date-input-field ${dateError ? 'is-error' : ''}`}
                value={draftEndDate}
                onChange={(e) => {
                  setDraftEndDate(e.target.value);
                  setDateError(null);
                }}
              />
            </label>

            <button
              type="submit"
              disabled={isRefreshing}
              className="btn-dashboard-action btn-dashboard-primary"
            >
              Áp dụng
            </button>
          </div>

          {dateError && (
            <p className="date-range-error" role="alert">
              <AlertCircle size={14} />
              <span>{dateError}</span>
            </p>
          )}
        </form>
      )}

      {/* Banner lỗi nếu lần lọc tiếp theo bị từ chối nhưng vẫn giữ dữ liệu hiện có */}
      {error && data && (
        <div className="dashboard-error-message">
          <AlertCircle size={20} className="dashboard-error-icon" />
          <div className="dashboard-error-content">
            <p className="dashboard-error-desc" style={{ margin: 0 }}>{error}</p>
          </div>
          <button type="button" onClick={handleManualRefresh} className="btn-dashboard-retry">
            Thử lại
          </button>
        </div>
      )}

      {isSystemEmpty || !data ? (
        <div className="dashboard-empty-card">
          <Database size={44} className="dashboard-empty-icon" />
          <h3 className="dashboard-empty-title">Hệ thống chưa ghi nhận dữ liệu học viên</h3>
          <p className="dashboard-empty-desc">
            Số liệu thống kê, biểu đồ tăng trưởng và tỷ lệ đỗ sẽ tự động xuất hiện ngay khi học viên tham gia học và nộp bài thi.
          </p>
        </div>
      ) : (
        <>
          {/* Lưới 6 Thẻ KPI thống nhất */}
          <StatCardGrid stats={data.stats} />

          {/* Biểu đồ Cột đôi Tăng trưởng + Phân bố AIM + Top mô-đun khó */}
          <ChartSection
            usersByMonth={data.usersByMonth}
            aimDistribution={data.aimDistribution}
            topDifficultModules={data.topDifficultModules}
          />

          {/* Bảng Nhật ký Hoạt động Gần đây */}
          <RecentActivityTable activities={data.recentActivities} />
        </>
      )}
    </div>
  );
};
