/** Phần dùng chung của các cảnh có trục số: màu, chỗ cho hình, mốc số, trục và chú giải. */
import type { ReactNode } from "react";

// Các màu này khai báo ở styles/tokens.css, để cảnh luôn cùng tông với trang.
export const INK = "var(--ink)";
export const MUTED = "var(--muted)";
export const GRID = "var(--line)";
export const SURFACE = "var(--surface)"; // nền cảnh, dùng cho viền và ruột của các hình
export const NEUTRAL = "var(--line-strong)"; // xám, đạt 3:1 trên nền cảnh

export const FONT_SIZE = 13;
export const LINE_HEIGHT = 18; // khung chữ cao 1,32 lần cỡ chữ, nên hai dòng không chạm nhau
export const CHAR_WIDTH = FONT_SIZE * 0.6; // font của trang có mọi chữ rộng bằng nhau

const MAX_PLOT_WIDTH = 540;
const LEGEND_WIDTH = 252; // đủ cho chú giải dài nhất, trừ câu về tâm nhóm có thể xuống dòng
const MIN_WIDTH_BESIDE = 730; // từ bề rộng này thì chú giải nằm cạnh hình

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
export const smooth = (t: number) => t * t * (3 - 2 * t);

export type Spot = [x: number, y: number]; // px

/** Thuộc tính `transform` để đặt một hình vào chỗ của nó. */
export const place = ([x, y]: Spot, scale?: number) =>
  `translate(${x} ${y})` + (scale === undefined ? "" : ` scale(${scale})`);

/** Chia bề rộng của cảnh cho hình và chú giải. */
export function splitWidth(width: number) {
  const beside = width >= MIN_WIDTH_BESIDE;
  return { beside, plotWidth: Math.min(beside ? width - LEGEND_WIDTH : width, MAX_PLOT_WIDTH) };
}

/** Tên trục trên một dòng. Khi dài hơn trục thì đơn vị xuống dòng thứ hai. */
export function axisTitle(label: string, unit: string, length: number): string[] {
  const title = `${label} (${unit})`;
  return title.length * CHAR_WIDTH <= length ? [title] : [label, `(${unit})`];
}

/** Các mốc tròn trong đoạn [low, high], dày nhất có thể mà không quá `max` mốc. */
export function ticks(low: number, high: number, max: number): number[] {
  for (let power = 10 ** Math.floor(Math.log10((high - low) / max)); ; power *= 10) {
    for (const multiple of [1, 2, 2.5, 5]) {
      const step = multiple * power;
      const first = Math.ceil(low / step);
      const count = Math.floor(high / step) - first + 1;
      if (count <= max) return Array.from({ length: count }, (_, i) => (first + i) * step);
    }
  }
}

export interface Tick {
  value: number;
  position: number; // px
}

/** Lưới, mốc số và tên hai trục. Các cạnh là vị trí của vùng vẽ, tính bằng px. */
export function Axes({
  left,
  right,
  top,
  bottom,
  xTicks,
  yTicks,
  xLabel,
  yTitle,
  titleAbove = false,
  format = String,
  tickGap = 8,
}: {
  left: number;
  right: number;
  top: number;
  bottom: number;
  xTicks: Tick[];
  yTicks: Tick[];
  xLabel: string;
  yTitle: string[]; // từng dòng, xem axisTitle
  titleAbove?: boolean; // tên trục dọc nằm ngang ở phía trên, để hình rộng hơn
  format?: (value: number) => string;
  tickGap?: number; // từ trục dọc tới mốc số
}) {
  return (
    <g fontSize={FONT_SIZE} fill={MUTED}>
      {xTicks.map(({ value, position }) => (
        <g key={value}>
          <line x1={position} x2={position} y1={top} y2={bottom} stroke={GRID} />
          <text data-tick="x" x={position} y={bottom + 18} textAnchor="middle">
            {format(value)}
          </text>
        </g>
      ))}
      {yTicks.map(({ value, position }) => (
        <g key={value}>
          <line x1={left} x2={right} y1={position} y2={position} stroke={GRID} />
          <text
            data-tick="y"
            x={left - tickGap}
            y={position}
            textAnchor="end"
            dominantBaseline="central"
          >
            {format(value)}
          </text>
        </g>
      ))}
      <text x={(left + right) / 2} y={bottom + 40} textAnchor="middle">
        {xLabel}
      </text>
      <g
        transform={titleAbove ? `translate(6 ${top - 10})` : `translate(14 ${(top + bottom) / 2}) rotate(-90)`}
        textAnchor={titleAbove ? "start" : "middle"}
      >
        {yTitle.map((line, i) => (
          <text key={line} data-axis-title="y" y={i * LINE_HEIGHT}>
            {line}
          </text>
        ))}
      </g>
    </g>
  );
}

export function LegendItem({ children, text }: { children: ReactNode; text: string }) {
  return (
    <li>
      <svg width={36} height={34} viewBox="-18 -17 36 34" aria-hidden="true">
        {children}
      </svg>
      {text}
    </li>
  );
}
