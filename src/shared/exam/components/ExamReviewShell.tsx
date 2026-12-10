import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { BaseExamReviewData, BaseExamReviewQuestion } from '../types/examTypes';
import type { ExamReviewControllerState } from '../hooks/useExamReviewController';
import { ExamAudioPlayer } from './ExamAudioPlayer';
import { ExamHeader } from './ExamHeader';
import { ExamQuestionCard } from './ExamQuestionCard';
import { ExamQuestionPalette } from './ExamQuestionPalette';

export interface ExamReviewShellProps<
    TData extends BaseExamReviewData<TQuestion>,
    TQuestion extends BaseExamReviewQuestion,
> {
    controller: ExamReviewControllerState<TData, TQuestion>;
    /** Tiêu đề hiển thị trên Header khi đã tải xong dữ liệu. */
    title: string;
    /** Phụ đề hiển thị bên dưới tiêu đề (tùy chọn). */
    subtitle?: string;
    /** Chuỗi thống kê số câu đúng trên Header (vd: `"Đúng 42/48 câu"`). */
    reviewScoreLabel: string;
    /** Dòng thông báo đang tải. */
    loadingText: string;
    /** Tiền tố khóa audio cho từng bước nghe lại. */
    audioKeyPrefix: string;
    /** Biểu tượng hiển thị ở màn hình lỗi / khóa xem lời giải. */
    errorIcon: ReactNode;
    /** Tiêu đề màn hình lỗi / khóa xem lời giải. */
    errorTitle: string;
    /** Mô tả chi tiết màn hình lỗi / khóa xem lời giải. */
    errorDescription: string;
    /** Nhóm nút hành động đặc thù của từng trang khi gặp lỗi / bị khóa. */
    errorActions: ReactNode;
    /** Tiêu đề trạng thái rỗng khi bài thi không có câu hỏi nào. */
    emptyTitle?: string;
    /** Mô tả trạng thái rỗng khi bài thi không có câu hỏi nào. */
    emptyDescription?: string;
    /** Nhóm câu hỏi theo từng Part trên bảng Palette (dùng cho đề 200 câu Mock Exam). */
    groupByPart?: boolean;
    /** Cho phép bật menu chỉnh tốc độ phát Audio ở chế độ xem lại (mặc định `true`). */
    allowAudioSpeedControl?: boolean;
    /** Callback quay về trang Báo cáo kết quả tương ứng. */
    onBackToReport: () => void;
}

/**
 * Khung giao diện dùng chung cho cả 3 màn hình Xem lại bài thi (Diagnostic, Mock Exam, Module Test):
 * Hiển thị đủ 4 trạng thái Loading, Error/Locked, Empty và Phòng xem lại 2 cột kèm Audio, Giải thích & Palette.
 */
export function ExamReviewShell<
    TData extends BaseExamReviewData<TQuestion>,
    TQuestion extends BaseExamReviewQuestion,
