import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    AlertCircle,
    ArrowRight,
    Calendar,
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    Clock,
    Lock,
    Map as MapIcon,
    RotateCcw,
    Target,
} from 'lucide-react';
import { profileService } from '../services/profileService';
import type {
    ELearningPathStatus,
    LearningPathHistoryItem,
    LearningPathHistoryResponse,
} from '../types/profileTypes';

interface ProfileRoadmapHistoryTabProps {
    isActive: boolean;
}

function formatDate(iso: string | null): string {
    if (!iso) return '--';
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return '--';
    return parsed.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    });
}

function getPathStatusBadge(status: ELearningPathStatus) {
    switch (status) {
        case 'ACTIVE':
            return <span className="pf-history-badge is-active">Đang học</span>;
        case 'COMPLETED':
            return <span className="pf-history-badge is-completed">Hoàn thành</span>;
        case 'ARCHIVED':
        default:
            return <span className="pf-history-badge is-archived">Đã lưu trữ</span>;
    }
}

function getItemStatusMeta(item: LearningPathHistoryItem) {
    if (item.status === 'COMPLETED' || item.isPassed === true) {
        return {
            label: 'Hoàn thành',
            className: 'is-done',
            icon: <CheckCircle2 size={14} />,
        };
    }
    if (item.status === 'IN_PROGRESS') {
        return {
            label: 'Đang học',
            className: 'is-progress',
            icon: <Clock size={14} />,
        };
    }
    return {
        label: 'Chưa mở khóa',
        className: 'is-locked',
        icon: <Lock size={14} />,
    };
}

/**
 * Tab Lịch sử lộ trình học tập (UC15):
 * Hiển thị toàn bộ các phiên bản lộ trình (ACTIVE, COMPLETED, ARCHIVED) cùng tiến độ từng chặng mô-đun.
 */
