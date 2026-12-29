/**
 * Cảnh điểm của K-means trên dữ liệu khách hàng (KM-06, KM-09, KM-10, UI-04, UI-09).
 *
 * Mọi vị trí tính theo đơn vị tính toán rồi nhân với cùng một tỉ lệ ở cả hai trục, nên
 * điểm nhìn gần hơn đúng là điểm máy tính ra gần hơn. Đơn vị gốc chỉ dùng để ghi số.
 */
import { useMemo } from "react";
import customers from "../../../shared/data/customers.json";
import {
  fitScaling,
  identityScaling,
  runKMeans,
  toScaled,
  UNASSIGNED,
  type KMeansConfig,
  type KMeansFrame,
  type Point,
} from "../algorithms/kmeans";
import type { SceneModule } from "../types";

const K_MIN = 2;
const K_MAX = 6;

const WIDTH = 640;
const MARGIN = { top: 12, right: 16, bottom: 52, left: 64 };
const PADDING = 0.25; // khoảng trống quanh dữ liệu, theo độ lệch chuẩn

const INK = "#191919";
const MUTED = "#666666";
const GRID = "#e6e6e6";
const UNASSIGNED_COLOR = "#8a8a8a";

// Màu đã kiểm từng cặp, kể cả với người mù màu. Hình vẽ quanh gốc tọa độ, bán kính khoảng 1.
export const GROUP_STYLES = [
  { color: "#257de0", path: "M-1 0A1 1 0 1 0 1 0A1 1 0 1 0 -1 0Z" }, // tròn
  { color: "#f47230", path: "M-.9 -.9H.9V.9H-.9Z" }, // vuông
  { color: "#00b894", path: "M0 -1.2L1.15 .8H-1.15Z" }, // tam giác
  { color: "#a8327e", path: "M0 -1.3L1.3 0L0 1.3L-1.3 0Z" }, // thoi
  { color: "#b98af0", path: "M0 1.2L1.15 -.8H-1.15Z" }, // tam giác ngược
  { color: "#006b3c", path: "M-.4 -1.2H.4V-.4H1.2V.4H.4V1.2H-.4V.4H-1.2V-.4H-.4Z" }, // cộng
];
const UNASSIGNED_STYLE = { color: UNASSIGNED_COLOR, path: GROUP_STYLES[0].path };

const styleOf = (label: number) =>
  label === UNASSIGNED ? UNASSIGNED_STYLE : GROUP_STYLES[label];

// ----- Cấu hình -----

function fail(message: string): never {
  throw new Error(`Cấu hình cảnh K-means sai: ${message}`);
}

function parseConfig(raw: unknown): KMeansConfig {
  if (typeof raw !== "object" || raw === null) fail("phải là một đối tượng.");
  const { dataset, k, initialCentroids, standardize, maxIterations, controls } =
    raw as Partial<KMeansConfig>;

  if (dataset !== "customers") fail('dataset phải là "customers".');
  if (typeof k !== "number" || !Number.isInteger(k) || k < K_MIN || k > K_MAX) {
    fail(`k phải là số nguyên từ ${K_MIN} đến ${K_MAX}.`);
  }
  if (typeof standardize !== "boolean") fail("standardize phải là true hoặc false.");
  if (maxIterations !== undefined && (!Number.isInteger(maxIterations) || maxIterations < 1)) {
    fail("maxIterations phải là số nguyên từ 1 trở lên.");
  }
  if (initialCentroids !== "dataset") {
    const valid =
      Array.isArray(initialCentroids) &&
      initialCentroids.length === k &&
      initialCentroids.every(
        (c) => Array.isArray(c) && c.length === 2 && c.every(Number.isFinite),
      );
    if (!valid) fail('initialCentroids phải là "dataset" hoặc k tâm, mỗi tâm 2 số.');
  }
  return { dataset, k, initialCentroids, standardize, maxIterations, controls };
}

