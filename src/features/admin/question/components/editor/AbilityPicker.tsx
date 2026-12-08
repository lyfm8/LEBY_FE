import React from 'react';
import type { AbilityResponse } from '@/features/admin/part/types';

interface AbilityPickerProps {
    abilities: AbilityResponse[];
    selectedIds: number[];
    onChange: (ids: number[]) => void;
    isLoading?: boolean;
    error?: string;
}

export const AbilityPicker: React.FC<AbilityPickerProps> = ({
    abilities,
    selectedIds,
    onChange,
    isLoading = false,
    error,
}) => {
    const handleToggle = (id: number) => {
        if (selectedIds.includes(id)) {
            onChange(selectedIds.filter((item) => item !== id));
        } else {
            onChange([...selectedIds, id]);
        }
    };

    return (
        <div className="ability-picker">
            <div className="ability-picker__header">
                <label className="form-label ability-picker__label">
                    Năng lực đánh giá (Ability) <span className="required">*</span>
                </label>
                <span className="ability-picker__count">{selectedIds.length} đã chọn</span>
            </div>

            {isLoading ? (
                <div className="ability-picker__loading">
                    Đang tải danh sách kỹ năng của Part...
                </div>
            ) : abilities.length === 0 ? (
                <div className="ability-picker__empty">
                    Vui lòng chọn Phần thi (Part) ở trên để hiển thị danh sách kỹ năng tương ứng.
                </div>
            ) : (
                <div className="ability-picker__list">
                    {abilities.map((ability) => {
                        const isChecked = selectedIds.includes(ability.id);
                        return (
                            <label
                                key={ability.id}
                                className={`ability-picker__item ${isChecked ? 'is-selected' : ''}`}
                            >
                                <input
                                    type="checkbox"
                                    className="ability-picker__checkbox"
                                    checked={isChecked}
                                    onChange={() => handleToggle(ability.id)}
                                />
                                <div className="ability-picker__content">
                                    <div className="ability-picker__name" title={ability.name}>
                                        {ability.name}
                                    </div>
                                    {ability.description && (
                                        <div className="ability-picker__desc" title={ability.description}>
                                            {ability.description}
                                        </div>
                                    )}
                                </div>
                            </label>
                        );
                    })}
                </div>
            )}

            {error && <div className="form-error">{error}</div>}
        </div>
    );
};
