import { Outlet } from 'react-router-dom';
import { Header } from './Header';

/**
 * Layout dùng chung toàn cục cho các trang thuộc không gian học viên.
 * Cung cấp khung nền `.app-layout`, thanh điều hướng `<Header />` và vùng nội dung `<Outlet />`.
 */
export function StudentLayout() {
    return (
        <div className="app-layout">
            <Header />
            <Outlet />
        </div>
    );
}
