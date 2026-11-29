import type {
    OptionKey,
    SubmitDiagnosticRequest,
} from '../types/diagnosticTypes';

// Tiền tố khóa lưu nháp bài thi trong localStorage
const DRAFT_STORAGE_PREFIX = 'leby_diag_draft_';
// Khóa lưu tạm payload nộp bài khi phiên đăng nhập hết hạn 401
const PENDING_SUBMIT_KEY = 'leby_diag_pending_submit';
// Tập ký hiệu đáp án hợp lệ chuẩn TOEIC phục vụ chuẩn hóa và xác thực bản nháp
const VALID_OPTIONS: ReadonlySet<string> = new Set(['A', 'B', 'C', 'D']);

// Type guard xác thực chuỗi đầu vào có phải là một OptionKey hợp lệ (A/B/C/D) hay không
function isValidOptionKey(value: string): value is OptionKey {
    // Đối chiếu chính xác với tập bốn phương án chuẩn TOEIC
    return VALID_OPTIONS.has(value);
}

// Tạo khóa lưu trữ bản nháp cô lập theo từng học viên và lượt thi để tránh ghi đè chéo tài khoản
function buildDraftStorageKey(userId: number | null | undefined, attemptId: number): string {
    // Khi đã có userId hợp lệ, gắn kèm vào key theo chuẩn leby_diag_draft_u{userId}_a{attemptId}
    if (typeof userId === 'number' && Number.isFinite(userId) && userId > 0) {
        // Trả về khóa lưu trữ riêng cho từng user và attempt
        return `${DRAFT_STORAGE_PREFIX}u${userId}_a${attemptId}`;
    }
    // Fallback về khóa cũ khi chưa xác định được userId
    return `${DRAFT_STORAGE_PREFIX}${attemptId}`;
}

// Tạo khóa lưu trữ định dạng cũ theo attemptId để hỗ trợ đọc fallback và dọn dẹp sau migrate
function buildLegacyDraftStorageKey(attemptId: number): string {
    // Kết hợp tiền tố mặc định và attemptId
    return `${DRAFT_STORAGE_PREFIX}${attemptId}`;
}

/**
 * Trích xuất an toàn ký hiệu đáp án A/B/C/D từ chuỗi đơn hoặc chuỗi JSON lưu trong DB/localStorage.
 */
export function parseDiagnosticOptionKey(raw: unknown): OptionKey | null {
    // Bỏ qua ngay nếu đầu vào không phải chuỗi hợp lệ
    if (typeof raw !== 'string') return null;
    // Loại bỏ khoảng trắng dư thừa ở hai đầu chuỗi
    const trimmed = raw.trim();
    // Trả về null nếu chuỗi rỗng sau khi làm sạch
    if (!trimmed) return null;
    // Chuẩn hóa chữ in hoa để kiểm tra trường hợp ký tự đơn A/B/C/D
    const upper = trimmed.toUpperCase();
    // Nếu khớp trực tiếp A/B/C/D thì trả về ngay với kiểu OptionKey an toàn
    if (isValidOptionKey(upper)) return upper;
    // Nếu dữ liệu mang cấu trúc JSON (vd {"selected":"A"} hoặc {"key":"A"}) thì tiến hành giải mã
    if (trimmed.startsWith('{')) {
        // Bọc try/catch để tránh làm gãy luồng nếu chuỗi JSON bị hỏng cục bộ
        try {
            // Parse chuỗi JSON sang kiểu unknown để thu hẹp kiểu an toàn
            const parsed: unknown = JSON.parse(trimmed);
            // Xác thực parsed là một object khác null
            if (typeof parsed === 'object' && parsed !== null) {
                // Đọc ưu tiên trường selected nếu tồn tại và là chuỗi
                const selectedVal =
                    'selected' in parsed && typeof (parsed as { selected: unknown }).selected === 'string'
                        ? (parsed as { selected: string }).selected.trim().toUpperCase()
                        : null;
                // Trả về nếu trường selected chứa đáp án hợp lệ
                if (selectedVal && isValidOptionKey(selectedVal)) return selectedVal;
                // Fallback đọc trường key nếu tồn tại và là chuỗi
                const keyVal =
                    'key' in parsed && typeof (parsed as { key: unknown }).key === 'string'
                        ? (parsed as { key: string }).key.trim().toUpperCase()
                        : null;
                // Trả về nếu trường key chứa đáp án hợp lệ
                if (keyVal && isValidOptionKey(keyVal)) return keyVal;
            }
        } catch {
            // Trả về null nếu giải mã JSON thất bại
            return null;
        }
    }
    // Trả về null khi không khớp bất kỳ định dạng đáp án hợp lệ nào
    return null;
}

