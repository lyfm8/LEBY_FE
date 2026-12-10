import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { parseApiError, type ParsedApiError } from '@/core/api/apiErrorUtils';
import type {
    BaseExamReviewData,
    BaseExamReviewQuestion,
    ExamRevealedInfo,
    ExamStep,
    OptionKey,
} from '../types/examTypes';
import { buildExamSteps, buildQuestionToStepMap } from '../utils/examStepUtils';

export type ExamReviewErrorKind = 'NONE' | 'ERROR' | 'LOCKED' | 'NOT_COMPLETED';

export interface UseExamReviewControllerOptions<
    TData extends BaseExamReviewData<TQuestion>,
    TQuestion extends BaseExamReviewQuestion,
> {
    /** Khóa định danh lượt thi hiện tại (khi thay đổi sẽ tự động nạp lại dữ liệu). */
    requestKey: string;
    /** Kiểm tra tham số URL trước khi gọi API; trả về thông báo lỗi nếu không hợp lệ. */
    validateParams: () => string | null;
    /** Hàm gọi API trả về dữ liệu review đã bóc tách. */
    fetcher: () => Promise<TData>;
    /** Thông báo lỗi mặc định khi gọi API thất bại. */
    fallbackErrorMessage: string;
    /** Phân loại mã lỗi nghiệp vụ đặc thù (vd: LOCKED / NOT_COMPLETED). */
    classifyError?: (parsed: ParsedApiError) => ExamReviewErrorKind;
    /** Có tự động điều hướng `/login` khi gặp HTTP 401 hay không (mặc định `true`). */
    redirectOnUnauthorized?: boolean;
    /** Hiển thị nhãn `"Câu X / Y"` ngay cả với câu đơn (mặc định `false`, chỉ hiển thị khi là câu chùm). */
    includeSingleQuestionLabel?: boolean;
}

export interface ExamReviewControllerState<
    TData extends BaseExamReviewData<TQuestion>,
    TQuestion extends BaseExamReviewQuestion,
> {
    reviewData: TData | null;
    steps: ExamStep<TQuestion>[];
    currentStep: ExamStep<TQuestion> | null;
    currentStepIndex: number;
    focusedOrderNo: number | null;
    answers: Record<number, OptionKey | null>;
    flagged: Set<number>;
    activeOrderNos: Set<number>;
    reviewQuestionMap: Record<number, ExamRevealedInfo>;
    reviewStatusMap: Record<number, boolean>;
    isPaletteCollapsed: boolean;
    isLoading: boolean;
    errorMessage: string | null;
    errorKind: ExamReviewErrorKind;
    firstOrderNo: number;
    lastOrderNo: number;
    questionLabel: string | undefined;
    isPrevDisabled: boolean;
    isNextDisabled: boolean;
    retryLoad: () => Promise<void>;
    togglePaletteCollapse: () => void;
    handleToggleFlag: (orderNo: number) => void;
    handlePrevStep: () => void;
    handleNextStep: () => void;
    handleSelectQuestion: (orderNo: number) => void;
}

/**
 * Custom hook lõi dùng chung cho cả 3 màn hình Xem lại bài thi (Diagnostic, Mock Exam, Module Test):
 * Quản lý nạp dữ liệu chống race condition, chia bước câu hỏi, bản đồ đáp án/lời giải,
 * gắn cờ, thu gọn Palette và điều hướng tự do (BR14).
 */
export function useExamReviewController<
    TData extends BaseExamReviewData<TQuestion>,
    TQuestion extends BaseExamReviewQuestion,
