/** Tiến độ học, lưu trong localStorage (PROG-01 đến PROG-04). */
import { useSyncExternalStore } from "react";
import type { Progress } from "../types";

const KEY = "ml-frame-by-frame:progress";
const EMPTY: Progress = { version: 1, last: null, lessons: {} };

type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isString = (value: unknown) => typeof value === "string";

/** Dữ liệu hỏng hoặc sai phiên bản thì bỏ qua và bắt đầu tiến độ mới. */
export function parseProgress(text: string | null): Progress {
  if (text === null) return EMPTY;
  try {
    const raw: unknown = JSON.parse(text);
    if (!isRecord(raw) || raw.version !== 1 || !isRecord(raw.lessons)) return EMPTY;
    const lastIsValid =
      raw.last === null ||
      (isRecord(raw.last) && isString(raw.last.lessonId) && isString(raw.last.stepId));
    const lessonsAreValid = Object.values(raw.lessons).every(
      (lesson) =>
        isRecord(lesson) &&
        Array.isArray(lesson.visitedStepIds) &&
        lesson.visitedStepIds.every(isString) &&
        isRecord(lesson.answers) &&
        Object.values(lesson.answers).every(isString),
    );
    return lastIsValid && lessonsAreValid ? (raw as unknown as Progress) : EMPTY;
  } catch {
    return EMPTY;
  }
}

/**
 * Giữ tiến độ trong bộ nhớ và ghi xuống nơi lưu nếu được. Mọi lỗi của nơi lưu đều bị bỏ
 * qua: bài học vẫn chạy, chỉ không nhớ tiến độ ở lần mở sau (PROG-04).
 */
export function createProgressStore(openStorage: () => Storage) {
  const attempt = <T>(action: (storage: Storage) => T, fallback: T): T => {
    try {
      return action(openStorage());
    } catch {
      return fallback;
    }
  };

  let progress = parseProgress(attempt((storage) => storage.getItem(KEY), null));
  const listeners = new Set<() => void>();

  const publish = (next: Progress) => {
    progress = next;
    listeners.forEach((listener) => listener());
  };
  const save = (next: Progress) => {
    attempt((storage) => storage.setItem(KEY, JSON.stringify(next)), undefined);
    publish(next);
  };
  const lessonOf = (lessonId: string) =>
    progress.lessons[lessonId] ?? { visitedStepIds: [], answers: {} };

  return {
    get: () => progress,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    visit(lessonId: string, stepId: string) {
      const lesson = lessonOf(lessonId);
      const visitedStepIds = lesson.visitedStepIds.includes(stepId)
        ? lesson.visitedStepIds
        : [...lesson.visitedStepIds, stepId];
      save({
        ...progress,
        last: { lessonId, stepId },
        lessons: { ...progress.lessons, [lessonId]: { ...lesson, visitedStepIds } },
      });
    },
    answer(lessonId: string, stepId: string, optionId: string) {
      const lesson = lessonOf(lessonId);
      const answers = { ...lesson.answers, [stepId]: optionId };
      save({ ...progress, lessons: { ...progress.lessons, [lessonId]: { ...lesson, answers } } });
    },
    reset() {
      attempt((storage) => storage.removeItem(KEY), undefined);
      publish(EMPTY);
    },
  };
}

/** Bài đã xong khi mọi bước đã được mở, kể cả khi bỏ qua câu dự đoán (PROG-02). */
export function isComplete(progress: Progress, lessonId: string, stepIds: readonly string[]) {
  const visited = progress.lessons[lessonId]?.visitedStepIds ?? [];
  return stepIds.every((id) => visited.includes(id));
}

export const progressStore = createProgressStore(() => window.localStorage);

export function useProgress(): Progress {
  return useSyncExternalStore(progressStore.subscribe, progressStore.get);
}
