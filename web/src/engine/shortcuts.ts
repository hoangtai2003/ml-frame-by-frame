/** Phím tắt của trình phát (PLAY-06). */
import { useEffect, useRef } from "react";

export type Shortcut = "previous" | "next" | "toggle" | "replay";

const KEYS: Record<string, Shortcut> = {
  ArrowLeft: "previous",
  ArrowRight: "next",
  " ": "toggle",
  r: "replay",
  R: "replay",
};

// Những nơi tự dùng bàn phím. Tâm cụm và nhóm lựa chọn tự đánh dấu bằng data-owns-keys.
const OWNS_KEYS = "input, textarea, select, [contenteditable], [data-owns-keys]";

export function shortcutFor(event: KeyboardEvent): Shortcut | null {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return null;
  const shortcut = KEYS[event.key] ?? null;
  const target = event.target instanceof Element ? event.target : null;
  if (target?.closest(OWNS_KEYS)) return null;
  // Space bấm vào nút đang được chọn, nên không được dừng hình cùng lúc.
  if (shortcut === "toggle" && (event.repeat || target?.closest("button"))) return null;
  return shortcut;
}

export function useShortcuts(handlers: Partial<Record<Shortcut, () => void>>): void {
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const shortcut = shortcutFor(event);
      const handler = shortcut && latest.current[shortcut];
      if (!handler) return;
      event.preventDefault(); // không để Space cuộn trang
      handler();
    };
    // Gắn vào window để phần tử đang được chọn xử lý phím trước.
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
