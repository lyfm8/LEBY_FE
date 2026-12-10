import React from 'react';
import { ChevronLeft } from 'lucide-react';
import { useExamWizard } from '../hooks/useExamWizard';
import { WizardStepper } from '../components/wizard/WizardStepper';
import { Step1_ExamInfo } from '../components/wizard/Step1_ExamInfo';
import { Step2_Questions } from '../components/wizard/Step2_Questions';
import { Step3_Review } from '../components/wizard/Step3_Review';
import '../admin-exam.css';

/**
 * Presentational Page Component: Tạo mới / Chỉnh sửa đề thi (Wizard 3 bước hoàn chỉnh).
 * Toàn bộ logic (state bước, nạp đề khi sửa, form info, auto select, checklist validation, lưu đề) được quản lý bởi useExamWizard.
 */
export const AdminExamCreatePage: React.FC = () => {
  const {
    isEditMode,
    editingExamStatus,
    isLoadingExam,
    loadError,
    isDirty,
    canSaveDraft,
    currentStep,
    setCurrentStep,
    testType,
    // Nhãn phân loại đề thi thử ETS (Luyện tập hoặc Đầu ra) lấy từ hook wizard
    examTag,
    // Hàm cập nhật phân loại đề thi thử ETS từ bước 1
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
  } = useExamWizard();

  if (isLoadingExam) {
    return (
      <div className="exam-page-container" style={{ textAlign: 'center', padding: '60px', color: '#64748B' }}>
        Đang tải thông tin chi tiết đề thi...
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="exam-page-container" style={{ textAlign: 'center', padding: '60px', color: '#DC2626' }}>
        {loadError}
        <div style={{ marginTop: '16px' }}>
          <button type="button" className="btn-outline-gray" onClick={handleNavigateBack}>
            Quay lại danh sách
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="exam-page-container">
      {/* Top Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <button
          type="button"
          onClick={handleNavigateBack}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            background: 'none',
            border: 'none',
            color: '#64748B',
            fontSize: '13px',
            cursor: 'pointer',
            padding: 0,
          }}
        >
          <ChevronLeft size={16} />
          <span>Quản lý đề thi</span>
        </button>
      </div>

      <div style={{ marginBottom: '24px' }}>
        <h1 className="admin-page-title exam-page-title">
          {isEditMode ? 'Chỉnh sửa đề thi' : 'Tạo đề thi mới'}
        </h1>
        <p className="admin-page-subtitle exam-page-subtitle">
          {isEditMode
            ? 'Cập nhật thông tin, cấu hình câu hỏi và lưu thay đổi cho bộ đề.'
            : 'Thiết lập thông tin, cấu hình câu hỏi và hoàn tất bộ đề.'}
        </p>
      </div>

      {/* Stepper 3 bước */}
      <WizardStepper currentStep={currentStep} onStepClick={setCurrentStep} />

      {/* Nội dung từng bước */}
      {currentStep === 1 && (
        <Step1_ExamInfo
          testType={testType}
          // Truyền nhãn phân loại đề thi thử hiện tại vào Bước 1
          examTag={examTag}
          title={title}
          description={description}
          durationMinutes={durationMinutes}
          totalQuestions={targetTotalQuestions}
          minDiagnosticQuestions={minDiagnosticQuestions}
          showSaveDraft={canSaveDraft}
          isDirty={isDirty}
          isSaving={isSaving}
          onTypeChange={handleTypeChange}
          // Truyền callback đổi nhãn PRACTICE/OUTPUT khi admin cấu hình FULL_MOCK_TEST
          onExamTagChange={setExamTag}
          onTitleChange={setTitle}
          onDescriptionChange={setDescription}
          onDurationChange={setDurationMinutes}
          onTotalQuestionsChange={setTargetTotalQuestions}
          onCancel={handleNavigateBack}
          onSaveDraft={handleSaveDraft}
          onNext={() => setCurrentStep(2)}
        />
      )}

      {currentStep === 2 && (
        <Step2_Questions
          testType={testType}
          targetTotalQuestions={targetTotalQuestions}
          selectedQuestions={selectedQuestions}
          availability={availability}
          validationResult={validationResult}
          showSaveDraft={canSaveDraft}
          isDirty={isDirty}
          isSaving={isSaving}
          onAddQuestion={handleAddQuestion}
          onAddQuestions={handleAddQuestions}
          onRemoveQuestion={handleRemoveQuestion}
          onRemoveQuestions={handleRemoveQuestions}
          onAutoSelect={handleAutoSelect}
          isAutoSelecting={isAutoSelecting}
          onBack={() => setCurrentStep(1)}
          onSaveDraft={handleSaveDraft}
          onNext={() => setCurrentStep(3)}
        />
      )}

      {currentStep === 3 && (
        <Step3_Review
          isEditMode={isEditMode}
          editingExamStatus={editingExamStatus}
          showSaveDraft={canSaveDraft}
          isDirty={isDirty}
          testType={testType}
          // Hiển thị nhãn phân loại PRACTICE/OUTPUT trong bước rà soát trước khi lưu
          examTag={examTag}
          title={title}
          description={description}
          durationMinutes={durationMinutes}
          selectedQuestions={selectedQuestions}
          validationResult={validationResult}
          onEditInfo={() => setCurrentStep(1)}
          onBack={() => setCurrentStep(2)}
          onSaveDraft={handleSaveDraft}
          onSaveOfficial={handleSaveOfficial}
          isSaving={isSaving}
        />
      )}
    </div>
  );
};
