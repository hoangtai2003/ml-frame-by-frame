/** Đọc và ghi địa chỉ dạng #/ten-bai/so-buoc (NAV-03 đến NAV-05). */
import { useSyncExternalStore } from "react";

export type Route = { page: "home" } | { page: "lesson"; lessonId: string; step?: string };

export function parseHash(hash: string): Route {
  const [lessonId, step] = hash.replace(/^#?\/?/, "").split("/");
  return lessonId ? { page: "lesson", lessonId, step } : { page: "home" };
}

/** Số bước tính từ 1. Giá trị không hợp lệ thì là bước 1 (NAV-04). */
export function parseStep(step: string | undefined, stepCount: number): number {
  const number = /^\d+$/.test(step ?? "") ? Number(step) : 1;
  return number >= 1 && number <= stepCount ? number : 1;
}

export const homeHref = "#/";
export const stepHref = (lessonId: string, step: number) => `#/${lessonId}/${step}`;

/** Thêm một mục vào lịch sử, nên nút Back đưa về bước vừa xem. */
export function navigate(href: string): void {
  window.location.hash = href;
}

/** Sửa địa chỉ đang mở mà không thêm mục vào lịch sử. */
export function replaceHref(href: string): void {
  window.history.replaceState(null, "", href);
}

function subscribe(listener: () => void): () => void {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
}

export function useRoute(): Route {
  return parseHash(useSyncExternalStore(subscribe, () => window.location.hash));
}
