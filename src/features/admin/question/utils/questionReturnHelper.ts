import { adminModuleService } from '@/features/admin/module/services/adminModuleService';
import type { PracticeQuestionItemDto } from '@/features/admin/module/types';
import type { QuestionDetail } from '../types';
import { appendQueryParamToUrl } from './navigation';

const DEFAULT_PRACTICE_POINTS = 10;

interface CompleteQuestionCreateParams {
  createdDetail?: QuestionDetail | null;
  lessonId?: number | null;
  moduleTestModuleId?: number | null;
  returnUrl: string;
}

/**
 * Xử lý gắn câu hỏi vừa tạo vào ngữ cảnh nguồn (Lesson hoặc ModuleTest)
 * và trả về URL đích cần điều hướng sau khi lưu.
 */
export async function completeQuestionCreateReturn({
  createdDetail,
  lessonId,
  moduleTestModuleId,
  returnUrl,
}: CompleteQuestionCreateParams): Promise<string> {
  if (!createdDetail) {
    return returnUrl;
  }

  if (lessonId && lessonId > 0) {
    // Ưu tiên tách ID câu con nếu API trả về chùm câu hỏi (items không rỗng), không phụ thuộc tên field boolean isGroup/group
    const subQuestionIds = (createdDetail.items ?? [])
      .map((item) => item.id)
      .filter((itemId): itemId is number => typeof itemId === 'number' && itemId > 0);
    const newQuestionIds = subQuestionIds.length > 0 ? subQuestionIds : [createdDetail.id];

    const lessonRes = await adminModuleService.getLessonById(lessonId);
    const existingItems = lessonRes.data?.practiceQuestions ?? [];
    const existingIds = new Set(existingItems.map((item) => item.questionId));

    const mergedItems: PracticeQuestionItemDto[] = [
      ...existingItems.map((item, idx) => ({
        questionId: item.questionId,
        orderNo: idx + 1,
        points: item.points ?? DEFAULT_PRACTICE_POINTS,
      })),
      ...newQuestionIds
        .filter((qId) => !existingIds.has(qId))
        .map((qId, idx) => ({
          questionId: qId,
          orderNo: existingItems.length + idx + 1,
          points: DEFAULT_PRACTICE_POINTS,
        })),
    ];

    await adminModuleService.savePracticeQuestions(lessonId, mergedItems);
    return returnUrl;
  }

  if (moduleTestModuleId && moduleTestModuleId > 0) {
    return appendQueryParamToUrl(returnUrl, 'addedQuestionId', String(createdDetail.id));
  }

  return returnUrl;
}
