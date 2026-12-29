import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

const DRAG_THRESHOLD = 4; // px; bấm mà không kéo thì giữ nguyên khung đang xem

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};

/**
 * Ngón tay kéo vật trên hình thì trang không cuộn theo. Không dùng được touch-action, vì Chrome
 * bỏ qua thuộc tính này trên hình vẽ SVG. Phải gắn trực tiếp, vì React gắn touchstart ở dạng
 * passive nên không chặn cuộn được.
 */
function blockScroll(element: SVGGElement) {
  const prevent = (event: TouchEvent) => event.preventDefault();
  element.addEventListener("touchstart", prevent, { passive: false });
  return () => element.removeEventListener("touchstart", prevent);
}

/** Cách một vật kéo được đổi cấu hình của cảnh. */
export interface Draggable<Config> {
  /** Con trỏ đang ở vị trí này trên hình, tính bằng px từ góc trên bên trái của SVG. */
  toPointer(config: Config, x: number, y: number): Config;
  /** Một lần nhấn mũi tên: 1 là sang phải hoặc lên trên. Trả về null nếu không dời được. */
  byArrow(config: Config, right: number, up: number): Config | null;
}

/**
 * Kéo một vật trên hình bằng chuột, ngón tay hoặc phím mũi tên (KM-11, KM-12, LR-17, LR-18).
 *
 * Trong lúc kéo, thay đổi chỉ nằm ở `draft`; thả ra, nhấn Enter hoặc rời khỏi vật thì mới
 * báo cấu hình mới lên trình phát. Phần tử nhận các hàm này cần có data-owns-keys và class
 * drag-handle.
 */
export function useSceneDrag<Config>(
  config: Config,
  onEditStart?: () => void,
  onConfigChange?: (next: Config) => void,
) {
  const [draft, setDraft] = useState<Config | null>(null);
  const draftNow = useRef<Config | null>(null); // bản mới nhất, vì sự kiện tới nhanh hơn lượt vẽ
  const press = useRef<{ x: number; y: number; dragging: boolean } | null>(null);

  const update = (next: Config | null) => {
    if (next && !draftNow.current) onEditStart?.();
    draftNow.current = next;
    setDraft(next);
  };
  const commit = () => {
    const next = draftNow.current;
    if (!next) return;
    update(null);
    onConfigChange?.(next);
  };
  const current = () => draftNow.current ?? config;

  const handlersFor = ({ toPointer, byArrow }: Draggable<Config>) => ({
    ref: blockScroll,
    onPointerDown(event: PointerEvent<SVGGElement>) {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      press.current = { x: event.clientX, y: event.clientY, dragging: false };
    },
    onPointerMove(event: PointerEvent<SVGGElement>) {
      const start = press.current;
      const svg = event.currentTarget.ownerSVGElement;
      if (!start || !svg) return;
      const distance = Math.hypot(event.clientX - start.x, event.clientY - start.y);
      if (!start.dragging && distance < DRAG_THRESHOLD) return;
      start.dragging = true;
      const box = svg.getBoundingClientRect();
      update(toPointer(current(), event.clientX - box.left, event.clientY - box.top));
    },
    onPointerUp() {
      if (press.current?.dragging) commit();
      press.current = null;
    },
    onPointerCancel() {
      if (press.current?.dragging) update(null);
      press.current = null;
    },
    onKeyDown(event: KeyboardEvent<SVGGElement>) {
      const arrow = ARROWS[event.key];
      if (arrow) {
        event.preventDefault();
        const next = byArrow(current(), ...arrow);
        if (next) update(next);
      } else if (event.key === "Enter") {
        commit();
      }
    },
    onBlur: commit,
  });

  return { draft, handlersFor };
}
