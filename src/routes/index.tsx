import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AuthGuard from '@/core/auth/auth.guard';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { StudentLayout } from '@/features/header';
import LandingPage from '@/features/landing/LandingPage';
import LoginPage from '@/features/auth/pages/LoginPage';
import RegisterPage from '@/features/auth/pages/RegisterPage';
import OtpVerifyPage from '@/features/auth/pages/OtpVerifyPage';
import ForgotPasswordPage from '@/features/auth/pages/ForgotPasswordPage';

// 1. Onboarding & Diagnostic
import TargetSelectionPage from '@/features/target/pages/TargetSelectionPage';
import DiagnosticRoomPage from '@/features/diagnostic/pages/DiagnosticRoomPage';
import DiagnosticResultPage from '@/features/diagnostic/pages/DiagnosticResultPage';
import DiagnosticReviewPage from '@/features/diagnostic/pages/DiagnosticReviewPage';
// Nhập các màn hình thuộc luồng Thi thử TOEIC chuẩn ETS 200 câu & Báo cáo đầu ra (UC17 & UC18)
import MockExamListPage from '@/features/mock-exam/pages/MockExamListPage';
import MockExamRoomPage from '@/features/mock-exam/pages/MockExamRoomPage';
import MockExamReportPage from '@/features/mock-exam/pages/MockExamReportPage';
import MockExamReviewPage from '@/features/mock-exam/pages/MockExamReviewPage';

// 2. Dashboard & Learning Path
import DashboardPage from '@/features/dashboard/pages/DashboardPage';
import LearningPathPage from '@/features/roadmap/pages/LearningPathPage';
import ModuleDetailPage from '@/features/roadmap/pages/ModuleDetailPage';

// 3. Lesson Room & Practice
import LessonRoomPage from '@/features/lesson/pages/LessonRoomPage';
import { PracticeRoomPage } from '@/features/practice/pages/PracticeRoomPage';

// 4. Module Test & Review
import ModuleTestRoomPage from '@/features/module-test/pages/ModuleTestRoomPage';
import ModuleTestReviewPage from '@/features/module-test/pages/ModuleTestReviewPage';
import ModuleTestResultPage from '@/features/module-test/pages/ModuleTestResultPage';

// 5. User Profile
import ProfilePage from '@/features/profile/pages/ProfilePage';

// 6. Admin
import { AdminDashboardPage } from '@/features/admin/dashboard/pages/AdminDashboardPage';
import { AdminUserPage } from '@/features/admin/user/pages/AdminUserPage';
import { AdminUserDetailPage } from '@/features/admin/user/pages/AdminUserDetailPage';
import { AdminPartPage } from '@/features/admin/part/pages/AdminPartPage';
import {
    AdminQuestionPage,
    QuestionStandaloneEditorPage,
    QuestionGroupEditorPage,
} from '@/features/admin/question';
import { AdminModulePage } from '@/features/admin/module/pages/AdminModulePage';
import { AdminModuleTestPage } from '@/features/admin/module-test/pages/AdminModuleTestPage';
import { AdminTargetPage } from '@/features/admin/target/pages/AdminTargetPage';
import { AdminThresholdPage } from '@/features/admin/threshold/pages/AdminThresholdPage';
import { AdminDiagnosticTestPage } from '@/features/admin/diagnostic-test/pages/AdminDiagnosticTestPage';
import { AdminLayout } from '@/features/admin/layout/AdminLayout';

/**
 * Điều hướng trang mặc định của cổng quản trị theo vai trò:
 * - ADMIN: vào AdminDashboardPage
 * - TEACHER: chuyển thẳng sang trang Quản lý Mô-đun & Bài học (không có quyền xem Dashboard tổng quan)
 */
function AdminIndexRoute() {
    const { user } = useAuth();
    if (user?.role === 'TEACHER') {
        return <Navigate to="/admin/modules" replace />;
    }
    return (
        <AuthGuard requireAuth={true} allowedRoles={['ADMIN']}>
            <AdminDashboardPage />
        </AuthGuard>
    );
}

/**
 * Cấu trúc routes của ứng dụng LEBY TOEIC Adaptive Learning.
 */
