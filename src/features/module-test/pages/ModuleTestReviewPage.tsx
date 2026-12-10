import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Lock, RefreshCw } from 'lucide-react';
import { ExamReviewShell } from '@/shared/exam/components/ExamReviewShell';
import { useModuleTestReview } from '../hooks/useModuleTestReview';
import '../module-test.css';

/**
 * Trang Xem lại chi tiết từng câu hỏi sau khi nộp bài kiểm tra vượt ải (UC14 Luồng 6a).
 */
export default function ModuleTestReviewPage() {
    const navigate = useNavigate();
    const { moduleId, attemptId } = useParams<{ moduleId: string; attemptId: string }>();

    const { controller, isReviewLocked } = useModuleTestReview(moduleId, attemptId);
    const { reviewData, errorMessage, retryLoad } = controller;

    const handleBackToReport = () => {
        if (moduleId && attemptId) {
            navigate(`/modules/${moduleId}/test/result/${attemptId}`);
            return;
        }
        navigate('/learning-path');
    };

    return (
        <ExamReviewShell
            controller={controller}
            title={
                reviewData ? reviewData.testTitle || `Xem lại: ${reviewData.moduleTitle}` : ''
            }
            subtitle={
                reviewData
                    ? `${reviewData.score}/100 điểm (${reviewData.isPassed ? 'Đạt' : 'Chưa đạt'})`
                    : undefined
            }
            reviewScoreLabel={
                reviewData ? `Đúng ${reviewData.correctCount}/${reviewData.totalQuestions}` : ''
            }
            loadingText="Đang tải chi tiết bài kiểm tra và giải thích từng câu..."
            audioKeyPrefix="review_"
            errorIcon={
                isReviewLocked ? (
                    <Lock size={28} color="#ea580c" />
                ) : (
                    <AlertTriangle size={28} color="#dc2626" />
                )
            }
            errorTitle={
                isReviewLocked
                    ? 'Chưa đạt điểm đỗ — Không thể xem lời giải'
                    : 'Không thể mở chế độ xem lại'
            }
            errorDescription={
                errorMessage ?? 'Không tìm thấy dữ liệu câu hỏi cho lượt thi này.'
            }
            errorActions={
                <>
                    <button
                        type="button"
                        className="diag-action-btn is-outline"
                        onClick={handleBackToReport}
                    >
                        <ArrowLeft size={16} />
                        <span>Quay lại báo cáo</span>
                    </button>
                    {isReviewLocked && moduleId ? (
                        <Link
                            to={`/modules/${moduleId}/test`}
                            className="diag-action-btn is-submit"
                        >
                            <RefreshCw size={16} />
                            <span>Làm lại bài kiểm tra</span>
                        </Link>
                    ) : (
                        <button
                            type="button"
                            className="diag-action-btn is-submit"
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
