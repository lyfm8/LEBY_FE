import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useToast } from '@/core/ui';
import { extractApiErrorMessage } from '@/core/api/apiErrorUtils';
import { adminQuestionService } from '../services/adminQuestionService';
import { usePartAbilityOptions } from './usePartAbilityOptions';
import { sanitizeAdminReturnUrl } from '../utils/navigation';
import { completeQuestionCreateReturn } from '../utils/questionReturnHelper';
import type {
  CreateStandaloneQuestionPayload,
  QuestionExplanation,
  QuestionMediaItem,
  QuestionOption,
} from '../types';

function buildStandaloneSnapshot(params: {
  name: string;
  partId: number | undefined;
  abilityIds: number[];
  difficulty: number;
  text: string;
  options: QuestionOption[];
  correctKey: string;
  explanation: QuestionExplanation;
  medias: QuestionMediaItem[];
  descriptions: string;
}): string {
  return JSON.stringify({
    name: params.name.trim(),
    partId: params.partId ?? null,
    abilityIds: [...params.abilityIds].sort((a, b) => a - b),
    difficulty: params.difficulty,
    text: params.text.trim(),
    options: params.options.map((o) => ({ key: o.key, text: o.text })),
    correctKey: params.correctKey.toUpperCase(),
    explanation: params.explanation,
    mediaIds: params.medias.map((m) => m.mediaId),
    descriptions: params.descriptions.trim(),
  });
}

/**
 * Custom hook quản lý toàn bộ Form State và nghiệp vụ biên soạn Câu hỏi đơn (Standalone Question).
 * Phục vụ QuestionStandaloneEditorPage (Part 1, Part 2, Part 5).
 *
 * @param id ID của câu hỏi cần chỉnh sửa (nếu có)
 */
