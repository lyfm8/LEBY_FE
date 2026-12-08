import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useToast, useConfirm } from '@/core/ui';
import type { ExamDetail } from '../types';
import { adminExamService } from '../services/adminExamService';

/**
 * Custom hook quản lý logic chi tiết bộ đề thi và danh sách câu hỏi.
 * Hỗ trợ đọc ID từ cả path param (:id) lẫn query param (?id=...).
 */
export const useExamDetail = () => {
  const { id: paramId } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();

  const rawId = paramId ?? searchParams.get('id');
  const parsedId = rawId ? Number(rawId) : NaN;
  const examId = Number.isInteger(parsedId) && parsedId > 0 ? parsedId : null;

  // QUY TẮC PHÂN QUYỀN: Chỉ có ADMIN mới có quyền Kích hoạt / Lưu trữ đề thi
  const isAdmin = user?.role === 'ADMIN';

  const [exam, setExam] = useState<ExamDetail | null>(null);
  const [loading, setLoading] = useState<boolean>(examId !== null);
  const [selectedPartFilter, setSelectedPartFilter] = useState<number | 'ALL'>('ALL');
  const latestRequestRef = useRef<number>(0);

  /**
   * Tải dữ liệu chi tiết của đề thi theo ID hợp lệ.
   */
  const fetchExamDetail = useCallback(async () => {
    const requestId = ++latestRequestRef.current;

    if (examId === null) {
      setExam(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const res = await adminExamService.getById(examId);
      if (latestRequestRef.current !== requestId) return;
      setExam(res.data ?? null);
    } catch {
      if (latestRequestRef.current !== requestId) return;
      setExam(null);
      toast.error('Không thể tải chi tiết đề thi');
    } finally {
      if (latestRequestRef.current === requestId) {
        setLoading(false);
      }
    }
  }, [examId, toast]);

  useEffect(() => {
    setSelectedPartFilter('ALL');
    void fetchExamDetail();
    return () => {
      latestRequestRef.current += 1;
    };
  }, [fetchExamDetail]);

  // Điều hướng quay lại tương ứng theo URL gốc (chẩn đoán hoặc mock test)
  const isDiagnosticRoute = window.location.pathname.includes('/diagnostic-tests');
  const handleNavigateBack = useCallback(() => {
    navigate(isDiagnosticRoute ? '/admin/diagnostic-tests' : '/admin/exams');
  }, [navigate, isDiagnosticRoute]);

  /**
   * Kích hoạt đề thi sang trạng thái ACTIVE (Học viên có thể bắt đầu làm bài).
   */
  const handleActivate = useCallback(async () => {
    if (!exam) return;
    const isConfirmed = await confirm({
      title: 'Xác nhận kích hoạt đề thi',
      message: 'Nếu đây là đề thi chẩn đoán, đề thi đang kích hoạt trước đó sẽ tự động chuyển sang lưu trữ (Archive). Bạn có chắc chắn muốn kích hoạt đề thi này?',
      confirmText: 'Kích hoạt ngay',
      cancelText: 'Hủy',
    });

    if (!isConfirmed) return;

    try {
      await adminExamService.activate(exam.id);
      toast.success('Kích hoạt đề thi thành công');
      void fetchExamDetail();
    } catch (err: unknown) {
      const errorMsg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        (err as { message?: string })?.message ||
        'Kích hoạt thất bại';
      toast.error(errorMsg);
    }
  }, [exam, confirm, toast, fetchExamDetail]);

  /**
   * Chuyển trạng thái đề thi sang ARCHIVE (Đóng đề thi).
   */
  const handleArchive = useCallback(async () => {
    if (!exam) return;
    const isConfirmed = await confirm({
      title: 'Lưu trữ đề thi',
      message: 'Học viên sẽ không thể bắt đầu làm bài mới từ đề thi này. Bạn có chắc chắn muốn lưu trữ?',
      confirmText: 'Lưu trữ',
      cancelText: 'Hủy',
    });

    if (!isConfirmed) return;

    try {
      await adminExamService.archive(exam.id);
      toast.success('Lưu trữ đề thi thành công');
      void fetchExamDetail();
    } catch {
      toast.error('Thao tác thất bại');
    }
  }, [exam, confirm, toast, fetchExamDetail]);

  // Tối ưu lọc danh sách câu hỏi theo Part được chọn bằng useMemo
  const filteredQuestions = useMemo(() => {
    if (!exam) return [];
    if (selectedPartFilter === 'ALL') return exam.questions;
    return exam.questions.filter((q) => q.partNumber === selectedPartFilter);
  }, [exam, selectedPartFilter]);

  return {
    exam,
    loading,
    selectedPartFilter,
    setSelectedPartFilter,
    filteredQuestions,
    isAdmin,
    handleNavigateBack,
    handleActivate,
    handleArchive,
  };
};
