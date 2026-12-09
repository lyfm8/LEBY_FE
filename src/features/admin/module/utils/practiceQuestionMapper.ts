import type { QuestionDetail } from '@/features/admin/question/types';
import type { SectionType } from '@/shared/types/commonTypes';
import type {
  PracticeQuestionResponse,
  QuestionBankItem,
  QuestionDetailAbilityDto,
  QuestionDetailDto,
} from '../types';

/** Điểm số mặc định gán cho mỗi câu hỏi khi chọn/tạo mới vào bài học hoặc bài thi vượt ải. */
export const DEFAULT_PRACTICE_POINTS = 10;

interface BuildPracticeQuestionParams {
  questionId: number;
  questionName: string;
  questionSummary?: string | null;
  questionType?: string | null;
  partId: number | null;
  partName?: string | null;
  section?: SectionType | null;
  difficulty?: number | null;
  parentId?: number | null;
  parentName?: string | null;
  abilityNames?: string[];
  points?: number;
}

function buildPracticeQuestionItem(params: BuildPracticeQuestionParams): PracticeQuestionResponse {
  return {
    questionId: params.questionId,
    orderNo: 0,
    points: params.points ?? DEFAULT_PRACTICE_POINTS,
    questionName: params.questionName,
    questionSummary: params.questionSummary || '',
    questionType: params.questionType || 'SINGLE_CHOICE',
    partId: params.partId,
    partName: params.partName ?? null,
    section: params.section ?? null,
    difficulty: params.difficulty ?? 2,
    parentId: params.parentId ?? null,
    parentName: params.parentName ?? null,
    abilityNames: params.abilityNames ?? [],
  };
}

function extractAbilityNames(abilities?: QuestionDetailAbilityDto[]): string[] {
  if (!abilities || abilities.length === 0) return [];
  return abilities
    .map((ability) => ability.abilityName || ability.name || '')
    .filter((label) => label.length > 0);
}

/**
 * Chuẩn hóa một mục chọn từ Modal Ngân hàng câu hỏi (câu đơn hoặc chùm đã nạp chi tiết)
 * thành danh sách PracticeQuestionResponse kèm lọc trùng theo `seenIds`.
 */
export function mapBankItemToPracticeQuestions(
  item: QuestionBankItem,
  detail: QuestionDetailDto | null,
  seenIds: Set<number>
): PracticeQuestionResponse[] {
  if (item.isGroup) {
    const subList = detail?.items ?? detail?.subQuestions ?? [];
    const mapped: PracticeQuestionResponse[] = [];
    for (const sub of subList) {
      if (seenIds.has(sub.id)) continue;
      seenIds.add(sub.id);
      const subAbilityNames = extractAbilityNames(sub.abilities);
      mapped.push(
        buildPracticeQuestionItem({
          questionId: sub.id,
          questionName: sub.name,
          questionSummary: sub.text,
          questionType: detail?.type || item.type,
          partId: detail?.partId ?? item.partId,
          partName: detail?.partName ?? item.partName,
          section: detail?.section ?? item.section,
          difficulty: sub.difficulty ?? item.difficulty,
          parentId: item.id,
          parentName: item.name,
          abilityNames: subAbilityNames.length > 0 ? subAbilityNames : item.abilityNames,
        })
      );
    }
    return mapped;
  }

  if (seenIds.has(item.id)) return [];
  seenIds.add(item.id);
  return [
    buildPracticeQuestionItem({
      questionId: item.id,
      questionName: item.name,
      questionSummary: item.summary,
      questionType: item.type,
      partId: item.partId,
      partName: item.partName,
      section: item.section,
      difficulty: item.difficulty,
      abilityNames: item.abilityNames ?? [],
    }),
  ];
}

/**
 * Chuẩn hóa chi tiết câu hỏi từ `adminQuestionService.getById` (đơn hoặc chùm)
 * sang danh sách PracticeQuestionResponse để gắn trực tiếp vào Bài thi vượt ải.
 */
export function mapQuestionDetailToPracticeQuestions(
  detail: QuestionDetail
): PracticeQuestionResponse[] {
  const subItems = (detail.items ?? []).filter(
    (sub): sub is typeof sub & { id: number } => typeof sub.id === 'number' && sub.id > 0
  );

  if (subItems.length > 0) {
    return subItems.map((sub) =>
      buildPracticeQuestionItem({
        questionId: sub.id,
        questionName: sub.name,
        questionSummary: sub.text,
        questionType: detail.type,
        partId: detail.partId,
        partName: detail.partName,
        section: detail.section,
        difficulty: sub.difficulty,
        parentId: detail.id,
        parentName: detail.name,
        abilityNames: sub.abilities?.map((a) => a.abilityName).filter(Boolean) ?? [],
      })
    );
  }

  return [
    buildPracticeQuestionItem({
      questionId: detail.id,
      questionName: detail.name,
      questionSummary: detail.text,
      questionType: detail.type,
      partId: detail.partId,
      partName: detail.partName,
      section: detail.section,
      difficulty: detail.difficulty,
      abilityNames: detail.abilities?.map((a) => a.abilityName).filter(Boolean) ?? [],
    }),
  ];
}
