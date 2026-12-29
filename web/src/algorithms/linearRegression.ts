/**
 * Linear regression viết từ đầu, trả về ba khung của thuật toán (LR-01 đến LR-08 trong SRS).
 *
 * Bản dịch của python/algorithms/linear_regression.py. Hai bản phải cộng số theo cùng thứ
 * tự để mọi khung khớp nhau, nên sửa bên này thì phải sửa bên kia. Mọi số dùng đơn vị gốc.
 */

export type XY = readonly number[]; // [x, y]

/** Đường thẳng y = slope * x + intercept. */
export interface Line {
  slope: number;
  intercept: number;
}

export interface LineFrame {
  phase: "start" | "shift" | "rotate";
  line: Line;
  residuals: number[]; // y thật trừ y trên đường
  sse: number; // tổng bình phương sai số
  sameX: boolean; // mọi điểm có cùng x nên không xoay được
}

/** Cấu hình cảnh đường thẳng trong bài học. */
export interface LineConfig {
  dataset: string; // "apartments" hoặc "hot-tea"
  initialLine: "dataset" | Line;
  movedPoint?: { index: number; y: number }; // điểm đã bị kéo, thay cho y gốc
  hideLine?: boolean; // các bước đầu chưa nói tới đường
  showSquares?: boolean;
  predictAt?: number; // x cần đọc giá trị trên đường
  xMax?: number; // kéo dài trục ngang ra ngoài vùng dữ liệu
  controls?: {
    dragLine?: boolean;
    dragPoint?: number; // số thứ tự của điểm kéo được
    toggleSquares?: boolean;
  };
}

export const valueAt = ({ slope, intercept }: Line, x: number): number => slope * x + intercept;

export function meanPoint(points: readonly XY[]): [number, number] {
  let totalX = 0;
  let totalY = 0;
  for (const [x, y] of points) {
    totalX += x;
    totalY += y;
  }
  return [totalX / points.length, totalY / points.length];
}

/** Đường có độ dốc cho trước và đi qua một điểm (LR-03). */
export const lineThrough = (slope: number, x: number, y: number): Line => ({
  slope,
  intercept: y - slope * x,
});

/** Độ dốc cho tổng bình phương sai số nhỏ nhất (LR-04). Cần ít nhất hai x khác nhau. */
function bestSlope(points: readonly XY[], meanX: number, meanY: number): number {
  let together = 0;
  let spread = 0;
  for (const [x, y] of points) {
    const dx = x - meanX;
    together += dx * (y - meanY);
    spread += dx * dx;
  }
  return together / spread;
}

/** Trả về đúng ba khung: bắt đầu, dịch, xoay (LR-06). */
export function runLinearRegression(points: readonly XY[], initialLine: Line): LineFrame[] {
  validate(points, initialLine);
  // So trực tiếp các giá trị, vì sai số làm tròn có thể cho tổng (x - trung bình)² rất nhỏ
  // thay vì đúng bằng 0.
  const sameX = points.every(([x]) => x === points[0][0]);
  const [meanX, meanY] = meanPoint(points);

  const shifted = lineThrough(initialLine.slope, meanX, meanY);
  const rotated = sameX
    ? shifted // LR-05
    : lineThrough(bestSlope(points, meanX, meanY), meanX, meanY);

  const frame = (phase: LineFrame["phase"], line: Line): LineFrame => {
    const residuals = points.map(([x, y]) => y - valueAt(line, x));
    let sse = 0;
    for (const residual of residuals) sse += residual * residual;
    return { phase, line, residuals, sse, sameX };
  };
  return [frame("start", initialLine), frame("shift", shifted), frame("rotate", rotated)];
}

function validate(points: readonly XY[], line: Line): void {
  if (points.length < 2) throw new RangeError("Cần ít nhất hai điểm.");
  if (points.some((p) => p.length !== 2)) {
    throw new RangeError("Mỗi điểm phải có đúng hai số.");
  }
  if (![line.slope, line.intercept, ...points.flat()].every(Number.isFinite)) {
    throw new RangeError("Mọi giá trị phải là số hữu hạn.");
  }
}
