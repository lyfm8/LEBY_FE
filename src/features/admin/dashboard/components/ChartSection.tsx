import React, { useMemo, useState } from 'react';
import type { UsersByMonth, AimDistribution, TopDifficultModule } from '../types';
import { ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface ChartSectionProps {
  usersByMonth: UsersByMonth[];
  aimDistribution: AimDistribution[];
  topDifficultModules: TopDifficultModule[];
}

// Bảng màu phân biệt trực quan cho 5 mốc điểm mục tiêu TOEIC (AIM 450 -> 850)
const AIM_PALETTE = ['#0ea5e9', '#3b82f6', '#8b5cf6', '#ec4899', '#f97316'];

// Kích thước hình học cho biểu đồ Donut thuần SVG
const DONUT_SIZE = 168;
const DONUT_CENTER = DONUT_SIZE / 2;
const DONUT_RADIUS = 60;
const DONUT_STROKE = 24;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

/**
 * Rút gọn nhãn Part TOEIC hiển thị trên badge để không chiếm quá nhiều không gian.
 * Ví dụ: "Part 2: Question - Response" -> "Part 2"
 */
const formatPartBadge = (partName?: string): string => {
  if (!partName) return 'Part N/A';
  const match = partName.match(/^Part\s*\d+/i);
  return match ? match[0] : partName;
};

export const ChartSection: React.FC<ChartSectionProps> = ({
  usersByMonth,
  aimDistribution,
  topDifficultModules,
}) => {
  const navigate = useNavigate();
  const [hoveredAimIndex, setHoveredAimIndex] = useState<number | null>(null);

  // Tìm giá trị max để scale chiều cao cột biểu đồ kép
  const maxVal = Math.max(
    ...usersByMonth.flatMap((u) => [u.newUsersCount, u.testSubmissionsCount]),
    1
  );

  // Tính tổng học viên đã chọn AIM và tọa độ cung tròn cho từng lát cắt biểu đồ Donut SVG
  const { totalAimUsers, donutSegments } = useMemo(() => {
    const total = aimDistribution.reduce((sum, item) => sum + item.count, 0);
    let accumulatedRatio = 0;

    const segments = aimDistribution.map((aim, index) => {
      const ratio = total > 0 ? aim.count / total : 0;
      const segmentLength = ratio * DONUT_CIRCUMFERENCE;
      const offset = -accumulatedRatio * DONUT_CIRCUMFERENCE;
      accumulatedRatio += ratio;

      return {
        aim,
        index,
        color: AIM_PALETTE[index % AIM_PALETTE.length],
        segmentLength,
        offset,
      };
    });

    return { totalAimUsers: total, donutSegments: segments };
  }, [aimDistribution]);

  const activeAim =
    hoveredAimIndex !== null && aimDistribution[hoveredAimIndex]
      ? aimDistribution[hoveredAimIndex]
      : null;

  return (
    <div className="chart-section">
      {/* 1. Biểu đồ Tăng trưởng kép (Dual-bar Chart: Học viên mới & Lượt nộp bài) */}
      <div className="chart-card">
        <div className="chart-card-header">
          <div>
            <h3 className="chart-title">Tăng trưởng Học viên & Lượt nộp bài</h3>
            <p className="chart-subtitle">So sánh 6 tháng gần nhất</p>
          </div>
          <div className="chart-legend">
            <span className="legend-item">
              <span className="legend-dot bg-blue-500" /> Học viên mới
            </span>
            <span className="legend-item">
              <span className="legend-dot bg-orange-500" /> Lượt nộp bài thi
            </span>
          </div>
        </div>

        <div className="dual-bar-container">
          {usersByMonth.map((item, idx) => {
            const hUsers = Math.round((item.newUsersCount / maxVal) * 100);
            const hTests = Math.round((item.testSubmissionsCount / maxVal) * 100);

            return (
              <div key={idx} className="bar-group">
                <div className="bars-wrapper">
                  {/* Cột học viên mới */}
                  <div
                    className="bar-col bar-blue"
                    style={{ height: `${Math.max(6, hUsers)}%` }}
                    title={`Học viên mới: ${item.newUsersCount}`}
                  >
                    <span className="bar-tooltip">{item.newUsersCount}</span>
                  </div>
                  {/* Cột lượt nộp bài test */}
                  <div
                    className="bar-col bar-orange"
                    style={{ height: `${Math.max(6, hTests)}%` }}
                    title={`Lượt nộp bài thi: ${item.testSubmissionsCount}`}
                  >
                    <span className="bar-tooltip">{item.testSubmissionsCount}</span>
                  </div>
                </div>
                <span className="bar-label">{item.month}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Cột phải: Phân bố mục tiêu AIM (Biểu đồ tròn Donut) & Top mô-đun khó */}
      <div className="chart-right-col">
        {/* Phân bố AIM bằng biểu đồ tròn SVG + chú thích đầy đủ 5 mốc AIM */}
        <div className="chart-card">
          <h3 className="chart-title">Phân bố mục tiêu (AIM)</h3>
          <p className="chart-subtitle">Tỷ lệ học viên theo 5 mốc điểm kỳ vọng</p>

          {aimDistribution.length === 0 ? (
            <p className="aim-empty-text">Chưa có dữ liệu phân bố AIM</p>
          ) : (
            <div className="aim-donut-layout">
              {/* Biểu đồ tròn Donut thuần SVG */}
              <div className="aim-donut-wrapper">
                <svg
                  width={DONUT_SIZE}
                  height={DONUT_SIZE}
                  viewBox={`0 0 ${DONUT_SIZE} ${DONUT_SIZE}`}
                  className="aim-donut-svg"
                  role="img"
                  aria-label="Biểu đồ tròn phân bố học viên theo 5 mốc mục tiêu AIM"
                >
                  {/* Vòng nền mờ khi chưa có dữ liệu */}
                  <circle
                    cx={DONUT_CENTER}
                    cy={DONUT_CENTER}
                    r={DONUT_RADIUS}
                    fill="none"
                    stroke="#f1f5f9"
                    strokeWidth={DONUT_STROKE}
                  />

                  {/* Từng lát cắt theo tỷ lệ học viên của mỗi mốc AIM */}
                  {totalAimUsers > 0 &&
                    donutSegments.map(({ aim, index, color, segmentLength, offset }) => {
                      if (aim.count <= 0) return null;
                      const isDimmed = hoveredAimIndex !== null && hoveredAimIndex !== index;
                      const isHighlighted = hoveredAimIndex === index;

                      return (
                        <circle
                          key={aim.aimName}
                          cx={DONUT_CENTER}
                          cy={DONUT_CENTER}
                          r={DONUT_RADIUS}
                          fill="none"
                          stroke={color}
                          strokeWidth={isHighlighted ? DONUT_STROKE + 3 : DONUT_STROKE}
                          strokeDasharray={`${segmentLength} ${DONUT_CIRCUMFERENCE}`}
                          strokeDashoffset={offset}
                          transform={`rotate(-90 ${DONUT_CENTER} ${DONUT_CENTER})`}
                          className={`aim-donut-slice ${isDimmed ? 'is-dimmed' : ''}`}
                          onMouseEnter={() => setHoveredAimIndex(index)}
                          onMouseLeave={() => setHoveredAimIndex(null)}
                        >
                          <title>
                            {aim.aimName}: {aim.count.toLocaleString()} học viên ({aim.percent}%)
                          </title>
                        </circle>
                      );
                    })}
                </svg>

                {/* Nhãn tổng quan / chi tiết ngay tâm biểu đồ tròn */}
                <div className="aim-donut-center">
                  <span className="aim-donut-center-value">
                    {activeAim ? `${activeAim.percent}%` : totalAimUsers.toLocaleString()}
                  </span>
                  <span className="aim-donut-center-label">
                    {activeAim ? activeAim.aimName : 'Đã chọn AIM'}
                  </span>
                </div>
              </div>

              {/* Bảng chú thích đầy đủ cả 5 mốc AIM (kể cả mốc 0 học viên) */}
              <ul className="aim-legend-list">
                {donutSegments.map(({ aim, index, color }) => {
                  const isActive = hoveredAimIndex === index;
                  return (
                    <li
                      key={aim.aimName}
                      className={`aim-legend-row ${isActive ? 'is-active' : ''}`}
                      onMouseEnter={() => setHoveredAimIndex(index)}
                      onMouseLeave={() => setHoveredAimIndex(null)}
                    >
                      <span className="aim-legend-left">
                        <span
                          className="aim-legend-swatch"
                          style={{ backgroundColor: color }}
                        />
                        <span className="aim-legend-name">{aim.aimName}</span>
                      </span>
                      <span className="aim-legend-metrics">
                        <strong>{aim.percent}%</strong>
                        <span className="aim-legend-count">({aim.count.toLocaleString()})</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        {/* Top 5 Mô-đun có tỷ lệ thi trượt cao nhất */}
        <div className="chart-card">
          <div className="difficult-card-header">
            <div>
              <h3 className="chart-title difficult-header-title">
                Top mô-đun khó (Trượt cao)
              </h3>
              <p className="chart-subtitle">Cần rà soát bài giảng hoặc cấu hình đề thi</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/admin/modules')}
              className="difficult-action-btn"
              title="Đi tới danh sách quản lý mô-đun"
            >
              Quản lý <ChevronRight size={14} />
            </button>
          </div>

          <div className="difficult-module-list">
            {topDifficultModules.length === 0 ? (
              <p className="difficult-empty-text">Chưa ghi nhận mô-đun có tỷ lệ trượt cao</p>
            ) : (
              topDifficultModules.map((mod) => (
                <div key={mod.moduleId} className="difficult-module-item">
                  <div className="difficult-module-info">
                    <div className="difficult-title-row">
                      <span className="difficult-part-badge" title={mod.partName}>
                        {formatPartBadge(mod.partName)}
                      </span>
                      <span className="difficult-title" title={mod.moduleTitle}>
                        {mod.moduleTitle}
                      </span>
                    </div>
                    <span className="difficult-meta">
                      {mod.failCount}/{mod.totalAttempts} lượt trượt
                    </span>
                  </div>
                  <div className="difficult-rate-badge">
                    {mod.failPercent}%
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
