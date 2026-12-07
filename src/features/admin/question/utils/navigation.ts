export type QuestionCreateType = 'STANDALONE' | 'GROUP';

export interface BuildQuestionCreateUrlParams {
  type: QuestionCreateType;
  partId?: number | null;
  abilityId?: number | null;
  lessonId?: number | null;
  moduleTestModuleId?: number | null;
  returnUrl: string;
}

const DEFAULT_RETURN_URL = '/admin/questions';

/**
 * Kiểm tra và chuẩn hóa đường dẫn quay lại, chỉ cho phép điều hướng nội bộ trong khu vực /admin/.
 */
export function sanitizeAdminReturnUrl(rawUrl: string | null): string {
  if (!rawUrl) return DEFAULT_RETURN_URL;
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('/admin/') && trimmed !== '/admin') {
    return DEFAULT_RETURN_URL;
  }
  if (trimmed.startsWith('//')) {
    return DEFAULT_RETURN_URL;
  }
  return trimmed;
}

/**
 * Xây dựng URL điều hướng sang trang tạo câu hỏi đơn hoặc chùm của Ngân hàng câu hỏi,
 * luôn đính kèm ngữ cảnh partId, abilityId, lessonId/moduleTestModuleId và returnUrl.
 */
export function buildQuestionCreateUrl({
  type,
  partId,
  abilityId,
  lessonId,
  moduleTestModuleId,
  returnUrl,
}: BuildQuestionCreateUrlParams): string {
  const basePath =
    type === 'GROUP' ? '/admin/question-groups/new' : '/admin/questions/new';
  const params = new URLSearchParams();

  if (partId && partId > 0) {
    params.set('partId', String(partId));
  }
  if (abilityId && abilityId > 0) {
    params.set('abilityId', String(abilityId));
  }
  if (lessonId && lessonId > 0) {
    params.set('lessonId', String(lessonId));
  }
  if (moduleTestModuleId && moduleTestModuleId > 0) {
    params.set('moduleTestModuleId', String(moduleTestModuleId));
  }
  params.set('returnUrl', sanitizeAdminReturnUrl(returnUrl));

  return `${basePath}?${params.toString()}`;
}

/**
 * Gắn thêm một query param vào URL nội bộ sẵn có.
 */
export function appendQueryParamToUrl(
  url: string,
  key: string,
  value: string
): string {
  const [pathPart, queryPart] = url.split('?');
  const params = new URLSearchParams(queryPart ?? '');
  params.set(key, value);
  const queryString = params.toString();
  return queryString ? `${pathPart}?${queryString}` : pathPart;
}
