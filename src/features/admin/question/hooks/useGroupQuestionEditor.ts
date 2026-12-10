import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useToast } from '@/core/ui';
import { extractApiErrorMessage } from '@/core/api/apiErrorUtils';
import { adminQuestionService } from '../services/adminQuestionService';
import { usePartAbilityOptions } from './usePartAbilityOptions';
import { sanitizeAdminReturnUrl } from '../utils/navigation';
import { completeQuestionCreateReturn } from '../utils/questionReturnHelper';
import type {
  CreateQuestionGroupPayload,
  QuestionGroupItem,
  QuestionMediaItem,
} from '../types';

function buildGroupSnapshot(params: {
  name: string;
  partId: number | undefined;
  instruction: string;
  passage: string;
  transcript: string;
  translation: string;
  groupMedias: QuestionMediaItem[];
  descriptions: string;
  items: QuestionGroupItem[];
}): string {
  return JSON.stringify({
    name: params.name.trim(),
    partId: params.partId ?? null,
    instruction: params.instruction.trim(),
    passage: params.passage.trim(),
    transcript: params.transcript.trim(),
    translation: params.translation.trim(),
    groupMediaIds: params.groupMedias.map((m) => m.mediaId),
    descriptions: params.descriptions.trim(),
    items: params.items.map((it) => ({
      id: it.id ?? null,
      name: it.name.trim(),
      text: (it.text || '').trim(),
      options: it.options.map((o) => ({ key: o.key, text: o.text })),
      correctKey: it.correctKey.toUpperCase(),
      abilityIds: [...it.abilityIds].sort((a, b) => a - b),
      difficulty: it.difficulty,
      explanation: it.explanation || {},
    })),
  });
}

/**
 * Custom hook quản lý toàn bộ Form State và nghiệp vụ biên soạn Chùm câu hỏi (Question Group).
 * Phục vụ QuestionGroupEditorPage (Part 3, 4, 6, 7).
 *
 * @param id ID của chùm câu hỏi cần chỉnh sửa (nếu có)
 */
