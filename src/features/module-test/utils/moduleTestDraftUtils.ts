import {
    readStorageJson,
    removeStorageKey,
    sanitizeExamDraftBase,
    writeStorageJson,
    type BaseLocalExamDraft,
} from '@/shared/exam/utils/examLocalStorageUtils';
import type { SubmitModuleTestRequest } from '../types/moduleTestTypes';

const DRAFT_STORAGE_PREFIX = 'leby_modtest_draft_';
const PENDING_SUBMIT_PREFIX = 'leby_modtest_pending_submit_';

/** Dữ liệu nháp phòng thi vượt ải mô-đun lưu cục bộ (cô lập theo userId + attemptId). */
export interface ModuleTestLocalDraft extends BaseLocalExamDraft {
    userId: number;
}

interface PendingModuleTestSubmitPayload {
    userId: number;
    request: SubmitModuleTestRequest;
}

function buildDraftKey(userId: number, attemptId: number): string {
    return `${DRAFT_STORAGE_PREFIX}u${userId}_a${attemptId}`;
}

function buildPendingSubmitKey(userId: number, moduleId: number): string {
    return `${PENDING_SUBMIT_PREFIX}u${userId}_m${moduleId}`;
}

export function readModuleTestDraft(
    userId: number,
    attemptId: number
): ModuleTestLocalDraft | null {
    removeStorageKey(`${DRAFT_STORAGE_PREFIX}${attemptId}`);
    const parsed = readStorageJson<Partial<ModuleTestLocalDraft>>(
        buildDraftKey(userId, attemptId)
    );
    if (!parsed || parsed.userId !== userId) {
        return null;
    }

    const base = sanitizeExamDraftBase(parsed);
    if (!base) {
        return null;
    }

    return {
        userId,
        ...base,
    };
}

export function writeModuleTestDraft(
    userId: number,
    attemptId: number,
    draft: Omit<ModuleTestLocalDraft, 'userId'>
): void {
    const payload: ModuleTestLocalDraft = { userId, ...draft };
    writeStorageJson(buildDraftKey(userId, attemptId), payload);
}

export function clearModuleTestDraft(userId: number, attemptId: number): void {
    removeStorageKey(`${DRAFT_STORAGE_PREFIX}${attemptId}`);
    removeStorageKey(buildDraftKey(userId, attemptId));
}

export function readPendingModuleTestSubmit(
    userId: number,
    moduleId: number
): SubmitModuleTestRequest | null {
    removeStorageKey(`${PENDING_SUBMIT_PREFIX}${moduleId}`);
    const parsed = readStorageJson<Partial<PendingModuleTestSubmitPayload>>(
        buildPendingSubmitKey(userId, moduleId)
    );
    if (!parsed || parsed.userId !== userId || !parsed.request) {
        return null;
    }
    return parsed.request;
}

export function writePendingModuleTestSubmit(
    userId: number,
    moduleId: number,
    payload: SubmitModuleTestRequest
): void {
    const wrapped: PendingModuleTestSubmitPayload = { userId, request: payload };
    writeStorageJson(buildPendingSubmitKey(userId, moduleId), wrapped);
}

export function clearPendingModuleTestSubmit(userId: number, moduleId: number): void {
    removeStorageKey(`${PENDING_SUBMIT_PREFIX}${moduleId}`);
    removeStorageKey(buildPendingSubmitKey(userId, moduleId));
}
