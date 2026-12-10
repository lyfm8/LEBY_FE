import type { LessonType } from '@/shared/types/commonTypes';

/**
 * Tạo đường dẫn phòng học chuẩn theo loại bài học:
 * - Bài thực hành (PRACTICE) -> Phòng luyện tập tức thì (`/modules/:moduleId/lessons/:lessonId/practice`)
 * - Bài giảng lý thuyết (VIDEO hoặc mặc định) -> Phòng học bài giảng Video (`/modules/:moduleId/lessons/:lessonId`)
 */
export function buildLessonRoutePath(
    moduleId: number,
    lessonId: number,
    lessonType?: LessonType | null
): string {
    if (lessonType === 'PRACTICE') {
        return `/modules/${moduleId}/lessons/${lessonId}/practice`;
    }
    return `/modules/${moduleId}/lessons/${lessonId}`;
}
