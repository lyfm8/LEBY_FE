import { describe, expect, it } from 'vitest';
import {
    formatDateInputMask,
    formatIsoToDdMmYy,
    parseDdMmYyToIso,
} from './dateFormat';

// Bộ Unit Test cho các hàm chuẩn hóa ngày sinh (chạy trong Chặng 2 - Unit Tests của pipeline FE).
describe('dateFormat utilities', () => {
    it('chuyển đổi đúng chuỗi ngày chuẩn ISO sang định dạng hiển thị dd/mm/yy', () => {
        expect(formatIsoToDdMmYy('2003-08-15')).toBe('15/08/03');
        expect(formatIsoToDdMmYy('1999-12-01')).toBe('01/12/99');
        expect(formatIsoToDdMmYy('')).toBe('');
        expect(formatIsoToDdMmYy(null)).toBe('');
        expect(formatIsoToDdMmYy('sai-dinh-dang')).toBe('');
    });

    it('phân tích đúng ngày hợp lệ từ dd/mm/yy và dd/mm/yyyy sang ISO YYYY-MM-DD', () => {
        expect(parseDdMmYyToIso('15/08/2003')).toBe('2003-08-15');
        expect(parseDdMmYyToIso('29/02/2004')).toBe('2004-02-29');
        expect(parseDdMmYyToIso('05/06/98')).toBe('1998-06-05');
    });

    it('trả về null đối với ngày không tồn tại trên lịch hoặc sai định dạng', () => {
        expect(parseDdMmYyToIso('30/02/2024')).toBeNull();
        expect(parseDdMmYyToIso('29/02/2023')).toBeNull();
        expect(parseDdMmYyToIso('32/01/2005')).toBeNull();
        expect(parseDdMmYyToIso('abc')).toBeNull();
    });

    it('tự động chèn dấu gạch chéo khi gõ số ngày sinh và giữ nguyên khi bấm xóa Backspace', () => {
        expect(formatDateInputMask('15082005', '')).toBe('15/08/2005');
        expect(formatDateInputMask('1508', '150')).toBe('15/08');
        expect(formatDateInputMask('15/', '15/0')).toBe('15/');
    });
});