function initialCentroidsOf(config: KMeansConfig): number[][] {
  if (config.initialCentroids !== "dataset") return config.initialCentroids;
  return (customers.initialCentroids as Record<string, number[][]>)[config.k];
}

function buildFrames(config: KMeansConfig): KMeansFrame[] {
  const { standardize, maxIterations } = config;
  return runKMeans(customers.points, initialCentroidsOf(config), { standardize, maxIterations })
    .frames;
}

// ----- Đổi tọa độ -----

/** Các mốc tròn 1, 2 hoặc 5 nhân lũy thừa của 10, nằm trong đoạn [low, high]. */
function ticks(low: number, high: number): number[] {
  const rough = (high - low) / 6;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = power * ([1, 2, 5, 10].find((m) => m * power >= rough) ?? 10);
  const first = Math.ceil(low / step);
  const count = Math.floor(high / step) - first + 1;
  return Array.from({ length: count }, (_, i) => (first + i) * step);
}

function createLayout(config: KMeansConfig) {
  const scaling = config.standardize ? fitScaling(customers.points) : identityScaling(2);
  const points = customers.points.map((p) => toScaled(p, scaling));
  // Tính cả tâm ban đầu để tâm không nằm ngoài hình. Tâm dời đi luôn nằm giữa các điểm.
  const all = [...points, ...initialCentroidsOf(config).map((c) => toScaled(c, scaling))];
  const bounds = [0, 1].map((d) => {
    const values = all.map((p) => p[d]);
    return { low: Math.min(...values) - PADDING, high: Math.max(...values) + PADDING };
  });
  const [bx, by] = bounds;

  const unit = (WIDTH - MARGIN.left - MARGIN.right) / (bx.high - bx.low); // px mỗi đơn vị
  const bottom = MARGIN.top + (by.high - by.low) * unit;
  const x = (value: number) => MARGIN.left + (value - bx.low) * unit;
  const y = (value: number) => bottom - (value - by.low) * unit;

  const axis = (d: number, position: (value: number) => number) => {
    const { mean, std } = scaling;
    const original = (value: number) => value * std[d] + mean[d];
    return ticks(original(bounds[d].low), original(bounds[d].high)).map((value) => ({
      value,
      position: position((value - mean[d]) / std[d]),
    }));
  };

  return { points, x, y, bottom, height: bottom + MARGIN.bottom, xTicks: axis(0, x), yTicks: axis(1, y) };
}

// ----- Vẽ -----

const smooth = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function CustomerMark({ label, opacity }: { label: number; opacity: number }) {
  const { color, path } = styleOf(label);
  return (
    <path
      d={path}
      transform="scale(5.5)"
      fill={color}
      stroke="#ffffff"
      strokeWidth={1}
      vectorEffect="non-scaling-stroke"
      opacity={opacity}
    />
  );
}

function CentroidMark({ index }: { index: number }) {
  const { color, path } = GROUP_STYLES[index];
  return (
    <>
      <path
        d={path}
        transform="scale(13)"
        fill="#ffffff"
        stroke={color}
        strokeWidth={3.5}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      <text textAnchor="middle" dominantBaseline="central" fontSize={13} fontWeight={700} fill={INK}>
        {index + 1}
      </text>
    </>
  );
}

function LegendItem({ children, text }: { children: React.ReactNode; text: string }) {
  return (
    <li style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <svg width={36} height={36} viewBox="-18 -18 36 36" aria-hidden="true">
        {children}
      </svg>
      {text}
    </li>
  );
}

