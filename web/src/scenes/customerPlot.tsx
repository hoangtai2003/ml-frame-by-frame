/**
 * Đồ thị khách hàng dùng chung của các cảnh `scatter`, `shop`, `owner`: dữ liệu, tỉ lệ, trục và điểm.
 *
 * Mọi vị trí tính theo đơn vị tính toán rồi nhân với cùng một tỉ lệ ở cả hai trục, nên
 * điểm nhìn gần hơn đúng là điểm máy tính ra gần hơn (KM-09). Đơn vị gốc chỉ dùng để ghi số
 * và để gửi tâm mới cho thuật toán.
 */
import customers from "../../../shared/data/customers.json";
import {
  fitScaling,
  identityScaling,
  toOriginal,
  toScaled,
  UNASSIGNED,
  type KMeansConfig,
} from "../algorithms/kmeans";
import {
  buildKMeansFrames,
  initialCentroidsOf,
  kmeansMetrics,
  type KMeansDataset,
} from "./kmeansScene";
import { Axes, axisTitle, CHAR_WIDTH, LINE_HEIGHT, NEUTRAL, SURFACE, ticks } from "./plot";

export const DATASET: KMeansDataset = {
  id: "customers",
  points: customers.points,
  initialCentroids: customers.initialCentroids,
  minK: 2,
  maxK: 6,
};
export const [VISITS, SPEND] = customers.attributes;

/** Đồ thị ở các bước đầu: chưa gán nhóm, chưa nói tới tâm. */
export const POINTS_ONLY: KMeansConfig = {
  dataset: DATASET.id,
  k: 3,
  initialCentroids: "dataset",
  standardize: true,
  hideCentroids: true,
};
const START = buildKMeansFrames(POINTS_ONLY, DATASET)[0];
/** Ba ô chỉ số của các bước đầu, đều "chưa có". */
export const pointsOnlyMetrics = () => kmeansMetrics(POINTS_ONLY, START, "Số nhóm K", 1);

const MARGIN = { top: 10, right: 12, bottom: 48, left: 60 };
const SMALL_MARGIN = { top: 28, right: 10, bottom: 48, left: 38 };
// Tên trục ngắn, cho thẻ không đủ chỗ ghi tên đầy đủ trên một dòng.
const SHORT_VISITS = "Số lần mua";
const SHORT_SPEND = "Nghìn đồng mỗi lần";
const PADDING = 0.25; // khoảng trống quanh dữ liệu, theo độ lệch chuẩn

// Màu đã kiểm từng cặp, kể cả với người mù màu. Hình vẽ quanh gốc tọa độ, bán kính khoảng 1.
export const GROUP_STYLES = [
  { color: "#257de0", path: "M-1 0A1 1 0 1 0 1 0A1 1 0 1 0 -1 0Z" }, // tròn
  { color: "#f47230", path: "M-.9 -.9H.9V.9H-.9Z" }, // vuông
  { color: "#00b894", path: "M0 -1.2L1.15 .8H-1.15Z" }, // tam giác
  { color: "#a8327e", path: "M0 -1.3L1.3 0L0 1.3L-1.3 0Z" }, // thoi
  { color: "#b98af0", path: "M0 1.2L1.15 -.8H-1.15Z" }, // tam giác ngược
  { color: "#006b3c", path: "M-.4 -1.2H.4V-.4H1.2V.4H.4V1.2H-.4V.4H-1.2V-.4H-.4Z" }, // cộng
];
const UNASSIGNED_STYLE = { color: NEUTRAL, path: GROUP_STYLES[0].path };

export type CustomerLayout = ReturnType<typeof createLayout>;

/**
 * Đổi tọa độ giữa dữ liệu và hình rộng `width` px. `small` dành cho thẻ hẹp: tên trục dọc nằm
 * ngang ở trên thay vì dựng đứng bên trái, và tên trục rút ngắn nếu cần, để vùng vẽ rộng nhất.
 */
export function createLayout(config: KMeansConfig, width: number, maxTicks: number, small = false) {
  const margin = small ? SMALL_MARGIN : MARGIN;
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

  const unitFrom = (left: number) => (width - left - margin.right) / (bx.high - bx.low);
  let yTitle = axisTitle(
    SPEND.label,
    SPEND.unit,
    small ? width - 12 : (by.high - by.low) * unitFrom(margin.left),
  );
  if (small && yTitle.length > 1) yTitle = [SHORT_SPEND];
  const left = margin.left + (yTitle.length - 1) * LINE_HEIGHT;
  const right = width - margin.right;
  // Tên trục ngang nằm giữa vùng vẽ, nên chỗ trống tính theo bên phải, là bên hẹp hơn.
  const xTitleRoom = width - left + margin.right - 24;
  const xTitle = small && VISITS.label.length * CHAR_WIDTH > xTitleRoom ? SHORT_VISITS : VISITS.label;
  const unit = unitFrom(left); // px mỗi đơn vị
  const bottom = margin.top + (by.high - by.low) * unit;
  const x = (value: number) => left + (value - bx.low) * unit;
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
    left,
    right,
    top: margin.top,
    bottom,
    xTitle,
    yTitle,
    titleAbove: small,
    height: bottom + margin.bottom,
    xTicks: axis(0, x),
    yTicks: axis(1, y),
    toScaled: (point: number[]) => toScaled(point, scaling),
    /** Giữ một điểm ở đơn vị gốc nằm trong hình. */
    inside: (point: number[]) => toOriginal(toScaled(point, scaling).map(clamp), scaling),
    /** Đổi vị trí trên hình (px) về đơn vị gốc, không cho ra ngoài hình. */
    fromPixels: (px: number, py: number) =>
      toOriginal(
        [(px - left) / unit + bx.low, (bottom - py) / unit + by.low].map(clamp),
        scaling,
      ),
  };
}

export const smooth = (t: number) => t * t * (3 - 2 * t);

export function CustomerAxes({ layout }: { layout: CustomerLayout }) {
  return (
    <Axes
      left={layout.left}
      right={layout.right}
      top={layout.top}
      bottom={layout.bottom}
      xTicks={layout.xTicks}
      yTicks={layout.yTicks}
      xLabel={layout.xTitle}
      yTitle={layout.yTitle}
      titleAbove={layout.titleAbove}
    />
  );
}

export function CustomerTitle({ index }: { index: number }) {
  const [count, amount] = DATASET.points[index];
  return <title>{`${count} ${VISITS.unit}, trung bình ${amount} ${SPEND.unit}`}</title>;
}

export function CustomerMark({ label, opacity }: { label: number; opacity: number }) {
  const { color, path } = label === UNASSIGNED ? UNASSIGNED_STYLE : GROUP_STYLES[label];
  return (
    <path
      data-mark={label === UNASSIGNED ? "unassigned" : `group-${label + 1}`}
      d={path}
      transform="scale(5.5)"
      fill={color}
      stroke={SURFACE}
      strokeWidth={1}
      vectorEffect="non-scaling-stroke"
      opacity={opacity}
    />
  );
}
