/**
 * Đồ thị dùng chung của các cảnh `line`, `homes` và `asked-home`: dữ liệu, khung, phạm vi trục, điểm và ô chỉ số.
 * Mọi số trên hình dùng đơn vị gốc.
 */
import apartments from "../../../shared/data/apartments.json";
import hotTea from "../../../shared/data/hot-tea.json";
import {
  runLinearRegression,
  valueAt,
  type Line,
  type LineConfig,
  type LineFrame,
  type XY,
} from "../algorithms/linearRegression";
import type { Metric } from "../types";
import { Axes, axisTitle, LINE_HEIGHT, SURFACE, ticks } from "./plot";

// Phạm vi trục cố định, rộng hơn dữ liệu một chút, để trục không đổi khi kéo (LR-12).
export const DATASETS = {
  apartments: {
    ...apartments,
    xRange: [30, 115],
    yRange: [0, 7000],
    arrowStep: 100, // mỗi lần nhấn mũi tên: 100 triệu đồng
    member: "Căn hộ",
    asked: (x: string) => `Căn ${x} cần đoán giá`,
    summary: "căn hộ theo diện tích và giá",
  },
  "hot-tea": {
    ...hotTea,
    xRange: [10, 36],
    yRange: [0, 130],
    arrowStep: 5,
    member: "Một ngày",
    asked: (x: string) => `Ngày ${x} cần đoán số cốc`,
    summary: "ngày theo nhiệt độ và số cốc trà nóng bán được",
  },
};
export const datasetOf = (config: LineConfig) => DATASETS[config.dataset as keyof typeof DATASETS];

export const MARGIN = { top: 10, right: 16, bottom: 48, left: 82 };
const MIN_PLOT_HEIGHT = 230;

export const COLORS = {
  point: "#257de0",
  residual: "#f47230",
  marked: "#a8327e",
  asked: "#006b3c",
  line: "#1d2b4f",
};

