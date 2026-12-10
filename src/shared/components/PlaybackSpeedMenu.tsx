import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import './playback-speed-menu.css';

/** Các mức tốc độ phát chuẩn dùng chung cho Audio và Video. */
const DEFAULT_PLAYBACK_SPEEDS = [0.75, 1, 1.25, 1.5] as const;

export interface PlaybackSpeedMenuProps {
    /** Tốc độ phát hiện tại (vd: 0.75, 1, 1.25, 1.5). */
    value: number;
    /** Callback cập nhật tốc độ phát mới. */
    onChange: (nextRate: number) => void;
    /** Danh sách các mức tốc độ hỗ trợ (mặc định 0.75x, 1x, 1.25x, 1.5x). */
    rates?: readonly number[];
    /** Hướng xổ menu: lên trên (trên thanh Video) hoặc xuống dưới (trên thanh Audio). */
    placement?: 'up' | 'down';
    /** Nhãn hỗ trợ tiếp cận (accessibility). */
    ariaLabel?: string;
}

function formatSpeedLabel(rate: number): string {
    return `${Number(rate.toFixed(2))}x`;
}

/**
 * Nút chọn tốc độ phát dạng thu gọn kiểu YouTube:
 * Chỉ hiển thị tốc độ hiện tại kèm dấu mũ; bấm vào sẽ xổ danh sách các mức tốc độ.
 * Tự động đóng khi chọn xong, nhấn ra ngoài hoặc bấm phím Escape.
 */
export function PlaybackSpeedMenu({
    value,
    onChange,
    rates = DEFAULT_PLAYBACK_SPEEDS,
    placement = 'down',
    ariaLabel = 'Tốc độ phát',
}: PlaybackSpeedMenuProps) {
    const [isOpen, setIsOpen] = useState<boolean>(false);
    const containerRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (!isOpen) return;

        const handleOutsideClick = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setIsOpen(false);
            }
        };

        document.addEventListener('mousedown', handleOutsideClick);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleOutsideClick);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen]);

    const handleSelect = (rate: number) => {
        onChange(rate);
        setIsOpen(false);
    };

    const CaretIcon = placement === 'up' ? ChevronUp : ChevronDown;

    return (
        <div
            ref={containerRef}
            className={`playback-speed-menu is-${placement}`}
        >
            <button
                type="button"
                className={`playback-speed-menu__trigger ${isOpen ? 'is-open' : ''}`}
                onClick={() => setIsOpen((prev) => !prev)}
                aria-expanded={isOpen}
                aria-haspopup="listbox"
                aria-label={`${ariaLabel}: ${formatSpeedLabel(value)}`}
                title={ariaLabel}
            >
                <span className="playback-speed-menu__value">{formatSpeedLabel(value)}</span>
                <CaretIcon size={13} className="playback-speed-menu__caret" />
            </button>

            {isOpen && (
                <div
                    className="playback-speed-menu__popover"
                    role="listbox"
                    aria-label={ariaLabel}
                >
                    {rates.map((rate) => {
                        const isActive = Math.abs(value - rate) < 0.001;
                        return (
                            <button
                                key={rate}
                                type="button"
                                role="option"
                                aria-selected={isActive}
                                className={`playback-speed-menu__option ${isActive ? 'is-active' : ''}`}
                                onClick={() => handleSelect(rate)}
                            >
                                <span>{formatSpeedLabel(rate)}</span>
                                {isActive && <Check size={14} className="playback-speed-menu__check" />}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
