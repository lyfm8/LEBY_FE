interface ExamExitDraftModalProps {
    // Trạng thái đóng/mở hộp thoại xác nhận dừng thi
    isOpen: boolean;
    // Trạng thái đang đồng bộ nháp lên máy chủ và bộ nhớ cục bộ
    isSaving: boolean;
    // Callback xác nhận lưu nháp và quay về trang trước
    onConfirmSaveDraft: () => void;
    // Callback huỷ thoát để tiếp tục làm bài thi
    onCancel: () => void;
}

/**
 * Hộp thoại xác nhận dừng thi và lưu nháp dùng chung cho 3 phòng thi tính giờ
 * (Diagnostic Test, Module Test, Full Mock Test Đề luyện tập & Đầu ra).
 */
export function ExamExitDraftModal({
    isOpen,
    isSaving,
    onConfirmSaveDraft,
    onCancel,
}: ExamExitDraftModalProps) {
    // Không render DOM khi hộp thoại đang đóng
    if (!isOpen) return null;

    return (
        <div className="diag-modal-backdrop" role="dialog" aria-modal="true">
            <div className="diag-modal-card">
                {/* Thông báo hướng dẫn thao tác Lưu nháp hoặc Huỷ ngắn gọn, không dùng icon */}
                <p className="diag-modal-card__desc is-exit-confirm">
                    Nhấn &ldquo;Lưu nháp&rdquo; để lưu lại các thay đổi hiện tại cho lần quay lại thi
                    tiếp theo. Nhấn &ldquo;Huỷ&rdquo; để tiếp tục thi.
                </p>

                <div className="diag-modal-actions">
                    <button
                        type="button"
                        className="diag-modal-btn is-cancel"
                        onClick={onCancel}
                        disabled={isSaving}
                    >
                        Huỷ
                    </button>
                    <button
                        type="button"
                        className="diag-modal-btn is-confirm"
                        onClick={onConfirmSaveDraft}
                        disabled={isSaving}
                    >
                        {isSaving ? 'Đang lưu...' : 'Lưu nháp'}
                    </button>
                </div>
            </div>
        </div>
    );
}
