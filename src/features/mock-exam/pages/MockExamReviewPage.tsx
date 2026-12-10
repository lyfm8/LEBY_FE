import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Lock, RefreshCw } from 'lucide-react';
import { ExamReviewShell } from '@/shared/exam/components/ExamReviewShell';
import { useMockExamReview } from '../hooks/useMockExamReview';
import '../mock-exam.css';

/**
 * Trang Xem lại chi tiết 200 câu hỏi, đáp án đúng và giải thích sau khi nộp bài thi thử ETS (BR14).
 */
export default function MockExamReviewPage() {
    const navigate = useNavigate();
    const { attemptId } = useParams<{ attemptId: string }>();

    const { controller, isReviewLocked, reportRoute } = useMockExamReview(attemptId);
    const { reviewData, errorMessage, retryLoad } = controller;

    const handleBackToReport = () => {
        navigate(reportRoute);
    };

    return (
        <ExamReviewShell
            controller={controller}
            title={reviewData?.testTitle ?? ''}
            subtitle={
                reviewData
                    ? reviewData.examTag === 'OUTPUT'
                        ? 'Xem lại bài thi đầu ra chuẩn ETS'
                        : 'Xem lại bài luyện tập ETS'
                    : undefined
            }
            reviewScoreLabel={
                reviewData ? `Đúng ${reviewData.correctCount}/${reviewData.totalQuestions}` : ''
            }
            loadingText="Đang tải chi tiết 200 câu hỏi và lời giải bài thi thử ETS..."
            audioKeyPrefix="mock_review_"
            groupByPart={true}
            errorIcon={
                isReviewLocked ? (
                    <Lock size={28} color="#ea580c" />
                ) : (
                    <AlertTriangle size={28} color="#dc2626" />
                )
            }
            errorTitle={
                isReviewLocked
                    ? 'Chưa đạt AIM — Không thể xem lời giải'
                    : 'Không thể mở chế độ xem lại'
            }
            errorDescription={
                errorMessage ?? 'Không tìm thấy dữ liệu bài thi thử cho lượt làm này.'
            }
            errorActions={
                <>
                    <button
                        type="button"
                        className="diag-action-btn is-submit"
                        onClick={handleBackToReport}
                    >
                        <ArrowLeft size={16} />
                        <span>Quay lại báo cáo</span>
                    </button>
                    {isReviewLocked ? (
                        <Link to="/learning-path" className="diag-action-btn is-outline">
                            <span>Về lộ trình học</span>
                        </Link>
                    ) : (
                        <button
                            type="button"
                            className="diag-action-btn is-outline"
                            onClick={() => void retryLoad()}
                        >
                            <RefreshCw size={16} />
                            <span>Thử lại</span>
                        </button>
                    )}
                </>
            }
            onBackToReport={handleBackToReport}
        />
    );
}
