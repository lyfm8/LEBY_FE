import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useToast } from '@/core/ui';
import { extractApiErrorMessage } from '@/core/api/apiErrorUtils';
import { adminExamService } from '../services/adminExamService';
import {
  DEFAULT_EXAM_CONFIGS,
  buildDiagnosticMatrixSummary,
  getMinRequiredDiagnosticQuestions,
} from '../utils/matrixConstants';
import { validateExamBeforeSave } from '../utils/checklistValidation';
import type { ExamMatrixAvailability, ExamQuestionItem, ExamStatus, ExamTag, ExamType } from '../types';

function buildExamSnapshot(params: {
  testType: ExamType;
  examTag: ExamTag;
  title: string;
  description: string;
  durationMinutes: number;
  targetTotalQuestions: number;
  selectedQuestions: ExamQuestionItem[];
}): string {
  return JSON.stringify({
    testType: params.testType,
    examTag: params.testType === 'FULL_MOCK_TEST' ? params.examTag : 'PRACTICE',
    title: params.title.trim(),
    description: params.description.trim(),
    durationMinutes: params.durationMinutes,
    targetTotalQuestions: params.targetTotalQuestions,
    questionIds: params.selectedQuestions.map((q) => q.questionId),
  });
}

/**
 * Custom hook quản lý toàn bộ quy trình Tạo mới / Chỉnh sửa đề thi (Wizard 3 bước).
 * Hỗ trợ tự động nạp dữ liệu đề cũ khi mở từ nút "Sửa" (?id=...&edit=true).
 */
