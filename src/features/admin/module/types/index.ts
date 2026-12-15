/**
 * @file Cấu trúc Types cho Quản lý Module & Lesson (Use Case A05).
 */

import type { LessonType, SectionType } from '@/shared/types/commonTypes';

export type ModuleType = 'THEORY' | 'PRACTICE' | 'EXAM';
export type StatusType = 'PUBLISHED' | 'DRAFT' | 'ARCHIVED';
export type QuestionStructureFilter = 'ALL' | 'STANDALONE' | 'GROUP';
export type { LessonType, SectionType };

export interface PracticeQuestionResponse {
  id?: number;
  questionId: number;
  orderNo: number;
  points: number;
  questionName: string;
  questionSummary: string;
  questionType: string;
  partId: number | null;
  partName: string | null;
  section: SectionType | null;
  difficulty: number | null;
  parentId: number | null;
  parentName: string | null;
  abilityNames: string[];
}

export interface PracticeQuestionItemDto {
  questionId: number;
  orderNo: number;
  points: number;
}

export interface SavePracticeQuestionsRequest {
  items: PracticeQuestionItemDto[];
}

export interface QuestionBankItem {
  id: number;
  name: string;
  summary: string;
  type: string;
  partId: number | null;
  partName: string | null;
  section: SectionType | null;
  difficulty: number | null;
  isGroup: boolean;
  itemCount: number;
  abilityNames: string[];
  mediaKinds: string[];
  // Thời điểm tạo câu hỏi (phục vụ sắp xếp mặc định câu mới nhất lên đầu)
  createdAt?: string;
  updatedAt?: string;
}

export interface QuestionBankFilterParams {
  page?: number;
  size?: number;
  keyword?: string;
  section?: SectionType;
  partId?: number;
  abilityId?: number;
  difficulty?: number;
  structureType?: QuestionStructureFilter;
}

export interface QuestionDetailAbilityDto {
  id?: number;
  name?: string;
  abilityId?: number;
  abilityName?: string;
}

export interface QuestionDetailSubItem {
  id: number;
  name: string;
  orderNo: number | null;
  text?: string | null;
  difficulty: number | null;
  abilities?: QuestionDetailAbilityDto[];
}

export interface QuestionDetailDto {
  id: number;
  name: string;
  type: string;
  partId: number | null;
  partName: string | null;
  section: SectionType | null;
  difficulty: number | null;
  text?: string | null;
  isGroup?: boolean;
  abilities?: QuestionDetailAbilityDto[];
  items?: QuestionDetailSubItem[];
  subQuestions?: QuestionDetailSubItem[];
}

export interface ModuleFilterParams {
  page?: number;
  pageSize?: number;
  keyword?: string;
  type?: ModuleType;
  status?: StatusType;
}

export interface LessonScriptDto {
  id?: number;
  orderNo: number;
  startTime: string;
  endTime: string;
  speaker?: string;
  contentEn: string;
  contentVi?: string;
}

export interface LessonResponse {
  id: number;
  title: string;
  orderNo: number;
  status: StatusType;
  lessonType: LessonType;
  durationSeconds: number;
  descriptions?: string | null;
  abilityId: number | null;
  abilityName: string | null;
  audioUrl?: string | null;
  videoUrl?: string | null;
  imageUrl?: string | null;
  isFree?: boolean;
  moduleId?: number;
  moduleTitle?: string;
  partId?: number | null;
  partName?: string | null;
  section?: SectionType | null;
  scripts?: LessonScriptDto[];
  practiceQuestions?: PracticeQuestionResponse[];
  practiceQuestionCount?: number;
}

export interface ModuleResponse {
  id: number;
  title: string;
  type: ModuleType;
  sequence: number;
  status: StatusType;
  defaultPassScore: number;
  requiredCompletionRate: number;
  descriptions?: string | null;
  partId: number | null;
  partName: string | null;
  abilityIds?: number[];
  abilityNames?: string[];
  totalLessons: number;
  lessons?: LessonResponse[];
}

export interface CreateModuleRequest {
  title: string;
  type: ModuleType;
  sequence?: number;
  status: StatusType;
  defaultPassScore: number;
  requiredCompletionRate: number;
  descriptions?: string;
  partId: number | null;
  abilityIds?: number[];
}

export interface UpdateModuleThresholdsRequest {
  defaultPassScore: number;
  requiredCompletionRate: number;
}

export interface CreateLessonRequest {
  title: string;
  orderNo?: number;
  status: StatusType;
  lessonType: LessonType;
  durationSeconds?: number;
  descriptions?: string;
  audioUrl?: string;
  videoUrl?: string;
  imageUrl?: string;
  abilityId: number | null;
  isFree?: boolean;
}

export interface SaveLessonScriptsRequest {
  scripts: LessonScriptDto[];
}

/**
 * Định nghĩa các chế độ hiển thị linh hoạt của vùng Editor bên phải (75%).
 */
export type EditorActiveView =
  | { type: 'MODULE_CREATE' }
  | { type: 'MODULE_EDIT'; moduleId: number }
  | { type: 'MODULE_CONFIGS' }
  | { type: 'LESSON_EDIT'; lessonId: number; moduleId: number }
  | { type: 'LESSON_CREATE'; moduleId: number }
  | { type: 'MODULE_TEST'; moduleId: number };
