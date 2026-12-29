/**
 * K-means viết từ đầu, trả về mọi khung của thuật toán (KM-01 đến KM-08 trong SRS).
 *
 * Bản dịch của python/algorithms/kmeans.py. Hai bản phải cộng số theo cùng thứ tự để
 * mọi khung khớp nhau, nên sửa bên này thì phải sửa bên kia.
 *
 * Đầu vào dùng đơn vị gốc, khung đi ra dùng đơn vị tính toán. runKMeans là nơi duy
 * nhất đổi đơn vị.
 */

export type Point = readonly number[];

/** Cách đổi đơn vị: tính toán = (gốc - mean) / std. */
export interface Scaling {
  mean: number[];
  std: number[];
}

export interface KMeansFrame {
  iteration: number;
  phase: "start" | "assign" | "move";
  centroids: number[][]; // đơn vị tính toán; mỗi tâm 2 số (khách) hoặc 3 số (màu)
  labels: number[]; // -1 khi chưa gán
  inertia: number | null; // null khi chưa gán
  emptyClusters: number[];
  status: "running" | "converged" | "limit";
}

/** Cấu hình cảnh của K-means trong bài học. */
export interface KMeansConfig {
  dataset: string; // "customers" hoặc "sample-image"
  k: number;
  initialCentroids: "dataset" | number[][]; // đơn vị gốc
  standardize: boolean; // khách hàng: true, ảnh: false
  maxIterations?: number; // mặc định 50
  highlight?: number; // số thứ tự khách được khoanh, cho câu dự đoán
  hideCentroids?: boolean; // các bước đầu chưa nói tới tâm cụm
  controls?: {
    k?: { min: number; max: number };
    dragCentroids?: boolean;
  };
}
export interface KMeansOptions {
  standardize: boolean;
  maxIterations?: number;
}

export interface KMeansResult {
  scaling: Scaling;
  frames: KMeansFrame[];
}

export const UNASSIGNED = -1;
export const DEFAULT_MAX_ITERATIONS = 50;

/** Trung bình và độ lệch chuẩn (chia cho n) của từng thuộc tính (KM-01). */
export function fitScaling(points: readonly Point[]): Scaling {
  const n = points.length;
  const mean: number[] = [];
  const std: number[] = [];
  for (let d = 0; d < points[0].length; d++) {
    let total = 0;
    for (const p of points) total += p[d];
    const m = total / n;

    let squares = 0;
    for (const p of points) {
      const diff = p[d] - m;
      squares += diff * diff;
    }

    // So trực tiếp các giá trị, vì sai số làm tròn có thể cho độ lệch chuẩn rất nhỏ
    // thay vì đúng bằng 0.
    const constant = points.every((p) => p[d] === points[0][d]);
    mean.push(m);
    std.push(constant ? 1 : Math.sqrt(squares / n));
  }
  return { mean, std };
}

export function identityScaling(dimensions: number): Scaling {
  return {
    mean: new Array<number>(dimensions).fill(0),
    std: new Array<number>(dimensions).fill(1),
  };
}

export function toScaled(point: Point, { mean, std }: Scaling): number[] {
  return point.map((x, d) => (x - mean[d]) / std[d]);
}

export function toOriginal(point: Point, { mean, std }: Scaling): number[] {
  return point.map((x, d) => x * std[d] + mean[d]);
}

export function squaredDistance(a: Point, b: Point): number {
  let total = 0;
  for (let d = 0; d < a.length; d++) {
    const diff = a[d] - b[d];
    total += diff * diff;
  }
  return total;
}

/** Tâm gần nhất của từng điểm; cách đều thì lấy số thứ tự nhỏ hơn (KM-02, KM-03). */
function assignLabels(points: readonly Point[], centroids: readonly Point[]): number[] {
  return points.map((p) => {
    let best = 0;
    let bestDistance = squaredDistance(p, centroids[0]);
    for (let c = 1; c < centroids.length; c++) {
      const distance = squaredDistance(p, centroids[c]);
      if (distance < bestDistance) {
        best = c;
        bestDistance = distance;
      }
    }
    return best;
  });
}