function AppRoutes() {
    return (
        <BrowserRouter>
            <Routes>
                {/* ── PUBLIC: Landing & Auth (UC01, UC02, UC04) ──────────────── */}
                <Route path="/" element={<LandingPage />} />
                <Route path="/landing" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/verify-otp" element={<OtpVerifyPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />

                {/* ── PROTECTED: Không gian học viên dùng chung Header toàn cục ── */}
                <Route
                    element={
                        <AuthGuard requireAuth={true} allowedRoles={['STUDENT', 'TEACHER', 'ADMIN']}>
                            <StudentLayout />
                        </AuthGuard>
                    }
                >
                    {/* Trang chủ học tập & Lộ trình */}
                    <Route path="/dashboard" element={<DashboardPage />} />
                    <Route path="/home" element={<DashboardPage />} />
                    <Route path="/learning-path" element={<LearningPathPage />} />
                    <Route path="/modules/:moduleId" element={<ModuleDetailPage />} />

                    {/* Kết quả chẩn đoán (UC07) */}
                    <Route path="/diagnostic/results/:attemptId" element={<DiagnosticResultPage />} />
                    <Route path="/diagnostic/results" element={<DiagnosticResultPage />} />

                    {/* Sảnh thi thử ETS 200 câu & Báo cáo đầu ra (UC17 - UC18) */}
                    <Route path="/mock-exam" element={<MockExamListPage />} />
                    <Route path="/mock-exam/report" element={<MockExamReportPage />} />
                    <Route path="/mock-exam/report/:attemptId" element={<MockExamReportPage />} />
                    <Route path="/mock-exam/results/:attemptId" element={<MockExamReportPage />} />

                    {/* Kết quả bài thi vượt ải mô-đun (UC14) */}
                    <Route path="/modules/:moduleId/test/result/:attemptId" element={<ModuleTestResultPage />} />
                    <Route path="/modules/:moduleId/test/result" element={<ModuleTestResultPage />} />

                    {/* Trang cá nhân & Năng lực */}
                    <Route path="/profile" element={<ProfilePage />} />
                </Route>

                {/* ── PROTECTED: Các màn hình toàn màn hình (Onboarding, Phòng học, Thi trực tuyến, Xem lại) ── */}
                <Route
                    path="/target-selection"
                    element={
                        <AuthGuard requireAuth={true} allowedRoles={['STUDENT', 'TEACHER', 'ADMIN']}>
                            <TargetSelectionPage />
                        </AuthGuard>
                    }
                />
                <Route
                    path="/onboarding/target"
                    element={
                        <AuthGuard requireAuth={true} allowedRoles={['STUDENT', 'TEACHER', 'ADMIN']}>
                            <TargetSelectionPage />
                        </AuthGuard>
                    }
                />
                <Route
                    path="/diagnostic/room"
                    element={
                        <AuthGuard requireAuth={true} allowedRoles={['STUDENT', 'TEACHER', 'ADMIN']}>
                            <DiagnosticRoomPage />
                        </AuthGuard>
                    }
                />
                <Route
                    path="/diagnostic/review/:attemptId"
                    element={
                        <AuthGuard requireAuth={true} allowedRoles={['STUDENT', 'TEACHER', 'ADMIN']}>
                            <DiagnosticReviewPage />
                        </AuthGuard>
                    }
                />
                <Route
                    path="/mock-exam/room"
                    element={
                        <AuthGuard requireAuth={true} allowedRoles={['STUDENT', 'TEACHER', 'ADMIN']}>
                            <MockExamRoomPage />
                        </AuthGuard>
                    }
                />
                <Route
                    path="/mock-exam/room/:attemptId"
                    element={
                        <AuthGuard requireAuth={true} allowedRoles={['STUDENT', 'TEACHER', 'ADMIN']}>
                            <MockExamRoomPage />
                        </AuthGuard>
                    }
                />
                <Route
                    path="/mock-exam/review/:attemptId"
                    element={
                        <AuthGuard requireAuth={true} allowedRoles={['STUDENT', 'TEACHER', 'ADMIN']}>
                            <MockExamReviewPage />
                        </AuthGuard>
                    }
                />
                <Route
                    path="/modules/:moduleId/lessons/:lessonId"
                    element={
                        <AuthGuard requireAuth={true} allowedRoles={['STUDENT', 'TEACHER', 'ADMIN']}>
                            <LessonRoomPage />
                        </AuthGuard>
                    }
                />
                <Route
                    path="/modules/:moduleId/lessons/:lessonId/practice"
                    element={
                        <AuthGuard requireAuth={true} allowedRoles={['STUDENT', 'TEACHER', 'ADMIN']}>
                            <PracticeRoomPage />
                        </AuthGuard>
                    }
                />
                <Route
                    path="/lessons/:lessonId/practice"
                    element={
                        <AuthGuard requireAuth={true} allowedRoles={['STUDENT', 'TEACHER', 'ADMIN']}>
                            <PracticeRoomPage />
                        </AuthGuard>
                    }
                />
                <Route
                    path="/modules/:moduleId/test"
                    element={
                        <AuthGuard requireAuth={true} allowedRoles={['STUDENT', 'TEACHER', 'ADMIN']}>
                            <ModuleTestRoomPage />
                        </AuthGuard>
                    }
                />
                <Route
                    path="/modules/:moduleId/test/review/:attemptId"
                    element={
                        <AuthGuard requireAuth={true} allowedRoles={['STUDENT', 'TEACHER', 'ADMIN']}>
                            <ModuleTestReviewPage />
                        </AuthGuard>
                    }
                />

                {/* ── PROTECTED: Hệ thống Quản trị (Admin & Teacher) ────────────── */}
                <Route
                    path="/admin"
                    element={
                        <AuthGuard requireAuth={true} allowedRoles={['ADMIN', 'TEACHER']}>
                            <AdminLayout />
                        </AuthGuard>
                    }
                >
                    <Route index element={<AdminIndexRoute />} />
                    <Route
                        path="users"
                        element={
                            <AuthGuard requireAuth={true} allowedRoles={['ADMIN']}>
                                <AdminUserPage />
                            </AuthGuard>
                        }
                    />
                    <Route
                        path="users/:id"
                        element={
                            <AuthGuard requireAuth={true} allowedRoles={['ADMIN']}>
                                <AdminUserDetailPage />
                            </AuthGuard>
                        }
                    />
                    <Route path="parts" element={<AdminPartPage />} />
                    <Route path="questions" element={<AdminQuestionPage />} />
                    <Route path="questions/new" element={<QuestionStandaloneEditorPage />} />
                    <Route path="questions/:id/edit" element={<QuestionStandaloneEditorPage />} />
                    <Route path="question-groups/new" element={<QuestionGroupEditorPage />} />
                    <Route path="question-groups/:id/edit" element={<QuestionGroupEditorPage />} />
                    <Route path="modules" element={<AdminModulePage />} />
                    <Route path="module-tests" element={<AdminModuleTestPage />} />
                    <Route path="targets" element={<AdminTargetPage />} />
                    <Route path="thresholds" element={<AdminThresholdPage />} />
                    <Route path="diagnostic-tests" element={<AdminDiagnosticTestPage />} />
                </Route>

                {/* ── FALLBACK ────────────────────────────────────────────────── */}
                <Route
                    path="/unauthorized"
                    element={
                        <div
                            id="unauthorized-page"
                            style={{
                                minHeight: '100vh',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                background: '#f8fafc',
                                padding: '24px',
                            }}
                        >
                            <div
                                style={{
                                    maxWidth: '420px',
                                    width: '100%',
                                    background: '#ffffff',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: '16px',
                                    padding: '32px',
                                    textAlign: 'center',
                                }}
                            >
                                <h1 style={{ fontSize: '20px', fontWeight: 700, color: '#0f172a', margin: '0 0 8px' }}>
                                    Không có quyền truy cập
                                </h1>
                                <p style={{ fontSize: '14px', color: '#64748b', margin: '0 0 20px', lineHeight: 1.5 }}>
                                    Tài khoản hiện tại không có quyền thực hiện thao tác hoặc truy cập trang này.
                                </p>
                                <a
                                    href="/"
                                    style={{
                                        display: 'inline-block',
                                        padding: '10px 20px',
                                        borderRadius: '10px',
                                        background: '#ea580c',
                                        color: '#ffffff',
                                        fontSize: '14px',
                                        fontWeight: 600,
                                        textDecoration: 'none',
                                    }}
                                >
                                    Quay lại trang chủ
                                </a>
                            </div>
                        </div>
                    }
                />
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </BrowserRouter>
    );
}

export default AppRoutes;