export function useExamWizard() {
  const { id: paramId } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();

  const rawId = paramId ?? searchParams.get('id');
  const parsedId = rawId ? Number(rawId) : NaN;
  const isEditMode = searchParams.get('edit') === 'true';
  const editingExamId = isEditMode && Number.isInteger(parsedId) && parsedId > 0 ? parsedId : null;

  // Quản lý bước hiện tại
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);

  // Trạng thái nạp đề thi cũ khi ở chế độ Chỉnh sửa
  const [isLoadingExam, setIsLoadingExam] = useState<boolean>(isEditMode);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editingExamStatus, setEditingExamStatus] = useState<ExamStatus | null>(null);

  // Form State
  const [testType, setTestType] = useState<ExamType>('FULL_MOCK_TEST');
  // Nhãn phân loại đề thi thử (PRACTICE: luyện tập, OUTPUT: thi đầu ra mở khóa sau lộ trình)
  const [examTag, setExamTag] = useState<ExamTag>('PRACTICE');
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [durationMinutes, setDurationMinutes] = useState<number>(
    DEFAULT_EXAM_CONFIGS.FULL_MOCK_TEST.durationMinutes
  );
  const [targetTotalQuestions, setTargetTotalQuestions] = useState<number>(
    DEFAULT_EXAM_CONFIGS.FULL_MOCK_TEST.totalQuestions
  );

  // Danh sách câu hỏi đã chọn
  const [selectedQuestions, setSelectedQuestions] = useState<ExamQuestionItem[]>([]);

  // Dữ liệu khả dụng từ Question Bank
  const [availability, setAvailability] = useState<ExamMatrixAvailability | null>(null);
  const [isAutoSelecting, setIsAutoSelecting] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [initialSnapshot, setInitialSnapshot] = useState<string>(() =>
    buildExamSnapshot({
      testType: 'FULL_MOCK_TEST',
      examTag: 'PRACTICE',
      title: '',
      description: '',
      durationMinutes: DEFAULT_EXAM_CONFIGS.FULL_MOCK_TEST.durationMinutes,
      targetTotalQuestions: DEFAULT_EXAM_CONFIGS.FULL_MOCK_TEST.totalQuestions,
      selectedQuestions: [],
    })
  );

  /**
   * Tải dữ liệu khả dụng từ Question Bank.
   */
  const fetchAvailability = useCallback(async () => {
    try {
      const res = await adminExamService.getMatrixAvailability();
      if (res.data) {
        setAvailability(res.data);
      }
    } catch {
      // Fallback
    }
  }, []);

  useEffect(() => {
    void fetchAvailability();
  }, [fetchAvailability]);

  /**
   * Nạp dữ liệu đề thi hiện có khi ở chế độ Chỉnh sửa (?id=...&edit=true).
   */
  useEffect(() => {
    if (!isEditMode) {
      setIsLoadingExam(false);
      setLoadError(null);
      return;
    }

    if (editingExamId === null) {
      setLoadError('Không tìm thấy đề thi yêu cầu.');
      setIsLoadingExam(false);
      return;
    }

    let isCancelled = false;
    setIsLoadingExam(true);
    setLoadError(null);

    const loadExamForEdit = async () => {
      try {
        const res = await adminExamService.getById(editingExamId);
        if (isCancelled) return;
        const data = res.data;
        if (!data) {
          setLoadError('Không tìm thấy đề thi yêu cầu.');
          return;
        }

        const resolvedType = data.testType;
        const resolvedTag = data.examTag ?? 'PRACTICE';
        const resolvedTitle = data.title ?? '';
        const resolvedDesc = data.description ?? '';
        const resolvedDuration = data.durationMinutes || DEFAULT_EXAM_CONFIGS[resolvedType].durationMinutes;
        const resolvedTotal =
          resolvedType === 'FULL_MOCK_TEST'
            ? DEFAULT_EXAM_CONFIGS.FULL_MOCK_TEST.totalQuestions
            : data.totalQuestions || DEFAULT_EXAM_CONFIGS.DIAGNOSTIC.totalQuestions;
        const resolvedQuestions = data.questions ?? [];

        setTestType(resolvedType);
        setExamTag(resolvedTag);
        setTitle(resolvedTitle);
        setDescription(resolvedDesc);
        setDurationMinutes(resolvedDuration);
        setTargetTotalQuestions(resolvedTotal);
        setSelectedQuestions(resolvedQuestions);
        setEditingExamStatus(data.examStatus ?? null);
        setInitialSnapshot(
          buildExamSnapshot({
            testType: resolvedType,
            examTag: resolvedTag,
            title: resolvedTitle,
            description: resolvedDesc,
            durationMinutes: resolvedDuration,
            targetTotalQuestions: resolvedTotal,
            selectedQuestions: resolvedQuestions,
          })
        );
      } catch {
        if (isCancelled) return;
        setLoadError('Không thể tải thông tin chi tiết đề thi.');
        toast.error('Không thể tải chi tiết đề thi');
      } finally {
        if (!isCancelled) {
          setIsLoadingExam(false);
        }
      }
    };

    void loadExamForEdit();
    return () => {
      isCancelled = true;
    };
  }, [isEditMode, editingExamId, toast]);

  /**
   * Đổi loại đề thi và áp dụng cấu hình mặc định tương ứng.
   */
  const handleTypeChange = useCallback((newType: ExamType) => {
    setTestType(newType);
    // Khi chuyển về đề chẩn đoán thì đặt lại examTag mặc định PRACTICE để dữ liệu luôn sạch
    if (newType === 'DIAGNOSTIC') {
      setExamTag('PRACTICE');
    }
    const config = DEFAULT_EXAM_CONFIGS[newType];
    setDurationMinutes(config.durationMinutes);
    setTargetTotalQuestions(config.totalQuestions);
  }, []);

  /**
   * Thêm câu hỏi (đơn hoặc nhiều câu con từ chùm) vào danh sách đã chọn, tránh trùng lặp.
   */
  const handleAddQuestion = useCallback((question: ExamQuestionItem) => {
    setSelectedQuestions((prev) =>
      prev.some((item) => item.questionId === question.questionId) ? prev : [...prev, question]
    );
  }, []);

  const handleAddQuestions = useCallback((questionsToAdd: ExamQuestionItem[]) => {
    if (questionsToAdd.length === 0) return;
    setSelectedQuestions((prev) => {
      const existing = new Set(prev.map((q) => q.questionId));
      const uniqueIncoming = questionsToAdd.filter((q) => !existing.has(q.questionId));
      return uniqueIncoming.length > 0 ? [...prev, ...uniqueIncoming] : prev;
    });
  }, []);

  /**
   * Xóa câu hỏi khỏi danh sách đã chọn.
   */
  const handleRemoveQuestion = useCallback((questionId: number) => {
    setSelectedQuestions((prev) => prev.filter((q) => q.questionId !== questionId));
  }, []);

  const handleRemoveQuestions = useCallback((questionIds: number[]) => {
    if (questionIds.length === 0) return;
    const removeSet = new Set(questionIds);
    setSelectedQuestions((prev) => prev.filter((q) => !removeSet.has(q.questionId)));
  }, []);

  const minDiagnosticQuestions = useMemo(
    () => getMinRequiredDiagnosticQuestions(availability?.abilities),
    [availability?.abilities]
  );

  /**
   * Tự động chọn câu hỏi ngẫu nhiên theo ma trận phân bổ.
   */
  const handleAutoSelect = useCallback(async () => {
    setIsAutoSelecting(true);
    try {
      const diagnosticSummary =
        testType === 'DIAGNOSTIC'
          ? buildDiagnosticMatrixSummary(availability?.abilities || [], targetTotalQuestions)
          : null;

      const res = await adminExamService.autoSelect({
        testType,
        totalQuestions:
          testType === 'DIAGNOSTIC'
            ? targetTotalQuestions
            : DEFAULT_EXAM_CONFIGS.FULL_MOCK_TEST.totalQuestions,
        customDistribution:
          diagnosticSummary && !diagnosticSummary.isBelowMinimum
            ? diagnosticSummary.partCounts
            : undefined,
      });

      if (res.data && res.data.questions) {
        setSelectedQuestions(res.data.questions);
        toast.success(`Đã tự động chọn thành công ${res.data.totalSelected} câu hỏi theo đúng ma trận!`);
      }
    } catch (err: unknown) {
      toast.error(
        extractApiErrorMessage(err, 'Không đủ câu hỏi trong ngân hàng để tự động chọn')
      );
    } finally {
      setIsAutoSelecting(false);
    }
  }, [testType, targetTotalQuestions, availability?.abilities, toast]);

  /**
   * Kết quả checklist kiểm tra thời gian thực.
   */
  const validationResult = useMemo(
    () =>
      validateExamBeforeSave({
        testType,
        title,
        durationMinutes,
        selectedQuestions,
        allDbAbilities: availability?.abilities || [],
        targetTotalQuestions,
      }),
    [testType, title, durationMinutes, selectedQuestions, availability?.abilities, targetTotalQuestions]
  );

  const isDiagnosticRoute = window.location.pathname.includes('/diagnostic-tests');
  const handleNavigateBack = useCallback(() => {
    navigate(isDiagnosticRoute ? '/admin/diagnostic-tests' : '/admin/exams');
  }, [isDiagnosticRoute, navigate]);

  const canSaveDraft = !isEditMode || editingExamStatus !== 'ACTIVE';

  /**
   * Lưu đề thi dưới dạng Bản nháp (DRAFT).
   */
  const handleSaveDraft = useCallback(async () => {
    if (!canSaveDraft) {
      return;
    }
    if (!title.trim()) {
      toast.warning('Vui lòng nhập tên bộ đề thi trước khi lưu nháp');
      return;
    }

    const payload = {
      title: title.trim(),
      description: description.trim(),
      testType,
      // Chỉ gửi examTag lựa chọn khi là FULL_MOCK_TEST, ngược lại mặc định PRACTICE
      examTag: testType === 'FULL_MOCK_TEST' ? examTag : 'PRACTICE',
      durationMinutes,
      questionIds: selectedQuestions.map((q) => q.questionId),
      isDraft: true,
    };

    setIsSaving(true);
    try {
      if (isEditMode && editingExamId !== null) {
        await adminExamService.update(editingExamId, payload);
        toast.success('Đã cập nhật bản nháp đề thi thành công');
      } else {
        await adminExamService.create(payload);
        toast.success('Đã lưu bản nháp đề thi thành công');
      }
      handleNavigateBack();
    } catch (err: unknown) {
      toast.error(extractApiErrorMessage(err, 'Lưu bản nháp thất bại'));
    } finally {
      setIsSaving(false);
    }
  }, [
    canSaveDraft,
    title,
    description,
    testType,
    examTag,
    durationMinutes,
    selectedQuestions,
    isEditMode,
    editingExamId,
    toast,
    handleNavigateBack,
  ]);

  /**
   * Lưu đề thi chính thức (Tạo mới -> ARCHIVE; Chỉnh sửa -> cập nhật và giữ trạng thái hợp lệ).
   */
  const handleSaveOfficial = useCallback(async () => {
    if (!validationResult.canSaveOfficial) {
      toast.warning('Vui lòng hoàn tất tất cả các tiêu chuẩn trong checklist trước khi lưu đề thi');
      return;
    }

    const payload = {
      title: title.trim(),
      description: description.trim(),
      testType,
      // Chỉ gửi examTag lựa chọn khi là FULL_MOCK_TEST, ngược lại mặc định PRACTICE
      examTag: testType === 'FULL_MOCK_TEST' ? examTag : 'PRACTICE',
      durationMinutes,
      questionIds: selectedQuestions.map((q) => q.questionId),
      isDraft: false,
    };

    setIsSaving(true);
    try {
      if (isEditMode && editingExamId !== null) {
        await adminExamService.update(editingExamId, payload);
        toast.success('Cập nhật đề thi thành công!');
      } else {
        await adminExamService.create(payload);
        toast.success('Tạo và lưu đề thi thành công! Đề thi đã ở trạng thái sẵn sàng để kích hoạt.');
      }
      handleNavigateBack();
    } catch (err: unknown) {
      toast.error(
        extractApiErrorMessage(err, isEditMode ? 'Không thể cập nhật đề thi' : 'Không thể tạo đề thi')
      );
    } finally {
      setIsSaving(false);
    }
  }, [
    validationResult.canSaveOfficial,
    title,
    description,
    testType,
    examTag,
    durationMinutes,
    selectedQuestions,
    isEditMode,
    editingExamId,
    toast,
    handleNavigateBack,
  ]);

  const currentSnapshot = useMemo(
    () =>
      buildExamSnapshot({
        testType,
        examTag,
        title,
        description,
        durationMinutes,
        targetTotalQuestions,
        selectedQuestions,
      }),
    [testType, examTag, title, description, durationMinutes, targetTotalQuestions, selectedQuestions]
  );

  const isDirty = !isLoadingExam && currentSnapshot !== initialSnapshot;

  return {
    isEditMode,
    editingExamStatus,
    isLoadingExam,
    loadError,
    isDirty,
    canSaveDraft,
    currentStep,
    setCurrentStep,
    testType,
    examTag,
    setExamTag,
    title,
    setTitle,
    description,
    setDescription,
    durationMinutes,
    setDurationMinutes,
    targetTotalQuestions,
    setTargetTotalQuestions,
    minDiagnosticQuestions,
    selectedQuestions,
    availability,
    isAutoSelecting,
    isSaving,
    validationResult,
    handleTypeChange,
    handleAddQuestion,
    handleAddQuestions,
    handleRemoveQuestion,
    handleRemoveQuestions,
    handleAutoSelect,
    handleSaveDraft,
    handleSaveOfficial,
    handleNavigateBack,
  };
}
