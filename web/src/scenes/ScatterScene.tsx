/**
 * Cảnh điểm của K-means trên dữ liệu khách hàng (KM-06, KM-09 đến KM-12, UI-09, UI-13).
 *
 * Mọi vị trí tính theo đơn vị tính toán rồi nhân với cùng một tỉ lệ ở cả hai trục, nên
 * điểm nhìn gần hơn đúng là điểm máy tính ra gần hơn. Đơn vị gốc chỉ dùng để ghi số và
 * để gửi tâm mới cho thuật toán.
 */
import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import customers from "../../../shared/data/customers.json";
import {
  fitScaling,
  identityScaling,
  toOriginal,
  toScaled,
  UNASSIGNED,
  type KMeansConfig,
  type KMeansFrame,
} from "../algorithms/kmeans";
import type { SceneModule } from "../types";
import {
  buildKMeansFrames,
  initialCentroidsOf,
  kmeansMetrics,
  KPicker,
  parseKMeansConfig,
  SceneStatus,
  type KMeansDataset,
} from "./kmeansScene";
import { useSceneSize } from "./useSceneSize";

const DATASET: KMeansDataset = {
  id: "customers",
  points: customers.points,
  initialCentroids: customers.initialCentroids,
  minK: 2,
  maxK: 6,
};
const [VISITS, SPEND] = customers.attributes;

const MAX_PLOT_WIDTH = 540;
const LEGEND_WIDTH = 190; // chú giải nằm cạnh hình khi đủ chỗ
const MARGIN = { top: 10, right: 12, bottom: 48, left: 54 };
const PADDING = 0.25; // khoảng trống quanh dữ liệu, theo độ lệch chuẩn
const FONT_SIZE = 13;

const DRAG_THRESHOLD = 4; // px; bấm mà không kéo thì giữ nguyên khung đang xem
const ARROW_STEP = [1, 25]; // mỗi lần nhấn mũi tên: 1 lần mua hoặc 25 nghìn đồng
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};

const INK = "#1f2430";
const MUTED = "#5a6172";
const GRID = "#e4e6ec";

// Màu đã kiểm từng cặp, kể cả với người mù màu. Hình vẽ quanh gốc tọa độ, bán kính khoảng 1.
export const GROUP_STYLES = [
  { color: "#257de0", path: "M-1 0A1 1 0 1 0 1 0A1 1 0 1 0 -1 0Z" }, // tròn
  { color: "#f47230", path: "M-.9 -.9H.9V.9H-.9Z" }, // vuông
  { color: "#00b894", path: "M0 -1.2L1.15 .8H-1.15Z" }, // tam giác
  { color: "#a8327e", path: "M0 -1.3L1.3 0L0 1.3L-1.3 0Z" }, // thoi
  { color: "#b98af0", path: "M0 1.2L1.15 -.8H-1.15Z" }, // tam giác ngược
  { color: "#006b3c", path: "M-.4 -1.2H.4V-.4H1.2V.4H.4V1.2H-.4V.4H-1.2V-.4H-.4Z" }, // cộng
];
const UNASSIGNED_STYLE = { color: "#7d8494", path: GROUP_STYLES[0].path };

// ----- Đổi tọa độ -----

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

function createLayout(config: KMeansConfig, width: number, maxTicks: number) {
  const scaling = config.standardize ? fitScaling(DATASET.points) : identityScaling(2);
  const points = DATASET.points.map((p) => toScaled(p, scaling));
  // Tính cả tâm ban đầu để tâm không nằm ngoài hình. Tâm dời đi luôn nằm giữa các điểm.
  const all = [
    ...points,
    ...initialCentroidsOf(config, DATASET).map((c) => toScaled(c, scaling)),
  ];
  const bounds = [0, 1].map((d) => {
    const values = all.map((p) => p[d]);
    // Tâm bị kéo tới sát mép thì không cộng thêm khoảng trống, để trục không nới dần ra.
    const data = points.map((p) => p[d]);
    return {
      low: Math.min(Math.min(...data) - PADDING, ...values),
      high: Math.max(Math.max(...data) + PADDING, ...values),
    };
  });
  const [bx, by] = bounds;

  const unit = (width - MARGIN.left - MARGIN.right) / (bx.high - bx.low); // px mỗi đơn vị
  const bottom = MARGIN.top + (by.high - by.low) * unit;
  const x = (value: number) => MARGIN.left + (value - bx.low) * unit;
  const y = (value: number) => bottom - (value - by.low) * unit;
  const clamp = (value: number, d: number) =>
    Math.min(bounds[d].high, Math.max(bounds[d].low, value));

  const axis = (d: number, position: (value: number) => number) => {
    const { mean, std } = scaling;
    const original = (value: number) => value * std[d] + mean[d];
    return ticks(original(bounds[d].low), original(bounds[d].high), maxTicks).map((value) => ({
      value,
      position: position((value - mean[d]) / std[d]),
    }));
  };

  return {
    points,
    x,
    y,
    bottom,
    height: bottom + MARGIN.bottom,
    xTicks: axis(0, x),
    yTicks: axis(1, y),
    toScaled: (point: number[]) => toScaled(point, scaling),
    /** Giữ một điểm ở đơn vị gốc nằm trong hình. */
    inside: (point: number[]) => toOriginal(toScaled(point, scaling).map(clamp), scaling),
    /** Đổi vị trí trên hình (px) về đơn vị gốc, không cho ra ngoài hình. */
    fromPixels: (px: number, py: number) =>
      toOriginal(
        [(px - MARGIN.left) / unit + bx.low, (bottom - py) / unit + by.low].map(clamp),
        scaling,
      ),
  };
}

