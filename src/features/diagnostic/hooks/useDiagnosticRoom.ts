import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { parseApiError } from '@/core/api/apiErrorUtils';
import { sendDraftInChunks } from '@/shared/exam/utils/examDraftSyncUtils';
import { parseExamOptionKey } from '@/shared/exam/utils/examOptionUtils';
import {
    buildExamSteps,
    buildQuestionToStepMap,
    checkAllListeningCompleted,
    getListeningAudioKeys,
} from '@/shared/exam/utils/examStepUtils';
import { diagnosticService } from '../services/diagnosticService';
import type {
    DiagnosticExamStep,
    DiagnosticTest,
    OptionKey,
    SaveDiagnosticDraftItem,
    SubmitDiagnosticRequest,
} from '../types/diagnosticTypes';
import {
    clearDiagnosticDraft,
    clearPendingSubmit,
    readDiagnosticDraft,
    readPendingSubmit,
    writeDiagnosticDraft,
    writePendingSubmit,
} from '../utils/diagnosticExamUtils';

/** Trạng thái màn hình chặn khi chưa đủ điều kiện vào phòng thi. */
export type RoomBlockState =
    | { type: 'ALREADY_COMPLETED'; message: string; canRetake: boolean }
    | { type: 'NO_ACTIVE_EXAM'; message: string }
    | { type: 'NO_TARGET'; message: string }
    | { type: 'ERROR'; message: string };

// Chu kỳ đồng bộ thời gian còn lại từ phòng thi lên máy chủ (5 giây / lần)
const TIMER_SYNC_INTERVAL_MS = 5000;
// Số lượng câu hỏi tối đa mỗi đợt khi đồng bộ bù bản nháp offline (nằm dưới giới hạn 250 của BE)
const DRAFT_SYNC_BATCH_SIZE = 200;
// Khóa đồng bộ khởi tạo phiên thi tránh gọi /start 2 lần khi React StrictMode mount kép
let inFlightRoomInit: Promise<DiagnosticTest> | null = null;

/**
 * Custom hook quản lý toàn bộ trạng thái và nghiệp vụ Phòng thi chẩn đoán (UC06):
 * khôi phục phiên, gom chùm câu hỏi, điều phối audio liên tục, khóa/mở Palette Nghe-Đọc,
 * đồng bộ ngưng đọng đồng hồ và cho phép thi lại khi đã hoàn thành.
 */