>(
    options: UseExamReviewControllerOptions<TData, TQuestion>
): ExamReviewControllerState<TData, TQuestion> {
    const navigate = useNavigate();
    const {
        requestKey,
        fallbackErrorMessage,
        redirectOnUnauthorized = true,
        includeSingleQuestionLabel = false,
    } = options;

    const callbacksRef = useRef({
        validateParams: options.validateParams,
        fetcher: options.fetcher,
        classifyError: options.classifyError,
    });
    callbacksRef.current = {
        validateParams: options.validateParams,
        fetcher: options.fetcher,
        classifyError: options.classifyError,
    };

    const requestSeqRef = useRef<number>(0);

    const [reviewData, setReviewData] = useState<TData | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [errorKind, setErrorKind] = useState<ExamReviewErrorKind>('NONE');

    const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
    const [focusedOrderNo, setFocusedOrderNo] = useState<number | null>(null);
    const [flagged, setFlagged] = useState<Set<number>>(new Set());
    const [isPaletteCollapsed, setIsPaletteCollapsed] = useState<boolean>(false);

    const fetchReview = useCallback(async () => {
        const seq = ++requestSeqRef.current;
        const paramError = callbacksRef.current.validateParams();
        if (paramError) {
            setReviewData(null);
            setErrorMessage(paramError);
            setErrorKind('ERROR');
            setIsLoading(false);
            return;
        }

        setIsLoading(true);
        setErrorMessage(null);
        setErrorKind('NONE');

        try {
            const data = await callbacksRef.current.fetcher();
            if (seq !== requestSeqRef.current) return;

            setReviewData(data);
            setCurrentStepIndex(0);
            setFocusedOrderNo(null);
            setFlagged(
                new Set<number>(
                    data.questions.filter((q) => q.isFlagged).map((q) => q.orderNo)
                )
            );
        } catch (err: unknown) {
            if (seq !== requestSeqRef.current) return;

            const parsed = parseApiError(err, fallbackErrorMessage);
            if (redirectOnUnauthorized && parsed.status === 401) {
                navigate('/login', { replace: true });
                return;
            }

            const resolvedKind = callbacksRef.current.classifyError
                ? callbacksRef.current.classifyError(parsed)
                : 'ERROR';
            setReviewData(null);
            setErrorKind(resolvedKind);
            setErrorMessage(parsed.message);
        } finally {
            if (seq === requestSeqRef.current) {
                setIsLoading(false);
            }
        }
    }, [fallbackErrorMessage, navigate, redirectOnUnauthorized]);

    useEffect(() => {
        void fetchReview();
        return () => {
            requestSeqRef.current += 1;
        };
    }, [requestKey, fetchReview]);

    const steps: ExamStep<TQuestion>[] = useMemo(() => {
        if (!reviewData?.questions) return [];
        return buildExamSteps(reviewData.questions);
    }, [reviewData]);

    const questionToStepMap = useMemo(() => buildQuestionToStepMap(steps), [steps]);
    const currentStep = steps[currentStepIndex] ?? null;

    const activeOrderNos = useMemo(
        () => new Set(currentStep?.questions.map((q) => q.orderNo) ?? []),
        [currentStep]
    );

    const answers = useMemo<Record<number, OptionKey | null>>(() => {
        const map: Record<number, OptionKey | null> = {};
        for (const q of reviewData?.questions ?? []) {
            map[q.orderNo] = q.userAnswer;
        }
        return map;
    }, [reviewData]);

    const reviewQuestionMap = useMemo<Record<number, ExamRevealedInfo>>(() => {
        const map: Record<number, ExamRevealedInfo> = {};
        for (const q of reviewData?.questions ?? []) {
            map[q.orderNo] = {
                userAnswer: q.userAnswer,
                correctAnswer: q.correctAnswer,
                isCorrect: q.isCorrect,
                explanation: q.explanation,
            };
        }
        return map;
    }, [reviewData]);

    const reviewStatusMap = useMemo<Record<number, boolean>>(() => {
        const map: Record<number, boolean> = {};
        for (const q of reviewData?.questions ?? []) {
            map[q.orderNo] = q.isCorrect;
        }
        return map;
    }, [reviewData]);

    const handleToggleFlag = useCallback((orderNo: number) => {
        setFlagged((prev) => {
            const next = new Set(prev);
            if (next.has(orderNo)) {
                next.delete(orderNo);
            } else {
                next.add(orderNo);
            }
            return next;
        });
    }, []);

    const handlePrevStep = useCallback(() => {
        setFocusedOrderNo(null);
        setCurrentStepIndex((prev) => Math.max(0, prev - 1));
    }, []);

    const handleNextStep = useCallback(() => {
        setFocusedOrderNo(null);
        setCurrentStepIndex((prev) => Math.min(Math.max(0, steps.length - 1), prev + 1));
    }, [steps.length]);

    const handleSelectQuestion = useCallback(
        (orderNo: number) => {
            const targetStep = questionToStepMap.get(orderNo);
            if (targetStep === undefined) return;
            setFocusedOrderNo(orderNo);
            setCurrentStepIndex(targetStep);
        },
        [questionToStepMap]
    );

    const togglePaletteCollapse = useCallback(() => {
        setIsPaletteCollapsed((prev) => !prev);
    }, []);

    const firstOrderNo = currentStep?.questions[0]?.orderNo ?? 1;
    const lastOrderNo =
        currentStep?.questions[currentStep.questions.length - 1]?.orderNo ?? firstOrderNo;
    const totalQuestions = reviewData?.totalQuestions ?? 0;

    const questionLabel =
        currentStep && currentStep.questions.length > 1
            ? `Câu ${firstOrderNo}–${lastOrderNo} / ${totalQuestions}`
            : includeSingleQuestionLabel && currentStep
              ? `Câu ${firstOrderNo} / ${totalQuestions}`
              : undefined;

    return {
        reviewData,
        steps,
        currentStep,
        currentStepIndex,
        focusedOrderNo,
        answers,
        flagged,
        activeOrderNos,
        reviewQuestionMap,
        reviewStatusMap,
        isPaletteCollapsed,
        isLoading,
        errorMessage,
        errorKind,
        firstOrderNo,
        lastOrderNo,
        questionLabel,
        isPrevDisabled: currentStepIndex <= 0,
        isNextDisabled: steps.length === 0 || currentStepIndex >= steps.length - 1,
        retryLoad: fetchReview,
        togglePaletteCollapse,
        handleToggleFlag,
        handlePrevStep,
        handleNextStep,
        handleSelectQuestion,
    };
}