/** Trung bình của từng nhóm; nhóm trống giữ nguyên tâm (KM-04, KM-06). */
function moveCentroids(
  points: readonly Point[],
  labels: readonly number[],
  centroids: readonly Point[],
): number[][] {
  const totals = centroids.map((c) => new Array<number>(c.length).fill(0));
  const counts = new Array<number>(centroids.length).fill(0);
  points.forEach((p, i) => {
    const label = labels[i];
    counts[label]++;
    for (let d = 0; d < p.length; d++) totals[label][d] += p[d];
  });
  return centroids.map((old, c) =>
    counts[c] > 0 ? totals[c].map((t) => t / counts[c]) : [...old],
  );
}

/** Tổng bình phương khoảng cách từ mỗi điểm tới tâm nhóm của nó (KM-08). */
function computeInertia(
  points: readonly Point[],
  labels: readonly number[],
  centroids: readonly Point[],
): number {
  let total = 0;
  points.forEach((p, i) => {
    total += squaredDistance(p, centroids[labels[i]]);
  });
  return total;
}

function findEmptyClusters(labels: readonly number[], k: number): number[] {
  const used = new Set(labels);
  return Array.from({ length: k }, (_, c) => c).filter((c) => !used.has(c));
}

/** Chạy K-means và trả về mọi khung theo thứ tự (KM-05, KM-07). */
export function runKMeans(
  points: readonly Point[],
  initialCentroids: readonly Point[],
  { standardize, maxIterations = DEFAULT_MAX_ITERATIONS }: KMeansOptions,
): KMeansResult {
  validate(points, initialCentroids, maxIterations);

  const scaling = standardize ? fitScaling(points) : identityScaling(points[0].length);
  const data = points.map((p) => toScaled(p, scaling));
  let centroids = initialCentroids.map((c) => toScaled(c, scaling));
  const k = centroids.length;

  let labels = new Array<number>(data.length).fill(UNASSIGNED);
  const frames: KMeansFrame[] = [
    {
      iteration: 0,
      phase: "start",
      centroids,
      labels,
      inertia: null,
      emptyClusters: [],
      status: "running",
    },
  ];

  for (let iteration = 1; iteration <= maxIterations; iteration++) {
    const previous = labels;
    labels = assignLabels(data, centroids);
    const emptyClusters = findEmptyClusters(labels, k);
    // Ở vòng 1, previous toàn -1 nên không bao giờ bằng labels.
    const converged = labels.every((label, i) => label === previous[i]);
    frames.push({
      iteration,
      phase: "assign",
      centroids,
      labels,
      inertia: computeInertia(data, labels, centroids),
      emptyClusters,
      status: converged ? "converged" : "running",
    });
    if (converged) break;

    centroids = moveCentroids(data, labels, centroids);
    frames.push({
      iteration,
      phase: "move",
      centroids,
      labels,
      inertia: computeInertia(data, labels, centroids),
      emptyClusters,
      status: iteration === maxIterations ? "limit" : "running",
    });
  }

  return { scaling, frames };
}

function validate(
  points: readonly Point[],
  centroids: readonly Point[],
  maxIterations: number,
): void {
  if (points.length === 0 || points[0].length === 0) {
    throw new RangeError("Cần ít nhất một điểm có ít nhất một thuộc tính.");
  }
  if (centroids.length === 0) {
    throw new RangeError("Cần ít nhất một tâm ban đầu.");
  }
  const dimensions = points[0].length;
  for (const row of [...points, ...centroids]) {
    if (row.length !== dimensions) {
      throw new RangeError("Mọi điểm và tâm phải có cùng số thuộc tính.");
    }
    if (!row.every(Number.isFinite)) {
      throw new RangeError("Mọi giá trị phải là số hữu hạn.");
    }
  }
  if (!Number.isInteger(maxIterations) || maxIterations < 1) {
    throw new RangeError("Số vòng lặp tối đa phải là số nguyên từ 1 trở lên.");
  }
}