export function useDiagnosticRoom() {
    // Hook điều hướng trang sau khi nộp bài hoặc quay lại báo cáo/lộ trình
    const navigate = useNavigate();
    // Thông tin học viên đang đăng nhập từ AuthContext
    const { user } = useAuth();

    // Dữ liệu đề thi và lượt làm bài hiện tại từ Backend
    const [test, setTest] = useState<DiagnosticTest | null>(null);
    // Chỉ số màn hình/chùm câu hỏi đang hiển thị (bắt đầu từ 0)
    const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
    // Số thứ tự câu hỏi vừa được click chọn trên Palette để tự cuộn tới đúng câu trong chùm
    const [focusedOrderNo, setFocusedOrderNo] = useState<number | null>(null);
    // Bản đồ đáp án học viên đã chọn theo orderNo
    const [answers, setAnswers] = useState<Record<number, OptionKey | null>>({});
    // Tập hợp các số thứ tự câu hỏi đang được đánh dấu cờ
    const [flagged, setFlagged] = useState<Set<number>>(new Set());
    // Tập hợp khóa audio của các câu/chùm Nghe đã chạy xong 1 lượt (BR13)
    const [playedAudios, setPlayedAudios] = useState<Set<string>>(new Set());
    // Số giây đếm ngược khởi tạo khi nạp phòng thi
    const [initialSeconds, setInitialSeconds] = useState<number>(45 * 60);

    // Trạng thái đang tải dữ liệu đề thi ban đầu
    const [isLoading, setIsLoading] = useState<boolean>(true);
    // Trạng thái đang gửi bài lên Backend chấm điểm
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
    // Trạng thái tự động nộp bài khi chạm mốc 00:00 (BR07)
    const [isAutoSubmitting, setIsAutoSubmitting] = useState<boolean>(false);
    // Trạng thái đang khởi tạo lượt thi lại khi người dùng bấm Làm lại
    const [isRetaking, setIsRetaking] = useState<boolean>(false);
    // Trạng thái tạm dừng phòng thi chủ động
    const [isPaused, setIsPaused] = useState<boolean>(false);
    // Trạng thái thu gọn/mở rộng bảng câu hỏi Palette
    const [isPaletteCollapsed, setIsPaletteCollapsed] = useState<boolean>(false);
    // Trạng thái mở hộp thoại xác nhận nộp bài
    const [isSubmitModalOpen, setIsSubmitModalOpen] = useState<boolean>(false);
    // Trạng thái mở hộp thoại xác nhận làm lại bài thi chẩn đoán
    const [isRetakeConfirmOpen, setIsRetakeConfirmOpen] = useState<boolean>(false);
    // Trạng thái mở hộp thoại xác nhận dừng thi và lưu nháp khi thoát phòng thi
    const [isExitModalOpen, setIsExitModalOpen] = useState<boolean>(false);
    // Trạng thái đang đồng bộ nháp và thời gian trước khi quay về Dashboard
    const [isSavingDraftOnExit, setIsSavingDraftOnExit] = useState<boolean>(false);
    // Trạng thái mất kết nối internet trên trình duyệt (Ngoại lệ 5b)
    const [isOffline, setIsOffline] = useState<boolean>(() => !navigator.onLine);
    // Trạng thái chặn vào phòng thi (đã thi xong / chưa có AIM / đề chưa kích hoạt / lỗi)
    const [blockState, setBlockState] = useState<RoomBlockState | null>(null);
    // Thông báo lỗi phát sinh khi nộp bài hoặc thi lại
    const [submitError, setSubmitError] = useState<string>('');
    // Cờ ghi nhận người dùng đã bấm tương tác phát audio ít nhất 1 lần trong phiên (để browser cho autoplay kế tiếp)
    const [hasStartedAudio, setHasStartedAudio] = useState<boolean>(false);

    // Ref giữ số giây còn lại mới nhất để đồng bộ tức thì khi pause/thoát mà không gây re-render thừa
    const remainingSecondsRef = useRef<number>(45 * 60);
    // Ref giữ attemptId hiện tại phục vụ đồng bộ timer khi unmount SPA hoặc ẩn tab
    const attemptIdRef = useRef<number | null>(null);
    // Ref đánh dấu lượt thi đã nộp thành công để chặn cleanup unmount bắn request timer/sync thừa gây lỗi 409
    const isSubmittedRef = useRef<boolean>(false);
    // Ref đánh dấu đang có thay đổi đáp án/cờ khi mất mạng cần đồng bộ bù ngay lúc kết nối lại
    const hasOfflineDirtyDraftRef = useRef<boolean>(false);
    // Ref giữ thông tin đề thi hiện tại để listener online đọc được dữ liệu mới nhất
    const testRef = useRef<DiagnosticTest | null>(null);
    // Ref giữ bản đồ đáp án mới nhất phục vụ đồng bộ bù khi có mạng lại và tránh stale closure
    const answersRef = useRef<Record<number, OptionKey | null>>({});
    // Ref giữ tập cờ đánh dấu mới nhất phục vụ đồng bộ bù và lưu tức thì
    const flaggedRef = useRef<Set<number>>(new Set());
    // Ref giữ danh sách audio đã nghe mới nhất phục vụ ghi nhanh localStorage khi rời trang
    const playedAudiosRef = useRef<Set<string>>(new Set());
    // Ref giữ chỉ số bước hiện tại mới nhất phục vụ ghi nhanh localStorage khi rời trang
    const currentStepIndexRef = useRef<number>(0);
    // Ref giữ userId mới nhất phục vụ thao tác dọn/ghi localStorage theo tài khoản
    const userIdRef = useRef<number | undefined>(user?.id);
    // Cập nhật userIdRef ngay khi thông tin tài khoản từ AuthContext thay đổi
    userIdRef.current = user?.id;

    // Tính toán danh sách màn hình câu đơn / chùm câu từ danh sách câu hỏi gốc
    const steps: DiagnosticExamStep[] = useMemo(
        () => buildExamSteps(test?.questions ?? []),
        [test]
    );
    // Tạo bảng ánh xạ orderNo -> stepIndex phục vụ click nhanh trên bảng Palette
    const questionToStepMap = useMemo(() => buildQuestionToStepMap(steps), [steps]);
    // Trích xuất toàn bộ khóa audio của phần Nghe trong đề
    const listeningAudioKeys = useMemo(() => getListeningAudioKeys(steps), [steps]);
    // Xác định xem toàn bộ audio phần Nghe đã chạy xong hết hay chưa
    const isListeningCompleted = useMemo(
        () => checkAllListeningCompleted(listeningAudioKeys, playedAudios),
        [listeningAudioKeys, playedAudios]
    );

    // Lấy thông tin màn hình/chùm câu hiện tại theo chỉ số hợp lệ
    const currentStep = steps[currentStepIndex] ?? null;
    // Tổng số câu hỏi toàn đề dùng cho đồng hồ/header/modal nộp bài
    const totalQuestions = test?.totalQuestions || test?.questions.length || 0;
    // Tổng số câu đã có đáp án
    const answeredCount = useMemo(
        () => Object.values(answers).filter((v) => v !== null && v !== undefined).length,
        [answers]
    );
    // Tập các số thứ tự câu hỏi đang hiển thị trên màn hình hiện tại (1 câu đơn hoặc 2-5 câu chùm)
    const activeQuestionOrderNos = useMemo(
        () => new Set(currentStep?.questions.map((q) => q.orderNo) ?? []),
        [currentStep]
    );

    // Khóa nhận diện audio của màn hình hiện tại
    const currentAudioKey = currentStep?.audioKey ?? '';
    // Audio hiện tại đã phát xong 1 lượt rồi thì bị khóa nghe lại (BR13)
    const isCurrentAudioLocked = currentAudioKey ? playedAudios.has(currentAudioKey) : false;
    // Khi phần Nghe chưa chạy xong hết và đang ở màn Nghe có audio chưa phát xong → khóa nút chuyển câu
    const isListeningTransitionLocked =
        !isListeningCompleted &&
        currentStep?.section === 'LISTENING' &&
        Boolean(currentStep.audioUrl) &&
        !isCurrentAudioLocked;
    // Khóa mọi thao tác khi đang tạm dừng, đang gửi bài hoặc đang mở hộp thoại dừng thi
    const isInteractionLocked =
        isPaused || isSubmitting || isAutoSubmitting || isExitModalOpen || isSavingDraftOnExit;

    // Đồng bộ bù toàn bộ đáp án và cờ hiện tại lên Backend khi có mạng trở lại sau lúc offline
    const syncPendingOfflineDraft = useCallback(async () => {
        // Lấy thông tin đề thi hiện tại từ ref để tránh lệ thuộc closure cũ
        const activeTest = testRef.current;
        // Dừng ngay nếu chưa có đề, đã nộp bài, không có thay đổi offline hoặc trình duyệt vẫn đang mất mạng
        if (!activeTest || isSubmittedRef.current || !hasOfflineDirtyDraftRef.current || !navigator.onLine) {
            return;
        }

        // Chuyển toàn bộ trạng thái đáp án và cờ hiện tại thành danh sách payload chuẩn BE (bao gồm cả câu vừa bỏ cờ)
        const allDraftItems: SaveDiagnosticDraftItem[] = activeTest.questions.map((q) => ({
            // ID câu hỏi cần đồng bộ
            questionId: q.questionId,
            // Đáp án chọn hiện tại hoặc chuỗi rỗng nếu bỏ chọn
            selectedOption: answersRef.current[q.orderNo] ?? '',
            // Trạng thái gắn cờ hiện tại trên trình duyệt
            isFlagged: flaggedRef.current.has(q.orderNo),
        }));

        // Nếu đề không có câu hỏi nào thì xóa cờ dirty và kết thúc
        if (allDraftItems.length === 0) {
            hasOfflineDirtyDraftRef.current = false;
            return;
        }

        try {
            // Chia từng đợt tối đa DRAFT_SYNC_BATCH_SIZE câu để tuân thủ giới hạn payload chống DoS trên BE
            await sendDraftInChunks(allDraftItems, DRAFT_SYNC_BATCH_SIZE, (batch) =>
                diagnosticService.saveDraftAnswers({
                    attemptId: activeTest.attemptId,
                    answers: batch,
                })
            );
            // Xác nhận đã đồng bộ xong toàn bộ dữ liệu offline và tắt cảnh báo mất mạng
            hasOfflineDirtyDraftRef.current = false;
            setIsOffline(false);
        } catch (err: unknown) {
            // Chuẩn hóa lỗi để phân biệt rớt mạng với lỗi nghiệp vụ khác
            const parsed = parseApiError(err, '');
            // Nếu vẫn lỗi mạng thì giữ nguyên cờ dirty và bật banner offline để lần sau thử lại
            if (parsed.isNetworkError) {
                hasOfflineDirtyDraftRef.current = true;
                setIsOffline(true);
            }
        }
    }, []);

    // Hàm nạp dữ liệu phòng thi vào state kèm hợp nhất bản nháp server và localStorage
    const applyLoadedRoom = useCallback(
        (roomData: DiagnosticTest, resetDraft = false, activeUserId?: number) => {
            // Xác định userId hiệu lực để cô lập khóa lưu nháp localStorage
            const effectiveUserId = activeUserId ?? userIdRef.current;
            // Tính danh sách bước tạm để giới hạn chỉ số stepIndex hợp lệ khi khôi phục
            const loadedSteps = buildExamSteps(roomData.questions);
            // Tính số giây còn lại từ máy chủ làm mốc cơ sở
            const serverRemaining = Math.max(
                0,
                Math.floor(
                    roomData.remainingSeconds !== undefined
                        ? roomData.remainingSeconds
                        : roomData.durationMinutes * 60
                )
            );

            // Ghi nhận attemptId vào ref và đặt lại các cờ phiên thi mới/khôi phục
            attemptIdRef.current = roomData.attemptId;
            isSubmittedRef.current = false;
            hasOfflineDirtyDraftRef.current = false;
            testRef.current = roomData;

            // Cập nhật thông tin đề thi vào state
            setTest(roomData);
            // Xóa trạng thái chặn nếu có trước đó
            setBlockState(null);
            // Xóa thông báo lỗi cũ
            setSubmitError('');
            // Đảm bảo phòng thi ở trạng thái đang chạy
            setIsPaused(false);
            // Reset trạng thái bắt đầu audio khi tải phòng mới
            setHasStartedAudio(false);

            // Nếu yêu cầu làm mới nháp hoàn toàn (khi học viên bấm Làm lại bài thi)
            if (resetDraft) {
                // Xóa nháp cũ của lượt thi mới nếu vô tình tồn tại
                clearDiagnosticDraft(effectiveUserId, roomData.attemptId);
                // Đồng bộ các ref trạng thái về rỗng
                answersRef.current = {};
                flaggedRef.current = new Set();
                playedAudiosRef.current = new Set();
                currentStepIndexRef.current = 0;
                // Gán thời gian đếm ngược ban đầu cho Header và ref
                remainingSecondsRef.current = serverRemaining;
                setInitialSeconds(serverRemaining);
                // Đưa về bước câu hỏi đầu tiên
                setCurrentStepIndex(0);
                // Xóa chọn câu focus
                setFocusedOrderNo(null);
                // Đặt đáp án rỗng
                setAnswers({});
                // Đặt cờ đánh dấu rỗng
                setFlagged(new Set());
                // Đặt danh sách audio đã nghe rỗng
                setPlayedAudios(new Set());
                // Kết thúc sớm tại đây
                return;
            }

            // Đọc bản nháp đáp án và cờ đánh dấu đã lưu trên máy chủ
            const serverAnswers: Record<number, OptionKey | null> = {};
            const serverFlagged = new Set<number>();
            // Duyệt từng dòng draftAnswers trả về từ API /resume hoặc /exam
            for (const draftItem of roomData.draftAnswers ?? []) {
                // Giải mã an toàn OptionKey A/B/C/D từ dữ liệu máy chủ
                const parsedOpt = parseExamOptionKey(draftItem.selectedOption);
                // Lưu đáp án nếu hợp lệ
                if (parsedOpt) {
                    serverAnswers[draftItem.orderNo] = parsedOpt;
                }
                // Ghi nhận cờ đánh dấu nếu đang bật trên server
                if (draftItem.isFlagged) {
                    serverFlagged.add(draftItem.orderNo);
                }
            }

            // Đọc lại bản nháp đã lưu cục bộ trên trình duyệt theo userId + attemptId (BR12)
            const localDraft = readDiagnosticDraft(effectiveUserId, roomData.attemptId);
            // Hợp nhất đáp án giữa máy chủ và bản nháp cục bộ (ưu tiên giá trị mới nhất trên trình duyệt hiện tại)
            const mergedAnswers: Record<number, OptionKey | null> = {
                ...serverAnswers,
                ...(localDraft?.answers ?? {}),
            };
            // Nếu đang có bản nháp cục bộ hợp lệ trên trình duyệt này thì ưu tiên cờ cục bộ để không hồi sinh cờ vừa bỏ lúc offline;
            // nếu chưa có bản nháp cục bộ (vd mở trình duyệt mới) thì khôi phục theo cờ máy chủ
            const mergedFlagged = localDraft
                ? new Set<number>(localDraft.flagged)
                : serverFlagged;

            // Tính toán số giây còn lại thận trọng (chọn giá trị nhỏ hơn giữa server và local để không gian lận thêm giờ)
            const localRemaining =
                localDraft?.secondsLeft !== undefined
                    ? Math.max(0, Math.floor(localDraft.secondsLeft))
                    : serverRemaining;
            const resolvedRemaining = Math.min(serverRemaining, localRemaining);

            // Khôi phục danh sách audio đã nghe xong hết 1 lượt
            const mergedPlayedAudios = new Set<string>(localDraft?.playedAudios ?? []);
            // Giới hạn stepIndex nằm trong biên mảng steps hiện tại
            const savedStep =
                typeof localDraft?.currentStepIndex === 'number' && loadedSteps.length > 0
                    ? Math.max(0, Math.min(loadedSteps.length - 1, localDraft.currentStepIndex))
                    : 0;

            // Đồng bộ các ref với trạng thái hợp nhất trước khi cập nhật state React
            remainingSecondsRef.current = resolvedRemaining;
            answersRef.current = mergedAnswers;
            flaggedRef.current = mergedFlagged;
            playedAudiosRef.current = mergedPlayedAudios;
            currentStepIndexRef.current = savedStep;

            // Cập nhật state đồng hồ, đáp án, cờ, audio và bước đang làm
            setInitialSeconds(resolvedRemaining);
            setAnswers(mergedAnswers);
            setFlagged(mergedFlagged);
            setPlayedAudios(mergedPlayedAudios);
            setCurrentStepIndex(savedStep);

            // Nếu localDraft có thay đổi chưa kịp lên server (vd mất mạng rồi F5), đánh dấu dirty và sync bù nếu đang online
            if (localDraft) {
                // Kiểm tra xem có câu nào giữa bản hợp nhất và máy chủ đang lệch nhau không
                const hasUnsyncedDiff = roomData.questions.some((q) => {
                    const localOpt = mergedAnswers[q.orderNo] ?? null;
                    const serverOpt = serverAnswers[q.orderNo] ?? null;
                    const localFlag = mergedFlagged.has(q.orderNo);
                    const serverFlag = serverFlagged.has(q.orderNo);
                    return localOpt !== serverOpt || localFlag !== serverFlag;
                });
                // Nếu có chênh lệch dữ liệu cục bộ so với server thì kích hoạt luồng sync bù
                if (hasUnsyncedDiff) {
                    hasOfflineDirtyDraftRef.current = true;
                    if (navigator.onLine) {
                        void syncPendingOfflineDraft();
                    }
                }
            }
        },
        [syncPendingOfflineDraft]
    );

    // Chuyển đổi mã lỗi từ Backend sang màn hình thông báo chặn thân thiện
    const applyErrorBlockState = useCallback(async (err: unknown) => {
        // Kiểm tra lỗi trả về từ Axios
        if (axios.isAxiosError(err)) {
            // Trích xuất code và message chuẩn hóa từ ApiResponse của BE
            const data = err.response?.data as { code?: string; message?: string } | undefined;
            const errCode = data?.code;
            const errMsg = data?.message;

            if (errCode === 'DIAGNOSTIC_RETAKE_LOCKED_AFTER_REVIEW') {
                setBlockState({
                    type: 'ALREADY_COMPLETED',
                    canRetake: false,
                    message:
                        errMsg ||
                        'Bạn đã xem đáp án chi tiết của bài thi chẩn đoán nên không thể làm lại bài thi.',
                });
                return;
            }

            // Trường hợp học viên đã hoàn thành bài chẩn đoán (không cho thi lại khi đổi AIM hay đổi đề)
            if (errCode === 'DIAGNOSTIC_ALREADY_COMPLETED') {
                let canRetake = false;
                try {
                    const latestRes = await diagnosticService.getLatestResults();
                    canRetake = Boolean(latestRes.success && latestRes.data?.canRetakeDiagnostic);
                } catch {
                    canRetake = false;
                }
                setBlockState({
                    type: 'ALREADY_COMPLETED',
                    canRetake,
                    message:
                        errMsg ||
                        'Bạn đã hoàn thành bài thi chẩn đoán. Hệ thống tự động cập nhật lộ trình từ kết quả hiện có.',
                });
                return;
            }
            // Trường hợp chưa có đề thi chẩn đoán ACTIVE
            if (errCode === 'EXAM_NOT_ACTIVE' || errCode === 'EXAM_NOT_FOUND') {
                setBlockState({
                    type: 'NO_ACTIVE_EXAM',
                    message:
                        errMsg ||
                        'Đề thi chẩn đoán hiện đang được ban chuyên môn chuẩn bị. Vui lòng quay lại sau ít phút hoặc liên hệ quản trị viên.',
                });
                return;
            }
            // Các lỗi API khác
            setBlockState({
                type: 'ERROR',
                message: errMsg || 'Không thể tải bài thi chẩn đoán. Vui lòng thử lại.',
            });
        } else {
            // Lỗi không xác định (mất mạng hoặc lỗi runtime)
            setBlockState({
                type: 'ERROR',
                message: 'Không thể tải bài thi chẩn đoán. Vui lòng tải lại trang.',
            });
        }
    }, []);

    // Lắng nghe trạng thái kết nối mạng (UC06 Ngoại lệ 5b) và tự đồng bộ bù khi có mạng lại
    useEffect(() => {
        // Cập nhật trạng thái offline khi trình duyệt mất mạng
        const handleOffline = () => setIsOffline(true);
        // Cập nhật trạng thái online và đồng bộ bù toàn bộ đáp án/cờ khi có mạng trở lại
        const handleOnline = () => {
            // Tắt cảnh báo ngoại tuyến trên giao diện
            setIsOffline(false);
            // Đẩy đồng bộ bù các thay đổi đã thực hiện trong lúc mất mạng lên máy chủ
            void syncPendingOfflineDraft();
        };
        // Đăng ký sự kiện trên window
        window.addEventListener('offline', handleOffline);
        window.addEventListener('online', handleOnline);
        // Hủy đăng ký sự kiện khi unmount
        return () => {
            window.removeEventListener('offline', handleOffline);
            window.removeEventListener('online', handleOnline);
        };
    }, [syncPendingOfflineDraft]);

    // Nạp phiên làm bài hiện tại hoặc khởi tạo mới khi vào phòng thi
    // Tách sẵn hai trường nguyên thủy từ user để dependency của effect ổn định và sạch cảnh báo hook
    const userId = user?.id;
    const userTargetProfileId = user?.targetProfileId;

    useEffect(() => {
        // Biến cờ tránh cập nhật state sau khi component unmount
        let isMounted = true;

        // Hàm bất đồng bộ khởi tạo và khôi phục phòng thi
        async function bootstrapRoom() {
            // Bước 1: Kiểm tra payload nộp bài bị kẹt do hết phiên 401 ở lần trước (Ngoại lệ 9a)
            const pending = readPendingSubmit();
            if (pending && userId !== undefined && pending.userId === userId && pending.request?.attemptId) {
                try {
                    // Đánh dấu đang nộp lại bài
                    setIsSubmitting(true);
                    // Gọi API nộp lại bài
                    const submitRes = await diagnosticService.submitTest(pending.request);
                    // Xóa payload tạm khi nộp thành công
                    clearPendingSubmit();
                    // Đánh dấu đã nộp bài thành công để tránh syncTimer khi unmount
                    isSubmittedRef.current = true;
                    hasOfflineDirtyDraftRef.current = false;
                    // Xóa nháp của lượt đã nộp theo đúng userId
                    clearDiagnosticDraft(userId, pending.request.attemptId);
                    // Điều hướng thẳng sang trang kết quả báo cáo
                    if (submitRes.success && submitRes.data) {
                        navigate(`/diagnostic/results/${submitRes.data.attemptId}`, { replace: true });
                        return;
                    }
                } catch (err: unknown) {
                    // Chỉ giữ pending nếu vẫn lỗi 401; lỗi khác thì xóa tránh lặp vô hạn
                    if (!axios.isAxiosError(err) || err.response?.status !== 401) {
                        clearPendingSubmit();
                    }
                } finally {
                    // Tắt cờ nộp lại nếu component vẫn đang mounted
                    if (isMounted) setIsSubmitting(false);
                }
            }

            // Bước 2: Nếu học viên chưa thiết lập mục tiêu AIM -> yêu cầu chọn AIM trước
            if (userId !== undefined && !userTargetProfileId) {
                if (isMounted) {
                    setBlockState({
                        type: 'NO_TARGET',
                        message:
                            'Bạn cần thiết lập mốc điểm mục tiêu TOEIC (AIM) trước khi tham gia bài thi chẩn đoán.',
                    });
                    setIsLoading(false);
                }
                return;
            }

            // Bước 3: Kiểm tra phiên IN_PROGRESS để khôi phục hoặc tạo lượt thi mới
            try {
                // Dùng singleton promise tránh React StrictMode mount kép gọi /start 2 lần
                if (!inFlightRoomInit) {
                    inFlightRoomInit = (async () => {
                        // Thử lấy phiên đang dang dở từ Backend
                        const resumeRes = await diagnosticService.getActiveSession();
                        if (resumeRes.success && resumeRes.data) {
                            return resumeRes.data;
                        }
                        // Nếu chưa có phiên dở, gọi khởi tạo lượt thi chẩn đoán mới
                        const startRes = await diagnosticService.startDiagnostic({
                            targetProfileId: userTargetProfileId ?? undefined,
                        });
                        if (!startRes.success || !startRes.data) {
                            throw new Error(startRes.message || 'Không thể khởi tạo bài thi chẩn đoán.');
                        }
                        // Tải danh sách câu hỏi cho lượt vừa tạo
                        const examRes = await diagnosticService.getExamForAttempt(startRes.data.attemptId);
                        if (!examRes.success || !examRes.data) {
                            throw new Error(examRes.message || 'Không thể tải danh sách câu hỏi bài thi.');
                        }
                        return examRes.data;
                    })();
                }

                // Chờ kết quả nạp phòng thi
                const roomData = await inFlightRoomInit;
                // Bỏ qua nếu component đã unmount
                if (!isMounted) return;
                // Áp dữ liệu phòng thi và hợp nhất bản nháp vào state theo đúng userId hiện tại
                applyLoadedRoom(roomData, false, userId);
            } catch (err: unknown) {
                // Bỏ qua nếu component đã unmount
                if (!isMounted) return;
                // Hiển thị màn hình trạng thái tương ứng mã lỗi
                await applyErrorBlockState(err);
            } finally {
                // Giải phóng lock khởi tạo phòng thi
                inFlightRoomInit = null;
                // Kết thúc trạng thái loading
                if (isMounted) setIsLoading(false);
            }
        }

        // Kích hoạt quá trình nạp phòng thi
        void bootstrapRoom();
        // Trả trạng thái đã mount về false khi unmount
        return () => {
            isMounted = false;
        };
    }, [userId, userTargetProfileId, navigate, applyLoadedRoom, applyErrorBlockState]);

    // BR12: Lưu tự động đáp án, cờ, audio đã phát, vị trí màn hình và số giây còn lại vào localStorage
    useEffect(() => {
        // Cập nhật đồng bộ các ref phụ phục vụ thao tác lưu nhanh lúc ẩn tab/rời trang
        playedAudiosRef.current = playedAudios;
        currentStepIndexRef.current = currentStepIndex;
        // Chỉ lưu khi đã có thông tin lượt thi hợp lệ và bài thi chưa được nộp
        if (!test || isSubmittedRef.current) return;
        // Ghi toàn bộ trạng thái làm bài hiện tại vào nháp cô lập theo userId + attemptId
        writeDiagnosticDraft(userId, test.attemptId, {
            answers,
            flagged: Array.from(flagged),
            playedAudios: Array.from(playedAudios),
            currentStepIndex,
            secondsLeft: Math.max(0, Math.floor(remainingSecondsRef.current)),
        });
    }, [test, userId, answers, flagged, playedAudios, currentStepIndex]);

    // Đồng bộ định kỳ số giây còn lại lên server để ngưng đọng đồng hồ nếu crash/thoát ngang
    useEffect(() => {
        // Không gửi heartbeat khi chưa có bài thi, đang tạm dừng, đang mở modal dừng thi hoặc đang nộp bài
        if (
            !test ||
            isPaused ||
            isSubmitting ||
            isAutoSubmitting ||
            isExitModalOpen ||
            isSavingDraftOnExit ||
            isSubmittedRef.current
        ) {
            return;
        }

        // Cứ mỗi 5 giây gửi lại số giây còn lại mới nhất lên Backend
        const intervalId = window.setInterval(async () => {
            // Bỏ qua nếu trình duyệt đang rớt mạng hoặc lượt thi vừa hoàn tất nộp bài
            if (!navigator.onLine || isSubmittedRef.current) return;
            try {
                // Gửi yêu cầu đồng bộ đồng hồ lên Backend
                await diagnosticService.syncTimer({
                    attemptId: test.attemptId,
                    remainingSeconds: Math.max(0, Math.floor(remainingSecondsRef.current)),
                });
                // Xác nhận kết nối máy chủ thông suốt
                setIsOffline(false);
                // Nếu còn bản nháp dirty từ lúc rớt mạng trước đó thì đẩy đồng bộ bù luôn
                if (hasOfflineDirtyDraftRef.current) {
                    void syncPendingOfflineDraft();
                }
            } catch (err: unknown) {
                // Phân loại lỗi từ Axios/Backend để phát hiện mất kết nối tới máy chủ
                const parsed = parseApiError(err, '');
                // Nếu là lỗi mạng thì bật cảnh báo ngoại tuyến trên giao diện
                if (parsed.isNetworkError) {
                    setIsOffline(true);
                }
            }
        }, TIMER_SYNC_INTERVAL_MS);

        // Xóa interval khi tạm dừng, nộp bài hoặc unmount
        return () => window.clearInterval(intervalId);
    }, [test, isPaused, isSubmitting, isAutoSubmitting, isExitModalOpen, isSavingDraftOnExit, syncPendingOfflineDraft]);

    // Đồng bộ ngay lập tức khi học viên đóng tab, reload (F5), ẩn tab hoặc chuyển route trong SPA
    useEffect(() => {
        // Chỉ đăng ký khi đang có phiên thi hoạt động và chưa nộp bài
        if (!test || isSubmitting || isAutoSubmitting) return;

        // Hàm lưu nhanh đồng hồ cục bộ và gửi số giây hiện tại qua fetch keepalive
        const syncOnBrowserHideOrUnload = () => {
            // Bỏ qua nếu bài thi đã nộp hoặc không còn attemptId hiệu lực
            if (isSubmittedRef.current || !attemptIdRef.current) return;
            // Làm tròn số giây còn lại hiện tại về số nguyên không âm
            const safeSeconds = Math.max(0, Math.floor(remainingSecondsRef.current));
            // Lưu nhanh số giây còn lại mới nhất xuống localStorage phòng trường hợp rớt mạng lúc thoát
            writeDiagnosticDraft(userIdRef.current, attemptIdRef.current, {
                answers: answersRef.current,
                flagged: Array.from(flaggedRef.current),
                playedAudios: Array.from(playedAudiosRef.current),
                currentStepIndex: currentStepIndexRef.current,
                secondsLeft: safeSeconds,
            });
            // Gọi endpoint syncTimer bằng keepalive để giữ nguyên thời gian lúc rời đi
            diagnosticService.syncTimerOnExit({
                attemptId: attemptIdRef.current,
                remainingSeconds: safeSeconds,
            });
        };

        // Xử lý sự kiện ẩn tab / chuyển cửa sổ
        const handleVisibilityChange = () => {
            if (document.visibilityState === 'hidden') {
                syncOnBrowserHideOrUnload();
            }
        };

        // Lắng nghe cả visibilitychange và pagehide để phủ đủ cả desktop lẫn mobile browser
        document.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('pagehide', syncOnBrowserHideOrUnload);
        // Dọn dẹp listener và gửi thêm 1 nhịp sync timer khi điều hướng sang màn khác trong SPA
        return () => {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            window.removeEventListener('pagehide', syncOnBrowserHideOrUnload);
            // Chỉ đồng bộ timer khi rời route SPA nếu bài thi chưa được nộp thành công
            if (!isSubmittedRef.current && attemptIdRef.current) {
                void diagnosticService
                    .syncTimer({
                        attemptId: attemptIdRef.current,
                        remainingSeconds: Math.max(0, Math.floor(remainingSecondsRef.current)),
                    })
                    .catch(() => undefined);
            }
        };
    }, [test, isSubmitting, isAutoSubmitting]);

    // Lưu nháp từng câu hỏi tức thì lên Backend ngay khi học viên chọn đáp án hoặc gắn/bỏ cờ (BR12)
    const persistSingleDraft = useCallback(
        (orderNo: number, selectedOption: OptionKey | null, isFlagged: boolean) => {
            // Không đồng bộ khi chưa có dữ liệu đề thi hoặc bài đã nộp xong
            if (!test || isSubmittedRef.current) return;
            // Tìm câu hỏi tương ứng theo orderNo để lấy questionId chuẩn xác
            const targetQuestion = test.questions.find((q) => q.orderNo === orderNo);
            // Dừng nếu không tìm thấy câu hỏi tương ứng
            if (!targetQuestion) return;

            // Nếu trình duyệt đang offline thì đánh dấu dirty và bật cảnh báo để đồng bộ bù ngay khi có mạng lại
            if (!navigator.onLine) {
                hasOfflineDirtyDraftRef.current = true;
                setIsOffline(true);
                return;
            }

            // Gọi API PUT cập nhật nháp câu hỏi đơn lẻ lên cơ sở dữ liệu
            void diagnosticService
                .saveDraftAnswers({
                    attemptId: test.attemptId,
                    answers: [
                        {
                            questionId: targetQuestion.questionId,
                            selectedOption: selectedOption ?? '',
                            isFlagged,
                        },
                    ],
                })
                .then(() => {
                    // Xóa cảnh báo ngoại tuyến khi lưu nháp thành công
                    setIsOffline(false);
                })
                .catch((err: unknown) => {
                    // Kiểm tra xem lỗi phát sinh có phải do mất kết nối mạng không
                    const parsed = parseApiError(err, '');
                    // Nếu lỗi mạng thì đánh dấu dirty và bật banner offline để sync bù sau
                    if (parsed.isNetworkError) {
                        hasOfflineDirtyDraftRef.current = true;
                        setIsOffline(true);
                    }
                });
        },
        [test]
    );

    // Ghi nhận chọn đáp án cho một câu hỏi cụ thể (hỗ trợ cả câu đơn lẫn câu trong chùm)
    const handleSelectOption = useCallback(
        (orderNo: number, opt: OptionKey) => {
            // Khóa chọn khi đang tạm dừng hoặc đang nộp bài
            if (isInteractionLocked) return;
            // Tạo bản đồ đáp án mới dựa trên ref mới nhất để tránh stale state khi thao tác nhanh
            const nextAnswers: Record<number, OptionKey | null> = {
                ...answersRef.current,
                [orderNo]: opt,
            };
            // Cập nhật ref ngay lập tức trước khi setState
            answersRef.current = nextAnswers;
            // Cập nhật đáp án theo đúng orderNo vào state React
            setAnswers(nextAnswers);
            // Lưu nháp tức thì đáp án mới kèm trạng thái cờ hiện tại lên Backend
            persistSingleDraft(orderNo, opt, flaggedRef.current.has(orderNo));
        },
        [isInteractionLocked, persistSingleDraft]
    );

    // Bật hoặc tắt icon Flag đánh dấu cho một câu hỏi cụ thể
    const handleToggleFlag = useCallback(
        (orderNo: number) => {
            // Khóa thao tác khi đang tạm dừng hoặc đang nộp bài
            if (isInteractionLocked) return;
            // Tính trạng thái cờ đảo ngược hiện tại từ ref mới nhất
            const nextIsFlagged = !flaggedRef.current.has(orderNo);
            // Tạo Set mới và cập nhật trạng thái gắn cờ của câu hỏi tương ứng
            const nextFlagged = new Set(flaggedRef.current);
            if (nextIsFlagged) {
                nextFlagged.add(orderNo);
            } else {
                nextFlagged.delete(orderNo);
            }
            // Cập nhật ref cờ ngay lập tức để thao tác sync bù/saveDraft đọc được trạng thái mới nhất
            flaggedRef.current = nextFlagged;
            // Cập nhật Set cờ vào state React
            setFlagged(nextFlagged);
            // Lưu nháp tức thì trạng thái cờ mới kèm đáp án hiện tại lên Backend
            persistSingleDraft(orderNo, answersRef.current[orderNo] ?? null, nextIsFlagged);
        },
        [isInteractionLocked, persistSingleDraft]
    );

    // Xử lý khi bản ghi âm hiện tại phát xong: khóa audio đó và tự động chuyển sang trang/câu tiếp theo
    const handleAudioEnded = useCallback(() => {
        // Nếu có khóa audio ở bước hiện tại thì ghi nhận đã phát xong (BR13)
        if (currentAudioKey) {
            setPlayedAudios((prev) => {
                if (prev.has(currentAudioKey)) return prev;
                const next = new Set(prev);
                next.add(currentAudioKey);
                return next;
            });
        }
        // Reset focus cuộn câu cũ trước khi qua màn hình mới
        setFocusedOrderNo(null);
        // Tự động chuyển sang bước/câu tiếp theo nếu chưa phải màn cuối cùng
        setCurrentStepIndex((prev) => (prev < steps.length - 1 ? prev + 1 : prev));
    }, [currentAudioKey, steps.length]);

    // Chuyển về trang/chùm câu hỏi phía trước (chỉ cho phép khi không bị khóa chuyển câu phần Nghe)
    const handlePrevStep = useCallback(() => {
        // Chặn chuyển lùi khi đang tạm dừng hoặc đang chạy audio phần Nghe chưa hoàn thành
        if (isInteractionLocked || isListeningTransitionLocked) return;
        // Xóa focus cuộn câu cũ
        setFocusedOrderNo(null);
        // Lùi về step trước đó
        setCurrentStepIndex((prev) => Math.max(0, prev - 1));
    }, [isInteractionLocked, isListeningTransitionLocked]);

    // Chuyển sang trang/chùm câu hỏi kế tiếp (phần Đọc luôn cho nhảy thẳng không bắt điền hết đáp án)
    const handleNextStep = useCallback(() => {
        // Chặn chuyển tiến khi đang tạm dừng hoặc đang chạy audio phần Nghe chưa hoàn thành
        if (isInteractionLocked || isListeningTransitionLocked) return;
        // Xóa focus cuộn câu cũ
        setFocusedOrderNo(null);
        // Tiến tới step kế tiếp
        setCurrentStepIndex((prev) => Math.min(steps.length - 1, prev + 1));
    }, [isInteractionLocked, isListeningTransitionLocked, steps.length]);

    // Nhảy tới đúng màn hình chứa câu hỏi khi học viên click trên bảng Palette
    const handleSelectQuestionFromPalette = useCallback(
        (orderNo: number) => {
            // Khóa click Palette khi đang tạm dừng hoặc khi toàn bộ phần Nghe chưa chạy xong hết audio
            if (isInteractionLocked || !isListeningCompleted) return;
            // Tra stepIndex chứa câu hỏi orderNo tương ứng
            const targetStep = questionToStepMap.get(orderNo);
            // Nếu tìm thấy thì chuyển trang và đánh dấu câu cần cuộn tới
            if (targetStep !== undefined) {
                setCurrentStepIndex(targetStep);
                setFocusedOrderNo(orderNo);
            }
        },
        [isInteractionLocked, isListeningCompleted, questionToStepMap]
    );

    // Cập nhật số giây còn lại từ DiagnosticHeader vào ref
    const handleSecondsChange = useCallback((secs: number) => {
        remainingSecondsRef.current = secs;
    }, []);

    // Bật hoặc tắt trạng thái Tạm dừng đồng thời đồng bộ ngay số giây hiện tại lên Backend
    const handleTogglePause = useCallback(() => {
        // Không cho bật/tắt Pause khi đang nộp bài hoặc đang lưu nháp để thoát
        if (isSubmitting || isAutoSubmitting || isSavingDraftOnExit) return;
        // Nếu đang chuẩn bị tạm dừng hoặc tiếp tục -> gửi ngay remainingSeconds hiện tại về server
        if (test && navigator.onLine) {
            void diagnosticService
                .syncTimer({
                    attemptId: test.attemptId,
                    remainingSeconds: Math.max(0, Math.floor(remainingSecondsRef.current)),
                })
                .catch(() => {
                    // Giữ trải nghiệm tạm dừng mượt ngay cả khi mạng chập chờn
                });
        }
        // Đảo trạng thái isPaused trên giao diện
        setIsPaused((prev) => !prev);
    }, [test, isSubmitting, isAutoSubmitting, isSavingDraftOnExit]);

    // Mở hộp thoại xác nhận dừng thi (tạm đóng băng đồng hồ qua prop isLocked trên Header)
    const handleOpenExitModal = useCallback(() => {
        if (isSubmitting || isAutoSubmitting || isSavingDraftOnExit) return;
        setIsExitModalOpen(true);
    }, [isSubmitting, isAutoSubmitting, isSavingDraftOnExit]);

    // Đóng hộp thoại xác nhận để tiếp tục làm bài thi
    const handleCloseExitModal = useCallback(() => {
        if (isSavingDraftOnExit) return;
        setIsExitModalOpen(false);
    }, [isSavingDraftOnExit]);

    // Lưu nháp toàn bộ đáp án/cờ + đồng hồ xuống DB và localStorage rồi quay về Dashboard
    const handleConfirmSaveDraftAndExit = useCallback(async () => {
        if (!test || isSubmittedRef.current || isSavingDraftOnExit) return;

        setIsSavingDraftOnExit(true);
        const safeSeconds = Math.max(0, Math.floor(remainingSecondsRef.current));

        // Lưu tức thì bản nháp cục bộ theo userId + attemptId kèm mốc thời gian còn lại
        writeDiagnosticDraft(userIdRef.current, test.attemptId, {
            answers: answersRef.current,
            flagged: Array.from(flaggedRef.current),
            playedAudios: Array.from(playedAudiosRef.current),
            currentStepIndex: currentStepIndexRef.current,
            secondsLeft: safeSeconds,
        });

        // Đóng gói toàn bộ đáp án và cờ hiện tại để đồng bộ lên Backend
        const allDraftItems: SaveDiagnosticDraftItem[] = test.questions.map((q) => ({
            questionId: q.questionId,
            selectedOption: answersRef.current[q.orderNo] ?? '',
            isFlagged: flaggedRef.current.has(q.orderNo),
        }));

        try {
            await sendDraftInChunks(allDraftItems, DRAFT_SYNC_BATCH_SIZE, (batch) =>
                diagnosticService.saveDraftAnswers({
                    attemptId: test.attemptId,
                    answers: batch,
                })
            );
            await diagnosticService.syncTimer({
                attemptId: test.attemptId,
                remainingSeconds: safeSeconds,
            });
            hasOfflineDirtyDraftRef.current = false;
        } catch {
            // Đã bảo lưu trong localStorage nên bỏ qua lỗi mạng và cho phép thoát an toàn
        } finally {
            setIsSavingDraftOnExit(false);
            setIsExitModalOpen(false);
            navigate('/dashboard', { replace: true });
        }
    }, [test, isSavingDraftOnExit, navigate]);

    // Thực hiện nộp toàn bộ bài thi lên Backend chấm điểm 2 tầng và chuyển trang kết quả
    const submitExamPayload = useCallback(
        async (isTimeoutAuto: boolean) => {
            // Tránh gọi trùng khi bài thi chưa tải xong hoặc đang nộp dở
            if (!test || isSubmitting) return;

            // Xác định ID mục tiêu AIM hợp lệ gắn với lượt thi
            const resolvedTargetId = test.targetProfileId ?? user?.targetProfileId;
            if (!resolvedTargetId) {
                setSubmitError('Không xác định được mục tiêu điểm TOEIC (AIM) để chấm điểm bài thi.');
                setIsSubmitModalOpen(false);
                return;
            }

            // Đánh dấu trạng thái tự động thu bài nếu hết giờ
            if (isTimeoutAuto) {
                setIsAutoSubmitting(true);
            }
            // Bật spinner nộp bài và xóa lỗi cũ
            setIsSubmitting(true);
            setSubmitError('');

            // Tính số giây thực tế đã làm (loại trừ khoảng thời gian đã ngưng đọng khi crash/tạm dừng)
            const totalSecondsAllowed = (test.durationMinutes || 45) * 60;
            const elapsedSeconds = Math.max(1, totalSecondsAllowed - Math.floor(remainingSecondsRef.current));

            // Đóng gói danh sách câu trả lời kèm trạng thái isFlagged cho từng câu hỏi
            const formattedAnswers = test.questions.map((q) => {
                const selected = answers[q.orderNo];
                return {
                    questionId: q.questionId,
                    userAnswer: selected ? JSON.stringify({ selected }) : null,
                    isFlagged: flagged.has(q.orderNo),
                };
            });

            // Tạo request payload hoàn chỉnh
            const requestPayload: SubmitDiagnosticRequest = {
                attemptId: test.attemptId,
                targetProfileId: resolvedTargetId,
                durationSeconds: elapsedSeconds,
                answers: formattedAnswers,
            };

            // UC06 Ngoại lệ 9a: Lưu tạm payload để tự nộp lại nếu hết phiên 401
            if (user?.id) {
                writePendingSubmit({ userId: user.id, request: requestPayload });
            }

            try {
                // Gửi bài thi lên Backend
                const res = await diagnosticService.submitTest(requestPayload);
                // Xóa payload tạm khi thành công
                clearPendingSubmit();

                if (res.success && res.data) {
                    // Đánh dấu đã nộp thành công để cleanup unmount không gọi timer/sync gây 409
                    isSubmittedRef.current = true;
                    hasOfflineDirtyDraftRef.current = false;
                    // Xóa nháp bài làm sau khi chấm điểm hoàn tất theo đúng userId
                    clearDiagnosticDraft(userIdRef.current, test.attemptId);
                    // Chuyển sang trang Báo cáo kết quả UC07
                    navigate(`/diagnostic/results/${res.data.attemptId}`, { replace: true });
                } else {
                    // Hiển thị thông báo lỗi từ server
                    setSubmitError(res.message || 'Lỗi khi nộp bài.');
                    setIsSubmitModalOpen(false);
                    setIsAutoSubmitting(false);
                }
            } catch (err: unknown) {
                // Chỉ giữ pending khi gặp 401 hết phiên; các lỗi khác xóa tránh nộp nhầm lần sau
                if (!axios.isAxiosError(err) || err.response?.status !== 401) {
                    clearPendingSubmit();
                }
                const serverMsg = axios.isAxiosError(err)
                    ? (err.response?.data as { message?: string } | undefined)?.message
                    : undefined;
                setSubmitError(serverMsg || 'Đã xảy ra lỗi nộp bài. Vui lòng thử lại.');
                setIsSubmitModalOpen(false);
                setIsAutoSubmitting(false);
            } finally {
                // Tắt trạng thái đang gửi
                setIsSubmitting(false);
            }
        },
        [test, isSubmitting, user, answers, flagged, navigate]
    );

    // BR07: Cưỡng chế thu bài ngay lập tức khi đồng hồ chạm 00:00
    const handleTimeOut = useCallback(() => {
        // Đóng các modal phụ đang mở
        setIsSubmitModalOpen(false);
        setIsPaused(false);
        // Nộp bài tự động
        void submitExamPayload(true);
    }, [submitExamPayload]);

    // Khởi tạo một lượt thi chẩn đoán mới khi người dùng xác nhận "Làm lại bài thi"
    const handleConfirmRetake = useCallback(async () => {
        // Tránh bấm đúp khi đang khởi tạo lượt thi mới
        if (isRetaking) return;
        // Bật trạng thái loading cho nút làm lại
        setIsRetaking(true);
        // Xóa lỗi cũ nếu có
        setSubmitError('');

        try {
            // Gọi startDiagnostic kèm cờ forceRetake: true để bỏ qua chặn BR02
            const startRes = await diagnosticService.startDiagnostic({
                targetProfileId: user?.targetProfileId ?? undefined,
                forceRetake: true,
            });
            if (!startRes.success || !startRes.data) {
                throw new Error(startRes.message || 'Không thể khởi tạo lượt thi chẩn đoán mới.');
            }
            // Tải đề thi của lượt vừa tạo
            const examRes = await diagnosticService.getExamForAttempt(startRes.data.attemptId);
            if (!examRes.success || !examRes.data) {
                throw new Error(examRes.message || 'Không thể tải danh sách câu hỏi bài thi mới.');
            }
            // Đóng hộp thoại xác nhận làm lại
            setIsRetakeConfirmOpen(false);
            // Nạp phòng thi mới với nháp sạch hoàn toàn theo đúng userId hiện tại
            applyLoadedRoom(examRes.data, true, user?.id);
        } catch (err: unknown) {
            // Đóng modal xác nhận và hiển thị lỗi nếu không khởi tạo được
            setIsRetakeConfirmOpen(false);
            const data = axios.isAxiosError(err)
                ? (err.response?.data as { code?: string; message?: string } | undefined)
                : undefined;
            if (data?.code === 'DIAGNOSTIC_RETAKE_LOCKED_AFTER_REVIEW') {
                setBlockState((prev) =>
                    prev?.type === 'ALREADY_COMPLETED'
                        ? { ...prev, canRetake: false }
                        : prev
                );
            }
            setSubmitError(
                data?.message || 'Không thể bắt đầu lại bài thi chẩn đoán. Vui lòng thử lại.'
            );
        } finally {
            // Tắt trạng thái loading làm lại
            setIsRetaking(false);
        }
    }, [isRetaking, user, applyLoadedRoom]);

    // Trả toàn bộ state và handler ra cho trang DiagnosticRoomPage tiêu thụ
    return {
        test,
        steps,
        currentStep,
        currentStepIndex,
        focusedOrderNo,
        totalQuestions,
        answeredCount,
        activeQuestionOrderNos,
        answers,
        flagged,
        initialSeconds,
        isLoading,
        isSubmitting,
        isAutoSubmitting,
        isRetaking,
        isPaused,
        isPaletteCollapsed,
        isSubmitModalOpen,
        isRetakeConfirmOpen,
        isExitModalOpen,
        isSavingDraftOnExit,
        isOffline,
        blockState,
        submitError,
        hasStartedAudio,
        isCurrentAudioLocked,
        isListeningCompleted,
        isListeningTransitionLocked,
        isInteractionLocked,
        setIsPaletteCollapsed,
        setIsSubmitModalOpen,
        setIsRetakeConfirmOpen,
        setHasStartedAudio,
        handleSelectOption,
        handleToggleFlag,
        handleAudioEnded,
        handlePrevStep,
        handleNextStep,
        handleSelectQuestionFromPalette,
        handleSecondsChange,
        handleTogglePause,
        handleOpenExitModal,
        handleCloseExitModal,
        handleConfirmSaveDraftAndExit,
        submitExamPayload,
        handleTimeOut,
        handleConfirmRetake,
    };
}
