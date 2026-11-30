/**
 * Chia mảng đáp án nháp thành từng đợt hợp lệ (tránh vượt giới hạn payload của Backend)
 * và gửi tuần tự lên máy chủ. Bỏ qua an toàn nếu có lỗi mạng tạm thời vì nháp cục bộ đã được lưu.
 *
 * @param items Danh sách đáp án nháp cần đồng bộ
 * @param chunkSize Số phần tử tối đa mỗi lần gửi
 * @param sendChunk Hàm gọi API lưu nháp cho từng đợt
 */
export async function sendDraftInChunks<TItem>(
    items: TItem[],
    chunkSize: number,
    sendChunk: (chunk: TItem[]) => Promise<unknown>
): Promise<void> {
    if (items.length === 0) return;

    const safeChunkSize = Math.max(1, Math.floor(chunkSize));
    for (let idx = 0; idx < items.length; idx += safeChunkSize) {
        const chunk = items.slice(idx, idx + safeChunkSize);
        await sendChunk(chunk);
    }
}