/** Cấu trúc dữ liệu nháp phòng thi được lưu real-time vào localStorage (BR12). */
export interface DiagnosticDraft {
    // Bản đồ đáp án theo số thứ tự câu hỏi (orderNo -> A/B/C/D)
    answers: Record<number, OptionKey | null>;
    // Danh sách số thứ tự các câu hỏi đang gắn cờ đánh dấu
    flagged: number[];
    // Danh sách khóa audio đã phát xong hết một lượt (BR13)
    playedAudios: string[];
    // Vị trí trang/chùm câu hỏi hiện tại để khôi phục đúng chỗ khi F5 reload
    currentStepIndex?: number;
    // Số giây làm bài còn lại được ghi nhận gần nhất để đồng bộ đồng hồ thận trọng khi khôi phục
    secondsLeft?: number;
}

/** Cấu trúc payload nộp bài chờ gửi lại sau khi đăng nhập lại (UC06 Ngoại lệ 9a). */
export interface PendingSubmitPayload {
    // ID học viên sở hữu lượt nộp bài
    userId: number;
    // Toàn bộ dữ liệu nộp bài cần gửi lại
    request: SubmitDiagnosticRequest;
}

// Làm sạch và chuẩn hóa object bản nháp đọc từ localStorage tránh dữ liệu sai kiểu gây lỗi runtime
function sanitizeDiagnosticDraft(parsed: unknown): DiagnosticDraft | null {
    // Chỉ chấp nhận giá trị đã parse là object khác null
    if (typeof parsed !== 'object' || parsed === null) return null;
    // Ép kiểu trung gian sang Partial để kiểm tra từng thuộc tính một cách an toàn
    const data = parsed as Partial<DiagnosticDraft>;
    // Khởi tạo map đáp án sạch với các key orderNo hợp lệ
    const safeAnswers: Record<number, OptionKey | null> = {};
    // Nếu có trường answers dạng object thì duyệt và lọc lại từng giá trị
    if (data.answers && typeof data.answers === 'object') {
        // Duyệt từng cặp [key, value] trong answers
        for (const [key, value] of Object.entries(data.answers)) {
            // Chuyển khóa chuỗi sang số thứ tự câu hỏi
            const orderNo = Number(key);
            // Chỉ giữ lại các orderNo nguyên dương hợp lệ
            if (Number.isFinite(orderNo) && orderNo > 0) {
                // Giữ null nếu bỏ chọn, ngược lại chuẩn hóa qua parseDiagnosticOptionKey
                safeAnswers[orderNo] = value === null ? null : parseDiagnosticOptionKey(value);
            }
        }
    }
    // Lọc danh sách số thứ tự câu gắn cờ hợp lệ
    const safeFlagged = Array.isArray(data.flagged)
        ? data.flagged.filter((item): item is number => typeof item === 'number' && item > 0)
        : [];
    // Lọc danh sách khóa audio đã phát xong hợp lệ
    const safePlayedAudios = Array.isArray(data.playedAudios)
        ? data.playedAudios.filter((item): item is string => typeof item === 'string')
        : [];
    // Trả về cấu trúc bản nháp hoàn chỉnh đã làm sạch kiểu dữ liệu
    return {
        answers: safeAnswers,
        flagged: safeFlagged,
        playedAudios: safePlayedAudios,
        currentStepIndex:
            typeof data.currentStepIndex === 'number' && data.currentStepIndex >= 0
                ? data.currentStepIndex
                : 0,
        secondsLeft:
            typeof data.secondsLeft === 'number' && data.secondsLeft >= 0
                ? data.secondsLeft
                : undefined,
    };
}

/**
 * Đọc bản nháp bài thi từ localStorage theo userId và attemptId (tự động migrate từ key cũ nếu có).
 */
export function readDiagnosticDraft(
    userId: number | null | undefined,
    attemptId: number
): DiagnosticDraft | null {
    // Thực hiện đọc và parse JSON an toàn để tránh crash nếu dữ liệu lưu trữ bị hỏng
    try {
        // Xác định khóa lưu trữ chính theo userId + attemptId
        const primaryKey = buildDraftStorageKey(userId, attemptId);
        // Lấy chuỗi JSON nháp từ localStorage theo khóa chính
        const rawPrimary = localStorage.getItem(primaryKey);
        // Nếu khóa chính đã có dữ liệu thì parse, làm sạch và trả về ngay
        if (rawPrimary) {
            // Parse chuỗi JSON sang đối tượng thô
            const parsed: unknown = JSON.parse(rawPrimary);
            // Trả về bản nháp đã được làm sạch kiểu dữ liệu
            return sanitizeDiagnosticDraft(parsed);
        }

        // Xác định khóa cũ chỉ theo attemptId để hỗ trợ khôi phục phiên dang dở trước nâng cấp
        const legacyKey = buildLegacyDraftStorageKey(attemptId);
        // Nếu khóa chính khác khóa cũ, thử tìm dữ liệu tồn đọng ở khóa cũ
        if (primaryKey !== legacyKey) {
            // Lấy chuỗi JSON nháp ở khóa cũ
            const rawLegacy = localStorage.getItem(legacyKey);
            // Nếu có dữ liệu ở khóa cũ thì migrate sang khóa mới 1 lần rồi dọn khóa cũ
            if (rawLegacy) {
                // Parse và làm sạch dữ liệu khóa cũ
                const parsedLegacy: unknown = JSON.parse(rawLegacy);
                const migratedDraft = sanitizeDiagnosticDraft(parsedLegacy);
                // Nếu dữ liệu hợp lệ, ghi sang khóa mới và xóa bỏ khóa cũ
                if (migratedDraft) {
                    // Lưu bản nháp sang khóa mới có gắn userId
                    localStorage.setItem(primaryKey, JSON.stringify(migratedDraft));
                    // Xóa khóa cũ sau khi migrate thành công để tránh đọc nhầm chéo tài khoản
                    localStorage.removeItem(legacyKey);
                    // Trả về bản nháp vừa migrate
                    return migratedDraft;
                }
            }
        }

        // Trả về null nếu chưa từng có bản nháp nào
        return null;
    } catch {
        // Trả về null nếu trình duyệt chặn storage hoặc JSON không hợp lệ
        return null;
    }
}