>({
    controller,
    title,
    subtitle,
    reviewScoreLabel,
    loadingText,
    audioKeyPrefix,
    errorIcon,
    errorTitle,
    errorDescription,
    errorActions,
    emptyTitle = 'Bài thi chưa có dữ liệu câu hỏi',
    emptyDescription = 'Không có câu hỏi nào được ghi nhận trong lượt thi này.',
    groupByPart = false,
    allowAudioSpeedControl = true,
    onBackToReport,
}: ExamReviewShellProps<TData, TQuestion>) {
    const {
        reviewData,
        currentStep,
        focusedOrderNo,
        answers,
        flagged,
        activeOrderNos,
        reviewQuestionMap,
        reviewStatusMap,
        isPaletteCollapsed,
        isLoading,
        errorMessage,
        firstOrderNo,
        questionLabel,
        isPrevDisabled,
        isNextDisabled,
        togglePaletteCollapse,
        handleToggleFlag,
        handlePrevStep,
        handleNextStep,
        handleSelectQuestion,
    } = controller;

    if (isLoading) {
        return (
            <div className="diag-state-page">
                <div className="diag-spinner" />
                <p>{loadingText}</p>
            </div>
        );
    }

    if (errorMessage || !reviewData) {
        return (
            <div className="diag-state-page">
                <div className="diag-state-card">
                    <div className="diag-state-card__icon">{errorIcon}</div>
                    <h2 className="diag-state-card__title">{errorTitle}</h2>
                    <p className="diag-state-card__desc">{errorDescription}</p>
                    <div className="diag-state-card__actions">{errorActions}</div>
                </div>
            </div>
        );
    }

    if (!currentStep || reviewData.questions.length === 0) {
        return (
            <div className="diag-state-page">
                <div className="diag-state-card">
                    <h2 className="diag-state-card__title">{emptyTitle}</h2>
                    <p className="diag-state-card__desc">{emptyDescription}</p>
                    <div className="diag-state-card__actions">
                        <button
                            type="button"
                            className="diag-action-btn is-submit"
                            onClick={onBackToReport}
                        >
                            Quay lại báo cáo
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="diag-room-page">
            <ExamHeader
                mode="REVIEW"
                isReviewMode={true}
                title={title}
                subtitle={subtitle}
                currentQuestion={firstOrderNo}
                totalQuestions={reviewData.totalQuestions}
                questionLabel={questionLabel}
                reviewScoreLabel={reviewScoreLabel}
                onBackToReport={onBackToReport}
            />

            <main className={`diag-room-layout ${isPaletteCollapsed ? 'is-palette-collapsed' : ''}`}>
                <section className="diag-main-column">
                    {currentStep.audioUrl && (
                        <ExamAudioPlayer
                            stepKey={`${audioKeyPrefix}${currentStep.audioKey ?? currentStep.stepIndex}`}
                            src={currentStep.audioUrl}
                            policy="UNLIMITED"
                            allowSpeedControl={allowAudioSpeedControl}
                            isLocked={false}
                            isReviewMode={true}
                            shouldAutoPlay={false}
                            onAudioEnded={() => undefined}
                        />
                    )}

                    <ExamQuestionCard
                        step={currentStep}
                        answers={answers}
                        flagged={flagged}
                        focusedOrderNo={focusedOrderNo}
                        mode="REVIEW"
                        isReviewMode={true}
                        reviewQuestionMap={reviewQuestionMap}
                        onToggleFlag={handleToggleFlag}
                    />

                    <footer className="diag-action-bar">
                        <div className="diag-action-bar__left">
                            <button
                                type="button"
                                className="diag-action-btn is-outline"
                                onClick={handlePrevStep}
                                disabled={isPrevDisabled}
                            >
                                <ChevronLeft size={16} />
                                <span>Câu trước</span>
                            </button>

                            <button
                                type="button"
                                className="diag-action-btn is-outline"
                                onClick={handleNextStep}
                                disabled={isNextDisabled}
                            >
                                <span>Câu tiếp</span>
                                <ChevronRight size={16} />
                            </button>
                        </div>

                        <div className="diag-action-bar__right">
                            <button
                                type="button"
                                className="diag-action-btn is-outline"
                                onClick={onBackToReport}
                            >
                                Quay lại báo cáo
                            </button>
                        </div>
                    </footer>
                </section>

                <section className="diag-sidebar-column">
                    <ExamQuestionPalette
                        questions={reviewData.questions}
                        activeOrderNos={activeOrderNos}
                        answers={answers}
                        flagged={flagged}
                        isCollapsed={isPaletteCollapsed}
                        isListeningCompleted={true}
                        mode="REVIEW"
                        isReviewMode={true}
                        groupByPart={groupByPart}
                        reviewStatusMap={reviewStatusMap}
                        onToggleCollapse={togglePaletteCollapse}
                        onSelectQuestion={handleSelectQuestion}
                    />
                </section>
            </main>
        </div>
    );
}