// ----- Vẽ -----

const smooth = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function CustomerMark({ label, opacity }: { label: number; opacity: number }) {
  const { color, path } = label === UNASSIGNED ? UNASSIGNED_STYLE : GROUP_STYLES[label];
  return (
    <path
      data-mark={label === UNASSIGNED ? "unassigned" : `group-${label + 1}`}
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
        data-mark="centroid"
        d={path}
        transform="scale(13)"
        fill="#ffffff"
        stroke={color}
        strokeWidth={3.5}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      <text
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={FONT_SIZE}
        fontWeight={700}
        fill={INK}
      >
        {index + 1}
      </text>
    </>
  );
}

const AskedMark = () => (
  <circle data-mark="asked" r={12} fill="none" stroke={INK} strokeWidth={2} strokeDasharray="4 3" />
);

function LegendItem({ children, text }: { children: ReactNode; text: string }) {
  return (
    <li>
      <svg width={36} height={34} viewBox="-18 -17 36 34" aria-hidden="true">
        {children}
      </svg>
      {text}
    </li>
  );
}

const Scene: SceneModule<KMeansConfig, KMeansFrame>["Scene"] = ({
  config,
  from,
  to,
  t,
  onEditStart,
  onConfigChange,
}) => {
  const { ref, width, narrow } = useSceneSize<HTMLElement>();
  const beside = width >= MAX_PLOT_WIDTH + LEGEND_WIDTH;
  const plotWidth = Math.min(width, MAX_PLOT_WIDTH);
  const layout = useMemo(
    () => createLayout(config, plotWidth, narrow ? 4 : 6),
    [config, plotWidth, narrow],
  );
  const { points, x, y, bottom, height, xTicks, yTicks } = layout;
  const right = plotWidth - MARGIN.right;

  const progress = smooth(t);
  const shown = t < 1 ? from : to;
  const { highlight, hideCentroids } = config;
  const hasUnassigned = [from, to].some((frame) => frame.labels.includes(UNASSIGNED));

  // ----- Dời tâm (KM-11, KM-12). Tâm đang dời giữ ở đơn vị gốc, thả ra mới báo lên. -----
  const editable = Boolean(onConfigChange && config.controls?.dragCentroids);
  const [draft, setDraft] = useState<number[][] | null>(null);
  const draftNow = useRef<number[][] | null>(null); // bản mới nhất, vì sự kiện tới nhanh hơn lượt vẽ
  const press = useRef<{ x: number; y: number; dragging: boolean } | null>(null);
  const svg = useRef<SVGSVGElement>(null);

  const updateDraft = (next: number[][] | null) => {
    draftNow.current = next;
    setDraft(next);
  };
  const moveCentroid = (index: number, place: (current: number[]) => number[]) => {
    if (!draftNow.current) onEditStart?.();
    const current = draftNow.current ?? initialCentroidsOf(config, DATASET);
    updateDraft(current.map((c, i) => (i === index ? place(c) : c)));
  };
  const commit = () => {
    const next = draftNow.current;
    if (!next) return;
    updateDraft(null);
    onConfigChange?.({ ...config, initialCentroids: next });
  };

  const handlersFor = (index: number) => ({
    onPointerDown(event: PointerEvent<SVGGElement>) {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      press.current = { x: event.clientX, y: event.clientY, dragging: false };
    },
    onPointerMove(event: PointerEvent<SVGGElement>) {
      const start = press.current;
      if (!start || !svg.current) return;
      const distance = Math.hypot(event.clientX - start.x, event.clientY - start.y);
      if (!start.dragging && distance < DRAG_THRESHOLD) return;
      start.dragging = true;
      const box = svg.current.getBoundingClientRect();
      const target = layout.fromPixels(event.clientX - box.left, event.clientY - box.top);
      moveCentroid(index, () => target);
    },
    onPointerUp() {
      if (press.current?.dragging) commit();
      press.current = null;
    },
    onPointerCancel() {
      if (press.current?.dragging) updateDraft(null);
      press.current = null;
    },
    onKeyDown(event: KeyboardEvent<SVGGElement>) {
      const arrow = ARROWS[event.key];
      if (arrow) {
        event.preventDefault();
        moveCentroid(index, (c) => layout.inside(c.map((v, d) => v + arrow[d] * ARROW_STEP[d])));
      } else if (event.key === "Enter") {
        commit();
      }
    },
    onBlur: commit,
  });

  const centroidAt = (index: number): number[] =>
    draft
      ? layout.toScaled(draft[index])
      : from.centroids[index].map((value, d) => mix(value, to.centroids[index][d], progress));

  return (
    <figure ref={ref} className={beside ? "scene scene-beside" : "scene"}>
      <svg
        ref={svg}
        width={plotWidth}
        height={height}
        role={editable ? "group" : "img"}
        aria-label={
          `${points.length} khách theo số lần mua và số tiền trung bình mỗi lần` +
          (hideCentroids ? "" : `, cùng ${config.k} tâm cụm`)
        }
      >
        <g fontSize={FONT_SIZE} fill={MUTED}>
          {xTicks.map(({ value, position }) => (
            <g key={value}>
              <line x1={position} x2={position} y1={MARGIN.top} y2={bottom} stroke={GRID} />
              <text data-tick="x" x={position} y={bottom + 18} textAnchor="middle">
                {value}
              </text>
            </g>
          ))}
          {yTicks.map(({ value, position }) => (
            <g key={value}>
              <line x1={MARGIN.left} x2={right} y1={position} y2={position} stroke={GRID} />
              <text
                data-tick="y"
                x={MARGIN.left - 8}
                y={position}
                textAnchor="end"
                dominantBaseline="central"
              >
                {value}
              </text>
            </g>
          ))}
          <text x={(MARGIN.left + right) / 2} y={bottom + 40} textAnchor="middle">
            {VISITS.label}
          </text>
          <text
            transform={`translate(14 ${(MARGIN.top + bottom) / 2}) rotate(-90)`}
            textAnchor="middle"
          >
            {`${SPEND.label} (${SPEND.unit})`}
          </text>
        </g>

        {points.map((point, i) => {
          const before = from.labels[i];
          const after = to.labels[i];
          const [count, amount] = DATASET.points[i];
          return (
            <g key={i} data-point="" transform={`translate(${x(point[0])} ${y(point[1])})`}>
              <title>{`${count} ${VISITS.unit}, trung bình ${amount} ${SPEND.unit}`}</title>
              {before === after ? (
                <CustomerMark label={after} opacity={1} />
              ) : (
                <>
                  <CustomerMark label={before} opacity={1 - progress} />
                  <CustomerMark label={after} opacity={progress} />
                </>
              )}
              {i === highlight && <AskedMark />}
            </g>
          );
        })}

        {!hideCentroids &&
          from.centroids.map((_, index) => {
            const position = centroidAt(index);
            const place = { transform: `translate(${x(position[0])} ${y(position[1])})` };
            if (!editable) {
              return (
                <g key={index} data-centroid={index + 1} {...place}>
                  <title>{`Tâm nhóm ${index + 1}`}</title>
                  <CentroidMark index={index} />
                </g>
              );
            }
            const [count, amount] = (draft ?? initialCentroidsOf(config, DATASET))[index];
            return (
              <g
                key={index}
                data-centroid={index + 1}
                data-owns-keys=""
                className="centroid-handle"
                tabIndex={0}
                role="button"
                aria-roledescription="tâm dời được"
                aria-label={
                  `Tâm nhóm ${index + 1}, bắt đầu ở ${Math.round(count)} ${VISITS.unit}, ` +
                  `${Math.round(amount)} ${SPEND.unit}. Dùng phím mũi tên để dời, Enter để tính lại`
                }
                {...place}
                {...handlersFor(index)}
              >
                <circle className="centroid-focus" r={22} />
                <CentroidMark index={index} />
              </g>
            );
          })}
      </svg>

      <figcaption>
        <ul className="legend" aria-label="Chú giải">
          {hasUnassigned && (
            <LegendItem text={hideCentroids ? "Khách" : "Khách chưa gán nhóm"}>
              <CustomerMark label={UNASSIGNED} opacity={1} />
            </LegendItem>
          )}
          {!hideCentroids &&
            from.centroids.map((_, index) => (
              <LegendItem
                key={index}
                text={`Khách nhóm ${index + 1}${shown.emptyClusters.includes(index) ? " (đang trống)" : ""}`}
              >
                <CustomerMark label={index} opacity={1} />
              </LegendItem>
            ))}
          {!hideCentroids && (
            <LegendItem text="Hình lớn có số: tâm của nhóm đó">
              <CentroidMark index={0} />
            </LegendItem>
          )}
          {highlight !== undefined && (
            <LegendItem text="Khách trong câu hỏi">
              <AskedMark />
            </LegendItem>
          )}
        </ul>
        <SceneStatus frame={shown} group="nhóm" member="khách" />
      </figcaption>
    </figure>
  );
};

export const scatterScene: SceneModule<KMeansConfig, KMeansFrame> = {
  parseConfig: (raw) => parseKMeansConfig(raw, DATASET),
  buildFrames: (config) => buildKMeansFrames(config, DATASET),
  roundOf: (frame) => frame.iteration,
  metrics: (config, frame) => kmeansMetrics(config, frame, "Số nhóm K", 1),
  Scene,
  Controls: (props) => <KPicker label="Số nhóm K" {...props} />,
};