export const whole = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 });
const oneDigit = new Intl.NumberFormat("vi-VN", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
export const withUnit = (value: number, unit: string) => `${whole.format(value)} ${unit}`;

// ----- Điểm và khung -----

export const initialLineOf = (config: LineConfig): Line =>
  config.initialLine === "dataset" ? datasetOf(config).initialLine : config.initialLine;

export function pointsOf(config: LineConfig): XY[] {
  const { points } = datasetOf(config);
  const { movedPoint } = config;
  return movedPoint
    ? points.map((p, i) => (i === movedPoint.index ? [p[0], movedPoint.y] : p))
    : points;
}

/**
 * Khung của từng cấu hình. Bật tắt ô vuông tạo ra cấu hình mới nhưng dùng lại đúng mảng khung
 * cũ, nên trình phát giữ nguyên khung đang xem (LR-17).
 */
const framesOf = new WeakMap<LineConfig, LineFrame[]>();

export function buildFrames(config: LineConfig): LineFrame[] {
  let frames = framesOf.get(config);
  if (!frames) {
    frames = runLinearRegression(pointsOf(config), initialLineOf(config));
    framesOf.set(config, frames);
  }
  return frames;
}

export function toggleSquares(config: LineConfig): LineConfig {
  const next = { ...config, showSquares: !config.showSquares };
  framesOf.set(next, buildFrames(config));
  return next;
}

export function lineMetrics(config: LineConfig, { line, sse }: LineFrame): Metric[] {
  const [xAttribute, yAttribute] = datasetOf(config).attributes;
  const { unit } = yAttribute;
  const value = (text: string) => (config.hideLine ? "chưa có" : text);
  return [
    {
      id: "slope",
      label: "Độ dốc",
      value: value(`${oneDigit.format(line.slope)} ${yAttribute.unit}/${xAttribute.unit}`),
    },
    {
      id: "intercept",
      label: `Giá trị tại 0 ${xAttribute.unit}`,
      value: value(`${whole.format(line.intercept)} ${yAttribute.unit}`),
    },
    {
      id: "sse",
      label: "Tổng bình phương sai số",
      value: value(`${whole.format(sse)} ${unit.includes(" ") ? `(${unit})` : unit}²`),
    },
  ];
}

// ----- Đổi tọa độ -----

export const clamp = (value: number, [low, high]: number[]) => Math.min(high, Math.max(low, value));

export type LineLayout = ReturnType<typeof createLayout>;

export function createLayout(
  config: LineConfig,
  width: number,
  maxTicks: number,
  minPlotHeight = MIN_PLOT_HEIGHT,
) {
  const { points, xRange, yRange } = datasetOf(config);
  const xs = points.map(([x]) => x);
  const xBounds = [xRange[0], config.xMax ?? xRange[1]];
  // Khi kéo dài trục ngang, chừa chỗ để thấy trọn đường ở đầu xa.
  const far = config.xMax ? 1.5 * valueAt(buildFrames(config)[2].line, xBounds[1]) : 0;
  const yBounds = [Math.min(yRange[0], far), yRange[1]];

  const heightFrom = (left: number) =>
    Math.max(minPlotHeight, Math.round((width - left - MARGIN.right) * 0.72));
  const yAttribute = datasetOf(config).attributes[1];
  const yTitle = axisTitle(yAttribute.label, yAttribute.unit, heightFrom(MARGIN.left));
  const left = MARGIN.left + (yTitle.length - 1) * LINE_HEIGHT;
  const plotWidth = width - left - MARGIN.right;
  const bottom = MARGIN.top + heightFrom(left);
  const xUnit = plotWidth / (xBounds[1] - xBounds[0]); // px mỗi đơn vị
  const yUnit = (bottom - MARGIN.top) / (yBounds[1] - yBounds[0]);
  const x = (value: number) => left + (value - xBounds[0]) * xUnit;
  const y = (value: number) => bottom - (value - yBounds[0]) * yUnit;
  const axis = (bounds: number[], position: (value: number) => number) =>
    ticks(bounds[0], bounds[1], maxTicks).map((value) => ({ value, position: position(value) }));

  return {
    x,
    y,
    yUnit,
    xBounds,
    yBounds,
    dataRange: [Math.min(...xs), Math.max(...xs)],
    yTitle,
    left,
    bottom,
    right: width - MARGIN.right,
    height: bottom + MARGIN.bottom,
    xTicks: axis(xBounds, x),
    yTicks: axis(yBounds, y),
    yFromPixels: (py: number) => clamp((bottom - py) / yUnit + yBounds[0], yBounds),
  };
}

// ----- Vẽ -----

export function LineAxes({ config, layout }: { config: LineConfig; layout: LineLayout }) {
  const [xAttribute] = datasetOf(config).attributes;
  return (
    <Axes
      left={layout.left}
      right={layout.right}
      top={MARGIN.top}
      bottom={layout.bottom}
      xTicks={layout.xTicks}
      yTicks={layout.yTicks}
      xLabel={`${xAttribute.label} (${xAttribute.unit})`}
      yTitle={layout.yTitle}
      format={whole.format}
      tickGap={14} // chừa chỗ cho tay kéo ở đầu trái của đường
    />
  );
}

export function PointTitle({ config, point: [x, y] }: { config: LineConfig; point: XY }) {
  const [xAttribute, yAttribute] = datasetOf(config).attributes;
  return <title>{`${withUnit(x, xAttribute.unit)}, ${withUnit(y, yAttribute.unit)}`}</title>;
}

/** Vạch nét đứt ở chỗ cần đoán. */
export const Guide = ({ d }: { d: string }) => (
  <path data-mark="asked" d={d} fill="none" stroke={COLORS.asked} strokeWidth={2} strokeDasharray="3 4" />
);

export const PointMark = ({ opacity }: { opacity?: number }) => (
  <circle
    data-mark="point"
    r={5}
    fill={COLORS.point}
    stroke={SURFACE}
    strokeWidth={1}
    opacity={opacity}
  />
);