/**
 * Lưu bản nháp bài thi vào localStorage ngay khi học viên thay đổi đáp án, cờ, audio hoặc rời trang.
 */
export function writeDiagnosticDraft(
    userId: number | null | undefined,
    attemptId: number,
    draft: DiagnosticDraft
): void {
    // Bảo vệ thao tác ghi storage bằng try/catch phòng trường hợp đầy bộ nhớ trình duyệt
    try {
        // Chuyển object nháp thành JSON và ghi xuống localStorage theo khóa cô lập userId
        localStorage.setItem(buildDraftStorageKey(userId, attemptId), JSON.stringify(draft));
    } catch {
        // Bỏ qua lỗi ghi storage để không gián đoạn quá trình làm bài
    }
}

/**
 * Xóa bản nháp bài thi khỏi localStorage sau khi nộp bài thành công hoặc làm lại lượt mới.
 */
export function clearDiagnosticDraft(
    userId: number | null | undefined,
    attemptId: number
): void {
    // Dọn dẹp cả khóa mới theo userId lẫn khóa cũ theo attemptId nếu còn sót
    try {
        // Xóa item theo khóa mới gắn userId
        localStorage.removeItem(buildDraftStorageKey(userId, attemptId));
        // Xóa luôn khóa định dạng cũ (nếu có) để bảo đảm sạch dữ liệu
        localStorage.removeItem(buildLegacyDraftStorageKey(attemptId));
    } catch {
        // Không cần xử lý thêm khi xóa thất bại
    }
}

/**
 * Đọc payload nộp bài đang chờ xử lý sau khi đăng nhập lại.
 */
export function readPendingSubmit(): PendingSubmitPayload | null {
    // Đọc dữ liệu nộp bài tạm từ localStorage một cách an toàn
    try {
        // Lấy chuỗi JSON theo key pending submit
        const raw = localStorage.getItem(PENDING_SUBMIT_KEY);
        // Trả về null nếu không có giao dịch nộp bài chờ
        if (!raw) return null;
        // Parse JSON thành object PendingSubmitPayload
        return JSON.parse(raw) as PendingSubmitPayload;
    } catch {
        // Trả về null nếu dữ liệu bị lỗi định dạng
        return null;
    }
}

/**
 * Lưu tạm payload nộp bài trước khi gọi API để bảo toàn nếu hết hạn phiên 401 đúng lúc nộp.
 */
export function writePendingSubmit(payload: PendingSubmitPayload): void {
    // Ghi payload nộp bài tạm thời vào localStorage
    try {
        // Tuần tự hóa payload sang JSON trước khi lưu
        localStorage.setItem(PENDING_SUBMIT_KEY, JSON.stringify(payload));
    } catch {
        // Bỏ qua nếu bộ nhớ trình duyệt đầy
    }
}

/**
 * Xóa payload nộp bài tạm khi nộp thành công hoặc gặp lỗi không phải 401.
 */
export function clearPendingSubmit(): void {
    // Dọn key nộp bài tạm khỏi localStorage
    try {
        // Xóa bỏ dữ liệu chờ nộp bài
        localStorage.removeItem(PENDING_SUBMIT_KEY);
    } catch {
        // Không xử lý thêm
    }
}

/**
 * Kiểm tra có giao dịch nộp bài chẩn đoán chờ xử lý thuộc đúng tài khoản {@code userId} hay không.
 */
export function hasPendingDiagnosticSubmitForUser(userId: number): boolean {
    const pending = readPendingSubmit();
    return Boolean(pending && pending.userId === userId && pending.request?.attemptId);
}

export {
    resolveStepAudioKey,
    buildExamSteps,
    buildQuestionToStepMap,
    getListeningAudioKeys,
    checkAllListeningCompleted,
} from '../../../shared/exam/utils/examStepUtils';