export function useStandaloneQuestionEditor(id?: string) {
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const toast = useToast();

  const initialPartIdParam = Number(searchParams.get('partId'));
  const initialAbilityIdParam = Number(searchParams.get('abilityId'));
  const lessonIdParam = Number(searchParams.get('lessonId'));
  const moduleTestModuleIdParam = Number(searchParams.get('moduleTestModuleId'));
  const returnUrl = sanitizeAdminReturnUrl(searchParams.get('returnUrl'));

  const hasValidInitialPart =
    !isEditMode && Number.isInteger(initialPartIdParam) && initialPartIdParam > 0;
  const hasValidInitialAbility =
    !isEditMode && Number.isInteger(initialAbilityIdParam) && initialAbilityIdParam > 0;

  // Form State
  const [name, setName] = useState<string>('');
  const [partId, setPartId] = useState<number | undefined>(
    hasValidInitialPart ? initialPartIdParam : undefined
  );
  const [abilityIds, setAbilityIds] = useState<number[]>(
    hasValidInitialAbility ? [initialAbilityIdParam] : []
  );
  const [difficulty, setDifficulty] = useState<number>(3);
  const [text, setText] = useState<string>('');
  const [options, setOptions] = useState<QuestionOption[]>([
    { key: 'A', text: '' },
    { key: 'B', text: '' },
    { key: 'C', text: '' },
    { key: 'D', text: '' },
  ]);
  const [correctKey, setCorrectKey] = useState<string>('A');
  const [explanation, setExplanation] = useState<QuestionExplanation>({
    transcript: '',
    translation: '',
    clue: '',
    analysis: '',
    vocabulary: [],
  });
  const [medias, setMedias] = useState<QuestionMediaItem[]>([]);
  const [descriptions, setDescriptions] = useState<string>('');

  // UI State
  const [isLoadingInitial, setIsLoadingInitial] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [initialSnapshot, setInitialSnapshot] = useState<string>(() =>
    buildStandaloneSnapshot({
      name: '',
      partId: hasValidInitialPart ? initialPartIdParam : undefined,
      abilityIds: hasValidInitialAbility ? [initialAbilityIdParam] : [],
      difficulty: 3,
      text: '',
      options: [
        { key: 'A', text: '' },
        { key: 'B', text: '' },
        { key: 'C', text: '' },
        { key: 'D', text: '' },
      ],
      correctKey: 'A',
      explanation: {
        transcript: '',
        translation: '',
        clue: '',
        analysis: '',
        vocabulary: [],
      },
      medias: [],
      descriptions: '',
    })
  );
  // Options Part & Ability
  const { parts, abilities, selectedPart, isLoadingParts, isLoadingAbilities } =
    usePartAbilityOptions(partId);

  // Tự động rút gọn còn 3 phương án A, B, C khi pre-fill Part 2 từ URL (chỉ chạy 1 lần lúc khởi tạo)
  const hasSyncedInitialPart2Ref = useRef<boolean>(false);
  useEffect(() => {
    if (
      !hasValidInitialPart ||
      hasSyncedInitialPart2Ref.current ||
      !selectedPart
    ) {
      return;
    }
    hasSyncedInitialPart2Ref.current = true;
    if (selectedPart.name.toLowerCase().includes('part 2')) {
      const trimmedOptions = options.length > 3 ? options.slice(0, 3) : options;
      const nextCorrectKey = correctKey.toUpperCase() === 'D' ? 'A' : correctKey;
      setOptions(trimmedOptions);
      setCorrectKey(nextCorrectKey);
      setInitialSnapshot(
        buildStandaloneSnapshot({
          name,
          partId,
          abilityIds,
          difficulty,
          text,
          options: trimmedOptions,
          correctKey: nextCorrectKey,
          explanation,
          medias,
          descriptions,
        })
      );
    }
  }, [hasValidInitialPart, selectedPart, options, correctKey, name, partId, abilityIds, difficulty, text, explanation, medias, descriptions]);

  // Load data khi ở chế độ Edit
  useEffect(() => {
    if (!id) return;
    let isMounted = true;
    setIsLoadingInitial(true);

    adminQuestionService
      .getById(Number(id))
      .then((res) => {
        if (isMounted && res.success && res.data) {
          const q = res.data;
          const loadedName = q.name || '';
          const loadedPartId = q.partId;
          const loadedDifficulty = q.difficulty || 3;
          const loadedText = q.text || '';
          const loadedOptions =
            q.options && q.options.length > 0
              ? q.options
              : [
                  { key: 'A', text: '' },
                  { key: 'B', text: '' },
                  { key: 'C', text: '' },
                  { key: 'D', text: '' },
                ];
          const loadedCorrectKey = q.correctKey || 'A';
          const loadedExplanation = q.explanation || {
            transcript: '',
            translation: '',
            clue: '',
            analysis: '',
            vocabulary: [],
          };
          const loadedMedias = q.medias || [];
          const loadedDescriptions = q.descriptions || '';
          const loadedAbilityIds = q.abilities ? q.abilities.map((a) => a.abilityId) : [];

          setName(loadedName);
          setPartId(loadedPartId);
          setDifficulty(loadedDifficulty);
          setText(loadedText);
          setOptions(loadedOptions);
          setCorrectKey(loadedCorrectKey);
          setExplanation(loadedExplanation);
          setMedias(loadedMedias);
          setDescriptions(loadedDescriptions);
          setAbilityIds(loadedAbilityIds);
          setInitialSnapshot(
            buildStandaloneSnapshot({
              name: loadedName,
              partId: loadedPartId,
              abilityIds: loadedAbilityIds,
              difficulty: loadedDifficulty,
              text: loadedText,
              options: loadedOptions,
              correctKey: loadedCorrectKey,
              explanation: loadedExplanation,
              medias: loadedMedias,
              descriptions: loadedDescriptions,
            })
          );
        }
      })
      .catch((err: unknown) => {
        if (isMounted) {
          toast.error(
            extractApiErrorMessage(err, 'Không thể tải dữ liệu câu hỏi để chỉnh sửa')
          );
        }
      })
      .finally(() => {
        if (isMounted) setIsLoadingInitial(false);
      });

    return () => {
      isMounted = false;
    };
  }, [id, toast]);

  /**
   * Validate dữ liệu form trước khi submit.
   */
  const validateForm = useCallback((): boolean => {
    if (!name.trim()) {
      toast.error('Vui lòng nhập tên gợi nhớ câu hỏi');
      return false;
    }
    if (!partId) {
      toast.error('Vui lòng chọn Phần thi (Part)');
      return false;
    }
    if (!abilityIds || abilityIds.length === 0) {
      toast.error('Vui lòng chọn ít nhất 1 kỹ năng năng lực (Ability)');
      return false;
    }
    const emptyOption = options.find((o) => !o.text.trim());
    if (emptyOption) {
      toast.error(`Phương án (${emptyOption.key}) chưa được nhập nội dung`);
      return false;
    }
    if (!options.some((o) => o.key.toUpperCase() === correctKey.toUpperCase())) {
      toast.error('Đáp án đúng được chọn không khớp với bất kỳ phương án nào');
      return false;
    }
    return true;
  }, [name, partId, abilityIds, options, correctKey, toast]);

  /**
   * Xử lý submit form tạo mới hoặc cập nhật câu hỏi đơn.
   */
  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!validateForm()) return;

      const payload: CreateStandaloneQuestionPayload = {
        name: name.trim(),
        partId: partId!,
        abilityIds,
        difficulty,
        text: text.trim(),
        options,
        correctKey: correctKey.toUpperCase(),
        explanation,
        medias,
        descriptions: descriptions.trim(),
      };

      setIsSaving(true);
      try {
        if (isEditMode) {
          await adminQuestionService.updateStandalone(Number(id), payload);
          toast.success('Cập nhật câu hỏi thành công!');
          navigate(returnUrl);
        } else {
          const res = await adminQuestionService.createStandalone(payload);
          const nextUrl = await completeQuestionCreateReturn({
            createdDetail: res.data,
            lessonId:
              Number.isInteger(lessonIdParam) && lessonIdParam > 0
                ? lessonIdParam
                : null,
            moduleTestModuleId:
              Number.isInteger(moduleTestModuleIdParam) && moduleTestModuleIdParam > 0
                ? moduleTestModuleIdParam
                : null,
            returnUrl,
          });
          if (Number.isInteger(lessonIdParam) && lessonIdParam > 0) {
            toast.success('Đã tạo câu hỏi và gắn vào bài học!');
          } else {
            toast.success('Tạo câu hỏi đơn thành công!');
          }
          navigate(nextUrl);
        }
      } catch (err: unknown) {
        toast.error(
          extractApiErrorMessage(err, 'Lưu câu hỏi thất bại, vui lòng kiểm tra lại dữ liệu')
        );
      } finally {
        setIsSaving(false);
      }
    },
    [
      validateForm,
      name,
      partId,
      abilityIds,
      difficulty,
      text,
      options,
      correctKey,
      explanation,
      medias,
      descriptions,
      isEditMode,
      id,
      navigate,
      lessonIdParam,
      moduleTestModuleIdParam,
      returnUrl,
      toast,
    ]
  );

  /**
   * Toggle chọn/bỏ chọn một Ability.
   */
  const handleToggleAbility = useCallback((abilityId: number) => {
    setAbilityIds((prev) =>
      prev.includes(abilityId) ? prev.filter((a) => a !== abilityId) : [...prev, abilityId]
    );
  }, []);

  // Pre-flight check trạng thái sẵn sàng
  const hasValidName = name.trim().length > 0;
  const hasValidOptions = options.length >= 3 && options.every((o) => o.text.trim().length > 0);
  const isReadyToSubmit = useMemo(
    () => hasValidName && !!partId && abilityIds.length > 0 && hasValidOptions,
    [hasValidName, partId, abilityIds.length, hasValidOptions]
  );

  const currentSnapshot = useMemo(
    () =>
      buildStandaloneSnapshot({
        name,
        partId,
        abilityIds,
        difficulty,
        text,
        options,
        correctKey,
        explanation,
        medias,
        descriptions,
      }),
    [name, partId, abilityIds, difficulty, text, options, correctKey, explanation, medias, descriptions]
  );

  const isDirty = !isLoadingInitial && currentSnapshot !== initialSnapshot;

  return {
    isEditMode,
    isDirty,
    name,
    setName,
    partId,
    setPartId,
    abilityIds,
    setAbilityIds,
    handleToggleAbility,
    difficulty,
    setDifficulty,
    text,
    setText,
    options,
    setOptions,
    correctKey,
    setCorrectKey,
    explanation,
    setExplanation,
    medias,
    setMedias,
    descriptions,
    setDescriptions,
    isLoadingInitial,
    isSaving,
    parts,
    abilities,
    selectedPart,
    isLoadingParts,
    isLoadingAbilities,
    hasValidName,
    hasValidOptions,
    isReadyToSubmit,
    handleSubmit,
    validateForm,
  };
}
