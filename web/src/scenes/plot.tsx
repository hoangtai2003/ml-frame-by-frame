/** Phần dùng chung của các cảnh có trục số: màu chữ, mốc số, trục và chú giải. */
import type { ReactNode } from "react";

export const INK = "#1f2430";
export const MUTED = "#5a6172";
export const GRID = "#e4e6ec";
export const FONT_SIZE = 13;

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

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
  yLabel,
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
  yLabel: string;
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
      <text transform={`translate(14 ${(top + bottom) / 2}) rotate(-90)`} textAnchor="middle">
        {yLabel}
      </text>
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
