/** Ký hiệu 4 phương án trả lời chuẩn TOEIC. */
export type OptionKey = 'A' | 'B' | 'C' | 'D';

/** Kỹ năng chính của phần thi TOEIC (Nghe hiểu hoặc Đọc hiểu). */
export type SectionType = 'LISTENING' | 'READING';

/** Nhãn phân loại riêng cho bộ đề thi thử ETS: luyện tập hay thi đầu ra mở khóa cuối lộ trình. */
export type ExamTag = 'PRACTICE' | 'OUTPUT';

/** Phân loại bài học trong một mô-đun (Bài giảng lý thuyết Video hoặc Bài tập thực hành). */
export type LessonType = 'VIDEO' | 'PRACTICE';

/** Vai trò người dùng trong hệ thống (khớp Enum ERole bên Backend). */
export type UserRole = 'STUDENT' | 'TEACHER' | 'ADMIN';

/** Mức đánh giá năng lực học viên theo từng Ability. */
export type AbilityStatus = 'WEAK' | 'DEVELOPING' | 'STABLE' | 'UNCERTAIN';

/** Thống kê năng lực con thuộc một Part TOEIC (dùng chung cho Diagnostic & Mock Exam Report). */
export interface PartAbilityBreakdown<TStatus extends string = AbilityStatus> {
    abilityId: number;
    abilityName: string;
    partNo: number;
    partName: string;
    correctCount: number;
    totalCount: number;
    accuracyPercent: number;
    status: TStatus;
}
