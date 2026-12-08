import { Link } from 'react-router-dom';

import type { DashboardRecentActivity } from '../types/dashboardTypes';

// Kiểu props nhận vào của danh sách lịch sử hoạt động gần đây
interface RecentActivityCardProps {
    activities: DashboardRecentActivity[];
}


/**
 * Thẻ hiển thị Top hoạt động học tập và khảo thí gần đây nhất của học viên.
 * Cho phép bấm trực tiếp vào từng dòng để xem lại bài học hoặc kết quả thi.
 */
export function RecentActivityCard({ activities }: RecentActivityCardProps) {
    return (
        <section className="db-card db-card--activity">
            {/* Tiêu đề khối lịch sử hoạt động */}
            <h3 className="db-card__title">Hoạt động học tập gần đây</h3>

            {/* Xử lý trạng thái rỗng gọn gàng khi học viên chưa có nhật ký học tập */}
            {activities.length === 0 ? (
                <div className="db-empty-inline">
                    Chưa có hoạt động gần đây. Khi bạn xem bài giảng hoặc làm bài kiểm tra, lịch sử học tập sẽ tự
                    động hiển thị tại đây.
                </div>
            ) : (
                <div className="act-list">
                    {activities.map((act, index) => {
                        // Nội dung chung của 1 dòng hoạt động kèm huy hiệu số thứ tự (#1, #2...)
                        const rowBody = (
                            <>
                                <span className="act-item__index">#{index + 1}</span>
                                <div className="act-item__content">
                                    <h4 className="act-item__title">{act.title}</h4>
                                </div>
                            </>
                        );

                        // Nếu có đường dẫn đích -> render Link cho phép bấm xem lại ngay
                        if (act.targetUrl) {
                            return (
                                <Link key={act.id} to={act.targetUrl} className="act-item is-clickable">
                                    {rowBody}
                                </Link>
                            );
                        }

                        // Ngược lại chỉ hiển thị dạng thông tin tĩnh
                        return (
                            <div key={act.id} className="act-item">
                                {rowBody}
                            </div>
                        );
                    })}
                </div>
            )}
        </section>
    );
}
