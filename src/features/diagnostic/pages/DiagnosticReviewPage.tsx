import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { ExamReviewShell } from '@/shared/exam/components/ExamReviewShell';
import { useDiagnosticReview } from '../hooks/useDiagnosticReview';
import '../diagnostic.css';

/**
 * Trang Xem lại kết quả bài thi chẩn đoán ngay trong giao diện Phòng thi (UC07 - BR14).
 */
export default function DiagnosticReviewPage() {
    const { attemptId } = useParams<{ attemptId: string }>();
    const navigate = useNavigate();

    const { controller, notCompletedYet } = useDiagnosticReview(attemptId);
    const { reviewData, errorMessage, retryLoad } = controller;

    const backToReportUrl = attemptId ? `/diagnostic/results/${attemptId}` : '/diagnostic/results';

    return (
        <ExamReviewShell
            controller={controller}
            title={reviewData?.testTitle ?? ''}
            reviewScoreLabel={
                reviewData ? `Đúng ${reviewData.correctCount}/${reviewData.totalQuestions} câu` : ''
            }
            loadingText="Đang tải chi tiết bài làm và lời giải chẩn đoán..."
            audioKeyPrefix="review_step_"
            errorIcon={<AlertTriangle size={36} color={notCompletedYet ? '#ea580c' : '#dc2626'} />}
            errorTitle={
                notCompletedYet
                    ? 'Chưa thể xem lại bài thi này'
                    : 'Không thể tải dữ liệu xem lại bài thi'
            }
            errorDescription={
                errorMessage ||
                (notCompletedYet
                    ? 'Bạn chưa hoàn thành lượt thi này nên chưa thể xem lại bài làm.'
                    : 'Không tìm thấy dữ liệu lượt thi chẩn đoán.')
            }
            errorActions={
                <>
                    {notCompletedYet ? (
                        <button
                            type="button"
                            className="diag-action-btn is-submit"
                            onClick={() => navigate('/diagnostic/room')}
                        >
                            Vào phòng thi chẩn đoán
                        </button>
                    ) : (
                        <button
                            type="button"
                            className="diag-action-btn is-submit"
                            onClick={() => void retryLoad()}
                        >
                            <RotateCcw size={16} />
                            <span>Thử tải lại</span>
                        </button>
                    )}
                    <Link to={backToReportUrl} className="diag-action-btn is-outline">
                        Quay lại báo cáo
                    </Link>
                </>
            }
            onBackToReport={() => navigate(backToReportUrl)}
        />
    );
}