export function useGroupQuestionEditor(id?: string) {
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
  const defaultInitialAbilities =
    !isEditMode && Number.isInteger(initialAbilityIdParam) && initialAbilityIdParam > 0
      ? [initialAbilityIdParam]
      : [];

  // Group Parent State
  const [name, setName] = useState<string>('');
  const [partId, setPartId] = useState<number | undefined>(
    hasValidInitialPart ? initialPartIdParam : undefined
  );
  const [instruction, setInstruction] = useState<string>('');
  const [passage, setPassage] = useState<string>('');
  const [transcript, setTranscript] = useState<string>('');
  const [translation, setTranslation] = useState<string>('');
  const [groupMedias, setGroupMedias] = useState<QuestionMediaItem[]>([]);
  const [descriptions, setDescriptions] = useState<string>('');

  // Sub-questions items (2 đến 5 câu)
  const [items, setItems] = useState<QuestionGroupItem[]>([
    {
      name: 'Câu hỏi 1',
      text: '',
      options: [
        { key: 'A', text: '' },
        { key: 'B', text: '' },
        { key: 'C', text: '' },
        { key: 'D', text: '' },
      ],
      correctKey: 'A',
      abilityIds: defaultInitialAbilities,
      difficulty: 3,
      explanation: {},
    },
    {
      name: 'Câu hỏi 2',
      text: '',
      options: [
        { key: 'A', text: '' },
        { key: 'B', text: '' },
        { key: 'C', text: '' },
        { key: 'D', text: '' },
      ],
      correctKey: 'A',
      abilityIds: defaultInitialAbilities,
      difficulty: 3,
      explanation: {},
    },
  ]);

  // UI state
  const [expandedItemIndex, setExpandedItemIndex] = useState<number>(0);
  const [isLoadingInitial, setIsLoadingInitial] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [initialSnapshot, setInitialSnapshot] = useState<string>(() =>
    buildGroupSnapshot({
      name: '',
      partId: hasValidInitialPart ? initialPartIdParam : undefined,
      instruction: '',
      passage: '',
      transcript: '',
      translation: '',
      groupMedias: [],
      descriptions: '',
      items: [
        {
          name: 'Câu hỏi 1',
          text: '',
          options: [
            { key: 'A', text: '' },
            { key: 'B', text: '' },
            { key: 'C', text: '' },
            { key: 'D', text: '' },
          ],
          correctKey: 'A',
          abilityIds: defaultInitialAbilities,
          difficulty: 3,
          explanation: {},
        },
        {
          name: 'Câu hỏi 2',
          text: '',
          options: [
            { key: 'A', text: '' },
            { key: 'B', text: '' },
            { key: 'C', text: '' },
            { key: 'D', text: '' },
          ],
          correctKey: 'A',
          abilityIds: defaultInitialAbilities,
          difficulty: 3,
          explanation: {},
        },
      ],
    })
  );
  // Options Part & Ability
  const { parts, abilities, selectedPart, isLoadingParts, isLoadingAbilities } =
    usePartAbilityOptions(partId);

  // Nếu partId pre-fill từ URL không thuộc nhóm Part chùm (3, 4, 6, 7) thì reset để admin tự chọn đúng Part
  const hasValidatedInitialGroupPartRef = useRef<boolean>(false);
  useEffect(() => {
    if (
      !hasValidInitialPart ||
      hasValidatedInitialGroupPartRef.current ||
      parts.length === 0
    ) {
      return;
    }
    hasValidatedInitialGroupPartRef.current = true;
    const matched = parts.find((p) => p.id === initialPartIdParam);
    const isGroupPart =
      matched && [3, 4, 6, 7].some((no) => matched.name.includes(`Part ${no}`));
    if (!isGroupPart) {
      const clearedItems = items.map((it) => ({ ...it, abilityIds: [] }));
      setPartId(undefined);
      setItems(clearedItems);
      setInitialSnapshot(
        buildGroupSnapshot({
          name,
          partId: undefined,
          instruction,
          passage,
          transcript,
          translation,
          groupMedias,
          descriptions,
          items: clearedItems,
        })
      );
    }
  }, [hasValidInitialPart, initialPartIdParam, parts, items, name, instruction, passage, transcript, translation, groupMedias, descriptions]);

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
          const loadedInstruction = q.instruction || '';
          const loadedPassage = q.passage || '';
          const loadedDescriptions = q.descriptions || '';
          const loadedTranscript = q.explanation?.transcript || '';
          const loadedTranslation = q.explanation?.translation || '';
          const loadedGroupMedias = q.medias || [];
          const loadedItems: QuestionGroupItem[] =
            q.items && q.items.length > 0
              ? q.items.map((it) => ({
                  id: it.id,
                  name: it.name || '',
                  text: it.text || '',
                  options:
                    it.options && it.options.length > 0
                      ? it.options
                      : [
                          { key: 'A', text: '' },
                          { key: 'B', text: '' },
                          { key: 'C', text: '' },
                          { key: 'D', text: '' },
                        ],
                  correctKey: it.correctKey || 'A',
                  abilityIds: it.abilities?.map((a) => a.abilityId) || [],
                  difficulty: it.difficulty || 3,
                  explanation: it.explanation || {},
                }))
              : [];

          setName(loadedName);
          setPartId(loadedPartId);
          setInstruction(loadedInstruction);
          setPassage(loadedPassage);
          setDescriptions(loadedDescriptions);
          setTranscript(loadedTranscript);
          setTranslation(loadedTranslation);
          setGroupMedias(loadedGroupMedias);
          if (loadedItems.length > 0) {
            setItems(loadedItems);
          }
          setInitialSnapshot(
            buildGroupSnapshot({
              name: loadedName,
              partId: loadedPartId,
              instruction: loadedInstruction,
              passage: loadedPassage,
              transcript: loadedTranscript,
              translation: loadedTranslation,
              groupMedias: loadedGroupMedias,
              descriptions: loadedDescriptions,
              items: loadedItems,
            })
          );
        }
      })
      .catch((err: unknown) => {
        if (isMounted) {
          toast.error(extractApiErrorMessage(err, 'Không thể tải thông tin chùm câu hỏi'));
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
   * Đổi Part của chùm câu hỏi: reset abilityIds của các câu con và dọn dữ liệu lệch Section (Listening <-> Reading).
   */
  const handlePartChange = useCallback(
    (nextPartId: number | undefined) => {
      const prevSection = parts.find((p) => p.id === partId)?.sections;
      const nextSection = parts.find((p) => p.id === nextPartId)?.sections;

      setPartId(nextPartId);
      setItems((prev) => prev.map((item) => ({ ...item, abilityIds: [] })));

      if (prevSection && nextSection && prevSection !== nextSection) {
        if (nextSection === 'READING') {
          setGroupMedias((prev) => prev.filter((m) => m.kind !== 'AUDIO'));
          setTranscript('');
          setTranslation('');
        } else if (nextSection === 'LISTENING') {
          setPassage('');
        }
      }
    },
    [partId, parts]
  );

  /**
   * Thêm một câu hỏi con mới vào chùm (tối đa 5 câu).
   */
  const handleAddItem = useCallback(() => {
    setItems((prev) => {
      if (prev.length >= 5) return prev;
      const newIndex = prev.length + 1;
      return [
        ...prev,
        {
          name: `Câu hỏi ${newIndex}`,
          text: '',
          options: [
            { key: 'A', text: '' },
            { key: 'B', text: '' },
            { key: 'C', text: '' },
            { key: 'D', text: '' },
          ],
          correctKey: 'A',
          abilityIds: prev[0]?.abilityIds || [],
          difficulty: 3,
          explanation: {},
        },
      ];
    });
    setExpandedItemIndex((prev) => Math.min(prev + 1, 4));
  }, []);

  /**
   * Xóa một câu hỏi con khỏi chùm (giữ tối thiểu 2 câu).
   */
  const handleRemoveItem = useCallback(
    (index: number) => {
      if (items.length <= 2) {
        toast.error('Chùm câu hỏi phải có tối thiểu 2 câu hỏi con');
        return;
      }
      setItems((prev) => prev.filter((_, idx) => idx !== index));
      setExpandedItemIndex((prev) => Math.max(0, prev - 1));
    },
    [items.length, toast]
  );

  /**
   * Di chuyển vị trí câu hỏi con lên hoặc xuống.
   */
  const handleMoveItem = useCallback((index: number, direction: 'UP' | 'DOWN') => {
    setItems((prev) => {
      const targetIndex = direction === 'UP' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;

      const next = [...prev];
      const temp = next[index];
      next[index] = next[targetIndex];
      next[targetIndex] = temp;
      return next;
    });
    setExpandedItemIndex(direction === 'UP' ? index - 1 : index + 1);
  }, []);

  /**
   * Cập nhật một trường dữ liệu của câu hỏi con.
   */
  const handleUpdateItem = useCallback(
    <K extends keyof QuestionGroupItem>(
      index: number,
      field: K,
      value: QuestionGroupItem[K]
    ) => {
      setItems((prev) =>
        prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
      );
    },
    []
  );

  /**
   * Validate toàn bộ dữ liệu của chùm câu hỏi.
   */
  const validateForm = useCallback((): boolean => {
    if (!name.trim()) {
      toast.error('Vui lòng nhập tên cho chùm câu hỏi');
      return false;
    }
    if (!partId) {
      toast.error('Vui lòng chọn Phần thi (Part)');
      return false;
    }
    if (items.length < 2 || items.length > 5) {
      toast.error('Chùm câu hỏi phải có từ 2 đến 5 câu hỏi con');
      return false;
    }

    // Validate từng câu con
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it.name.trim()) {
        toast.error(`Câu hỏi con thứ ${i + 1} chưa có tên gợi nhớ`);
        setExpandedItemIndex(i);
        return false;
      }
      if (it.abilityIds.length === 0) {
        toast.error(`Câu hỏi con thứ ${i + 1} chưa được gán kỹ năng (Ability)`);
        setExpandedItemIndex(i);
        return false;
      }
      if (it.options.length < 3 || it.options.length > 4) {
        toast.error(`Câu hỏi con thứ ${i + 1} phải có từ 3 đến 4 phương án trả lời`);
        setExpandedItemIndex(i);
        return false;
      }
      if (!it.options.some((opt) => opt.key.toUpperCase() === it.correctKey.toUpperCase())) {
        toast.error(`Câu hỏi con thứ ${i + 1} chưa chọn đáp án đúng hợp lệ`);
        setExpandedItemIndex(i);
        return false;
      }
    }

    return true;
  }, [name, partId, items, toast]);

  /**
   * Xử lý submit form tạo mới hoặc cập nhật chùm câu hỏi.
   */
  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!validateForm()) return;

      const payload: CreateQuestionGroupPayload = {
        name: name.trim(),
        partId: partId!,
        instruction: instruction.trim(),
        passage: passage.trim(),
        transcript: transcript.trim(),
        translation: translation.trim(),
        descriptions: descriptions.trim(),
        medias: groupMedias.map((m, idx) => ({ mediaId: m.mediaId, orderNo: idx + 1 })),
        items: items.map((it, idx) => ({
          id: it.id,
          name: it.name.trim(),
          orderNo: idx + 1,
          text: it.text?.trim() || '',
          options: it.options,
          correctKey: it.correctKey.toUpperCase(),
          abilityIds: it.abilityIds,
          difficulty: it.difficulty,
          explanation: it.explanation,
        })),
      };

      setIsSaving(true);
      try {
        if (isEditMode) {
          await adminQuestionService.updateGroup(Number(id), payload);
          toast.success('Cập nhật chùm câu hỏi thành công!');
          navigate(returnUrl);
        } else {
          const res = await adminQuestionService.createGroup(payload);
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
            toast.success('Đã tạo chùm câu hỏi và gắn vào bài học!');
          } else {
            toast.success('Tạo chùm câu hỏi thành công!');
          }
          navigate(nextUrl);
        }
      } catch (err: unknown) {
        toast.error(extractApiErrorMessage(err, 'Lưu chùm câu hỏi thất bại, vui lòng kiểm tra lại'));
      } finally {
        setIsSaving(false);
      }
    },
    [
      validateForm,
      name,
      partId,
      instruction,
      passage,
      transcript,
      translation,
      descriptions,
      groupMedias,
      items,
      isEditMode,
      id,
      navigate,
      lessonIdParam,
      moduleTestModuleIdParam,
      returnUrl,
      toast,
    ]
  );

  const currentSnapshot = useMemo(
    () =>
      buildGroupSnapshot({
        name,
        partId,
        instruction,
        passage,
        transcript,
        translation,
        groupMedias,
        descriptions,
        items,
      }),
    [name, partId, instruction, passage, transcript, translation, groupMedias, descriptions, items]
  );

  const isDirty = !isLoadingInitial && currentSnapshot !== initialSnapshot;

  return {
    isEditMode,
    isDirty,
    name,
    setName,
    partId,
    setPartId,
    handlePartChange,
    instruction,
    setInstruction,
    passage,
    setPassage,
    transcript,
    setTranscript,
    translation,
    setTranslation,
    groupMedias,
    setGroupMedias,
    descriptions,
    setDescriptions,
    items,
    setItems,
    expandedItemIndex,
    setExpandedItemIndex,
    isLoadingInitial,
    isSaving,
    parts,
    abilities,
    selectedPart,
    isLoadingParts,
    isLoadingAbilities,
    handleAddItem,
    handleRemoveItem,
    handleMoveItem,
    handleUpdateItem,
    handleSubmit,
    validateForm,
  };
}