const Scene: SceneModule<KMeansConfig, KMeansFrame>["Scene"] = ({ config, from, to, t }) => {
  const layout = useMemo(() => createLayout(config), [config]);
  const { points, x, y, bottom, height, xTicks, yTicks } = layout;
  const [visits, spend] = customers.attributes;
  const progress = smooth(t);
  const shown = t < 1 ? from : to;
  const hasUnassigned = [from, to].some((frame) => frame.labels.includes(UNASSIGNED));
  const right = WIDTH - MARGIN.right;

  const centroidAt = (index: number): Point =>
    from.centroids[index].map((value, d) => mix(value, to.centroids[index][d], progress));

  return (
    <figure style={{ margin: 0 }}>
      <svg
        viewBox={`0 0 ${WIDTH} ${height}`}
        width="100%"
        role="img"
        aria-label={`${points.length} khách và ${config.k} tâm cụm, theo số lần mua và số tiền trung bình mỗi lần`}
        style={{ display: "block" }}
      >
        <g fontSize={13} fill={MUTED}>
          {xTicks.map(({ value, position }) => (
            <g key={value}>
              <line x1={position} x2={position} y1={MARGIN.top} y2={bottom} stroke={GRID} />
              <text x={position} y={bottom + 18} textAnchor="middle">
                {value}
              </text>
            </g>
          ))}
          {yTicks.map(({ value, position }) => (
            <g key={value}>
              <line x1={MARGIN.left} x2={right} y1={position} y2={position} stroke={GRID} />
              <text x={MARGIN.left - 8} y={position} textAnchor="end" dominantBaseline="central">
                {value}
              </text>
            </g>
          ))}
          <text x={(MARGIN.left + right) / 2} y={bottom + 42} textAnchor="middle">
            {visits.label}
          </text>
          <text transform={`translate(16 ${(MARGIN.top + bottom) / 2}) rotate(-90)`} textAnchor="middle">
            {`${spend.label} (${spend.unit})`}
          </text>
        </g>

        {points.map((point, i) => {
          const before = from.labels[i];
          const after = to.labels[i];
          const [count, amount] = customers.points[i];
          return (
            <g key={i} transform={`translate(${x(point[0])} ${y(point[1])})`}>
              <title>{`${count} ${visits.unit}, trung bình ${amount} ${spend.unit}`}</title>
              {before === after ? (
                <CustomerMark label={after} opacity={1} />
              ) : (
                <>
                  <CustomerMark label={before} opacity={1 - progress} />
                  <CustomerMark label={after} opacity={progress} />
                </>
              )}
            </g>
          );
        })}

        {from.centroids.map((_, index) => {
          const [cx, cy] = centroidAt(index);
          return (
            <g key={index} transform={`translate(${x(cx)} ${y(cy)})`}>
              <title>{`Tâm nhóm ${index + 1}`}</title>
              <CentroidMark index={index} />
            </g>
          );
        })}
      </svg>

      <ul
        aria-label="Chú giải"
        style={{ display: "flex", flexWrap: "wrap", gap: "0 16px", margin: 0, padding: 0, listStyle: "none" }}
      >
        {hasUnassigned && (
          <LegendItem text="Khách chưa gán nhóm">
            <CustomerMark label={UNASSIGNED} opacity={1} />
          </LegendItem>
        )}
        {from.centroids.map((_, index) => (
          <LegendItem
            key={index}
            text={`Khách nhóm ${index + 1}${shown.emptyClusters.includes(index) ? " (đang trống)" : ""}`}
          >
            <CustomerMark label={index} opacity={1} />
          </LegendItem>
        ))}
        <LegendItem text="Hình lớn có số: tâm của nhóm đó">
          <CentroidMark index={0} />
        </LegendItem>
      </ul>
    </figure>
  );
};

const oneDecimal = new Intl.NumberFormat("vi-VN", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export const scatterScene: SceneModule<KMeansConfig, KMeansFrame> = {
  parseConfig,
  buildFrames,
  roundOf: (frame) => frame.iteration,
  metrics: (config, frame) => [
    { id: "iteration", label: "Vòng lặp", value: String(frame.iteration) },
    { id: "k", label: "Số nhóm K", value: String(config.k) },
    {
      id: "inertia",
      label: "Tổng bình phương khoảng cách",
      value: frame.inertia === null ? "chưa có" : oneDecimal.format(frame.inertia),
    },
  ],
  Scene,
};