export function ProfileRoadmapHistoryTab({ isActive }: ProfileRoadmapHistoryTabProps) {
    const navigate = useNavigate();

    const [history, setHistory] = useState<LearningPathHistoryResponse[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [hasLoaded, setHasLoaded] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [expandedIds, setExpandedIds] = useState<Set<number>>(() => new Set());

    const fetchHistory = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            const response = await profileService.getLearningPathHistory();
            if (response.success && Array.isArray(response.data)) {
                setHistory(response.data);
                // Mặc định mở sẵn phiên bản mới nhất để học viên xem nhanh các chặng mô-đun
                if (response.data.length > 0) {
                    setExpandedIds(new Set([response.data[0].id]));
                }
                setHasLoaded(true);
            } else {
                setError(response.message || 'Không thể tải lịch sử lộ trình học tập.');
            }
        } catch (err: unknown) {
            console.error('[ProfileRoadmapHistoryTab] fetchHistory error:', err);
            setError('Đã có lỗi xảy ra khi tải lịch sử lộ trình. Vui lòng thử lại.');
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        if (isActive && !hasLoaded && !isLoading) {
            void fetchHistory();
        }
    }, [isActive, hasLoaded, isLoading, fetchHistory]);

    const toggleExpand = (pathId: number) => {
        setExpandedIds((prev) => {
            const next = new Set(prev);
            if (next.has(pathId)) {
                next.delete(pathId);
            } else {
                next.add(pathId);
            }
            return next;
        });
    };

    // Trạng thái 1: Đang tải
    if (isLoading) {
        return (
            <div className="pf-tab-content">
                <div className="pf-card">
                    <div className="pf-loading" style={{ minHeight: '220px' }}>
                        <div className="pf-spinner" />
                        <p>Đang tải lịch sử lộ trình học tập...</p>
                    </div>
                </div>
            </div>
        );
    }

    // Trạng thái 2: Lỗi tải dữ liệu
    if (error) {
        return (
            <div className="pf-tab-content">
                <div className="pf-card">
                    <div className="pf-skills-empty">
                        <AlertCircle size={36} color="#ef4444" />
                        <h4 className="pf-empty-title">Không thể tải lịch sử lộ trình</h4>
                        <p className="pf-empty-desc">{error}</p>
                        <button
                            type="button"
                            className="pf-btn-save"
                            onClick={() => void fetchHistory()}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', marginTop: '12px' }}
                        >
                            <RotateCcw size={15} />
                            <span>Thử lại</span>
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // Trạng thái 3: Chưa có lộ trình nào
    if (history.length === 0) {
        return (
            <div className="pf-tab-content">
                <div className="pf-card">
                    <div className="pf-skills-empty">
                        <MapIcon size={36} className="pf-empty-icon" />
                        <h4 className="pf-empty-title">Chưa có lịch sử lộ trình học tập</h4>
                        <p className="pf-empty-desc">
                            Hoàn thành bài kiểm tra chẩn đoán đầu vào hoặc chọn mục tiêu TOEIC để hệ thống khởi tạo lộ trình học cá nhân hóa cho bạn.
                        </p>
                        <button
                            type="button"
                            className="pf-btn-save"
                            onClick={() => navigate('/learning-path')}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', marginTop: '14px' }}
                        >
                            <span>Đi tới lộ trình học</span>
                            <ArrowRight size={15} />
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // Trạng thái 4: Danh sách lịch sử lộ trình
    return (
        <div className="pf-tab-content">
            <div className="pf-card">
                <div className="pf-card__header">
                    <div>
                        <h3 className="pf-card__title">Lịch sử lộ trình học tập ({history.length})</h3>
                        <p className="pf-history-subtitle">
                            Theo dõi toàn bộ các lộ trình đã và đang thực hiện theo từng mốc mục tiêu TOEIC của bạn.
                        </p>
                    </div>
                    <button
                        type="button"
                        className="pf-btn-edit pf-btn-export"
                        onClick={() => void fetchHistory()}
                        title="Làm mới lịch sử lộ trình"
                    >
                        <RotateCcw size={14} />
                        <span>Làm mới</span>
                    </button>
                </div>

                <div className="pf-history-list">
                    {history.map((path) => {
                        const isExpanded = expandedIds.has(path.id);
                        const progress = Math.min(100, Math.max(0, path.progressPercent ?? 0));

                        return (
                            <article
                                key={path.id}
                                className={`pf-history-card ${path.status === 'ACTIVE' ? 'is-current' : ''}`}
                            >
                                <div className="pf-history-card__top">
                                    <div className="pf-history-card__meta">
                                        <span className="pf-history-version">
                                            Lộ trình v{path.version ?? 1}
                                        </span>
                                        {path.targetTotalScore && (
                                            <span className="pf-history-aim">
                                                <Target size={13} />
                                                <span>AIM {path.targetTotalScore}</span>
                                            </span>
                                        )}
                                        {getPathStatusBadge(path.status)}
                                    </div>

                                    <div className="pf-history-card__actions">
                                        <span className="pf-history-date">
                                            <Calendar size={13} />
                                            <span>Tạo ngày {formatDate(path.createdAt)}</span>
                                        </span>
                                        {path.status === 'ACTIVE' && (
                                            <button
                                                type="button"
                                                className="pf-history-continue-btn"
                                                onClick={() => navigate('/learning-path')}
                                            >
                                                <span>Tiếp tục học</span>
                                                <ArrowRight size={13} />
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {path.targetDescription && (
                                    <p className="pf-history-desc">{path.targetDescription}</p>
                                )}

                                <div className="pf-history-progress">
                                    <div className="pf-history-progress__labels">
                                        <span>
                                            Hoàn thành{' '}
                                            <strong>
                                                {path.completedModules}/{path.totalModules}
                                            </strong>{' '}
                                            mô-đun
                                        </span>
                                        <strong className="pf-history-progress__pct">{progress}%</strong>
                                    </div>
                                    <div className="pf-skill-bar-track">
                                        <div
                                            className={`pf-skill-bar-fill ${
                                                progress === 100 ? 'is-stable' : 'is-developing'
                                            }`}
                                            style={{ width: `${progress}%` }}
                                        />
                                    </div>
                                </div>

                                {path.items.length > 0 && (
                                    <div className="pf-history-items-section">
                                        <button
                                            type="button"
                                            className="pf-history-toggle-btn"
                                            onClick={() => toggleExpand(path.id)}
                                        >
                                            <span>
                                                {isExpanded
                                                    ? 'Thu gọn danh sách mô-đun'
                                                    : `Xem chi tiết ${path.items.length} mô-đun`}
                                            </span>
                                            {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                                        </button>

                                        {isExpanded && (
                                            <ul className="pf-history-items-list">
                                                {path.items.map((item) => {
                                                    const statusMeta = getItemStatusMeta(item);
                                                    return (
                                                        <li
                                                            key={`${path.id}-${item.orderNo}-${item.moduleId ?? 'm'}`}
                                                            className="pf-history-item-row"
                                                        >
                                                            <div className="pf-history-item-main">
                                                                <span className="pf-history-item-order">
                                                                    #{item.orderNo}
                                                                </span>
                                                                <div className="pf-history-item-info">
                                                                    <span className="pf-history-item-title">
                                                                        {item.moduleTitle || 'Mô-đun học tập'}
                                                                    </span>
                                                                    {item.partName && (
                                                                        <span className="pf-history-item-part">
                                                                            {item.partName}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>

                                                            <div className="pf-history-item-right">
                                                                <span className="pf-history-item-pct">
                                                                    {Math.min(100, Math.max(0, item.progressPercent ?? 0))}%
                                                                </span>
                                                                <span
                                                                    className={`pf-history-item-status ${statusMeta.className}`}
                                                                >
                                                                    {statusMeta.icon}
                                                                    <span>{statusMeta.label}</span>
                                                                </span>
                                                            </div>
                                                        </li>
                                                    );
                                                })}
                                            </ul>
                                        )}
                                    </div>
                                )}
                            </article>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
