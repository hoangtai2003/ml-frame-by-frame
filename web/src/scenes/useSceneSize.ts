import { useLayoutEffect, useRef, useState } from "react";

/**
 * Bề rộng thật của khung chứa. Cảnh vẽ đúng theo số pixel này, nên chữ không bị thu nhỏ
 * cùng hình (UI-13). `narrow` là màn hình dưới 640 px.
 */
export function useSceneSize<Element extends HTMLElement>() {
  const ref = useRef<Element>(null);
  const [size, setSize] = useState({ width: 640, narrow: false });

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const width = Math.floor(element.clientWidth);
      const narrow = window.innerWidth < 640;
      if (width === 0) return; // đang bị ẩn
      setSize((old) => (old.width === width && old.narrow === narrow ? old : { width, narrow }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return { ref, ...size };
}
