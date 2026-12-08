import { Link, useParams } from 'react-router-dom';
import {
    AlertTriangle,
    ArrowLeft,
    ChevronLeft,
    Compass,
    RefreshCw,
} from 'lucide-react';
import { BeforeAfterRadar } from '../components/BeforeAfterRadar';
import { MockExamPartCard } from '../components/MockExamPartCard';
import { useMockExamReport } from '../hooks/useMockExamReport';
import { formatMockExamDuration } from '../utils/mockExamDraftUtils';
import '../mock-exam.css';

// Trang Báo cáo kết quả thi thử ETS: tự thích ứng hiển thị Tóm tắt điểm (PRACTICE) hoặc Đối sánh Đầu ra Trước/Sau (OUTPUT - UC18)
export default function MockExamReportPage() {
    // Lấy attemptId từ URL để tải đúng báo cáo lượt thi
    const { attemptId } = useParams<{ attemptId?: string }>();
    // Lấy toàn bộ dữ liệu báo cáo và trạng thái lọc Part từ custom hook
    const {
        report,
        isLoading,
        errorMessage,
        selectedPartNo,
        setSelectedPartNo,
        handleTogglePartFilter,
        retryLoad,
    } = useMockExamReport(attemptId);

    // Màn hình chờ tải dữ liệu báo cáo kết quả
    if (isLoading) {
        return (
            <main className="mock-page-main">
                <div className="diag-state-page" style={{ minHeight: '60vh' }}>
                    <div className="diag-spinner" />
                    <p>Đang tổng hợp kết quả quy đổi ETS và báo cáo năng lực...</p>
                </div>
            </main>
        );
    }

    // Màn hình lỗi khi không tải được báo cáo lượt thi
    if (errorMessage || !report) {
        return (
            <main className="mock-page-main">
                <div className="mock-section-card" style={{ textAlign: 'center', padding: '48px 24px' }}>
                    <AlertTriangle size={34} color="#dc2626" style={{ marginBottom: 12 }} />
                    <h2 style={{ margin: '0 0 8px', color: '#0f172a' }}>
                        Không thể tải báo cáo kết quả
                    </h2>
                    <p style={{ margin: '0 0 20px', color: '#64748b' }}>
                        {errorMessage ?? 'Không tìm thấy dữ liệu chấm điểm cho lượt thi thử này.'}
                    </p>
                    <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
                        <Link to="/mock-exam" className="mock-btn-secondary">
                            <ArrowLeft size={16} />
                            <span>Về sảnh đề thi ETS</span>
                        </Link>
                        <button
                            type="button"
                            className="mock-btn-primary"
                            onClick={() => void retryLoad()}
                        >
                            <RefreshCw size={16} />
                            <span>Thử lại</span>
                        </button>
                    </div>
                </div>
            </main>
        );
    }

    // Phân biệt chế độ đề đầu ra OUTPUT (đầy đủ Radar Trước/Sau & khuyến nghị) vs đề luyện tập PRACTICE
    const isOutputExam = report.examTag === 'OUTPUT';
    const canViewReview =
        report.canViewReview ?? (!isOutputExam || Boolean(report.isAimAchieved));

    // Lọc danh sách Part hiển thị nếu học viên bấm vào một trục trên biểu đồ Radar
    const visibleParts = selectedPartNo
        ? report.partResults.filter((part) => part.partNo === selectedPartNo)
        : report.partResults;

    return (
        <main className="mock-page-main">
                {/* 1. Thanh điều hướng quay lại và xem lại đáp án */}
                <div className="mock-report-topbar">
                    <Link to="/mock-exam" className="mock-btn-secondary">
                        <ChevronLeft size={16} />

                        Quay lại
                    </Link>
                    {canViewReview && (
                        <Link
                            to={`/mock-exam/review/${report.attemptId}`}
                            className="mock-btn-secondary"
                        >
                            Xem lại đáp án
                        </Link>
                    )}
                </div>

                {/* 2. Bảng điểm quy đổi chuẩn ETS: Tổng 990, Listening 495, Reading 495 */}
                <section className="mock-score-grid" aria-label="Điểm số TOEIC quy đổi">
                    <div className="mock-score-box is-total">
                        <span className="mock-score-box__label">Tổng điểm TOEIC ước lượng</span>
                        <strong className="mock-score-box__val">{report.totalToeicScore} / 990</strong>
                        <span className="mock-score-box__sub">
                            Tổng số câu đúng: {report.totalCorrect}/{report.totalQuestions} · Thời gian:{' '}
                            {formatMockExamDuration(report.durationSeconds)}
                        </span>
                        {report.targetScore !== null && (
                            <span
                                className="mock-score-box__sub"
                                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 4 }}
                            >
                                <span>
                                    Mục tiêu AIM {report.targetScore}:{' '}
                                    {report.scoreDifference !== null && report.scoreDifference >= 0
                                        ? `Đạt & vượt +${report.scoreDifference} điểm`
                                        : `Còn thiếu ${Math.abs(report.scoreDifference ?? 0)} điểm`}
                                </span>
                            </span>
                        )}
                    </div>

                    <div className="mock-score-box">
                        <span className="mock-score-box__label">Điểm Listening</span>
                        <strong className="mock-score-box__val" style={{ color: '#2563eb' }}>
                            {report.listeningScore} / 495
                        </strong>
                        <span className="mock-score-box__sub">
                            Đúng {report.listeningCorrect}/{report.listeningTotal} câu
                        </span>
                    </div>

                    <div className="mock-score-box">
                        <span className="mock-score-box__label">Điểm Reading</span>
                        <strong className="mock-score-box__val" style={{ color: '#ea580c' }}>
                            {report.readingScore} / 495
                        </strong>
                        <span className="mock-score-box__sub">
                            Đúng {report.readingCorrect}/{report.readingTotal} câu
                        </span>
                    </div>
                </section>

                {/* 3. CHỈ HIỂN THỊ KHI LÀ ĐỀ ĐẦU RA (OUTPUT): Radar Trước vs Sau + Khuyến nghị + Điểm yếu còn sót */}
                {isOutputExam && report.beforeRadar && report.afterRadar && (
                    <section className="mock-report-split">
                        <BeforeAfterRadar
                            beforeData={report.beforeRadar}
                            afterData={report.afterRadar}
                            partResults={report.partResults}
                            selectedPartNo={selectedPartNo}
                            onSelectPart={handleTogglePartFilter}
                        />

                        <div className="mock-advice-stack">
                            <div className="mock-section-card">
                                <div className="mock-section-header">
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <h2 className="mock-section-title">Khuyến nghị bước tiếp theo</h2>
                                    </div>
                                </div>
                                <ul className="mock-reco-list">
                                    {report.recommendations.map((rec, idx) => (
                                        <li key={idx} className="mock-reco-item">
                                            {rec}
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            {report.remainingWeakAbilities.length > 0 && (
                                <div className="mock-section-card">
                                    <div className="mock-section-header">
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                            <h2 className="mock-section-title">Kỹ năng còn yếu cần ôn thêm</h2>
                                        </div>
                                    </div>
                                    <div className="mock-weak-list">
                                        {report.remainingWeakAbilities.map((ab) => (
                                            <div key={ab.abilityId} className="mock-weak-row">
                                                <div>
                                                    <div className="mock-weak-row__name">{ab.abilityName}</div>
                                                    <div className="mock-weak-row__meta">
                                                        Part {ab.partNo} · Đúng {ab.correctCount}/{ab.totalCount} câu
                                                    </div>
                                                </div>
                                                <strong style={{ color: '#b91c1c' }}>
                                                    {ab.accuracyPercent}%
                                                </strong>
                                            </div>
                                        ))}
                                    </div>
                                    <div style={{ marginTop: 14 }}>
                                        <Link to="/learning-path" className="mock-btn-secondary">
                                            <Compass size={15} />
                                            <span>Quay lại lộ trình củng cố</span>
                                        </Link>
                                    </div>
                                </div>
                            )}
                        </div>
                    </section>
                )}

                {/* 4. Phân tích chi tiết từng Part (Part 1–7) */}
                <section className="mock-section-card">
                    <div className="mock-section-header">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <h2 className="mock-section-title">
                                {isOutputExam
                                    ? 'Đối sánh chi tiết 7 Part & Kỹ năng con'
                                    : 'Kết quả chi tiết theo từng Part (1–7)'}
                            </h2>
                        </div>
                        {selectedPartNo !== null && (
                            <button
                                type="button"
                                className="mock-btn-secondary"
                                onClick={() => setSelectedPartNo(null)}
                            >
                                Hiện tất cả 7 Part
                            </button>
                        )}
                    </div>

                    <div className="mock-parts-grid">
                        {visibleParts.map((part) => (
                            <MockExamPartCard
                                key={part.partNo}
                                part={part}
                                isOutputExam={isOutputExam}
                                isHighlighted={selectedPartNo === part.partNo}
                            />
                        ))}
                    </div>
                </section>
            </main>
    );
}
