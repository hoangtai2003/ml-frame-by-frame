/** Phần dùng chung của hai cảnh K-means: cấu hình, khung, ô chỉ số, bộ chọn K, lời báo. */
import { runKMeans, type KMeansConfig, type KMeansFrame } from "../algorithms/kmeans";
import { Button } from "../components/Button";
import type { Metric } from "../types";

export interface KMeansDataset {
  id: string;
  points: number[][];
  initialCentroids: Record<string, number[][]>;
  minK: number;
  maxK: number;
}

function fail(message: string): never {
  throw new Error(`Cấu hình cảnh K-means sai: ${message}`);
}

export function parseKMeansConfig(raw: unknown, dataset: KMeansDataset): KMeansConfig {
  if (typeof raw !== "object" || raw === null) fail("phải là một đối tượng.");
  const config = raw as Partial<KMeansConfig>;
  const { k, initialCentroids, standardize, maxIterations, highlight, controls } = config;
  const validK = (value: unknown): value is number =>
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= dataset.minK &&
    value <= dataset.maxK;

  if (config.dataset !== dataset.id) fail(`dataset phải là "${dataset.id}".`);
  if (!validK(k)) fail(`k phải là số nguyên từ ${dataset.minK} đến ${dataset.maxK}.`);
  if (typeof standardize !== "boolean") fail("standardize phải là true hoặc false.");
  if (maxIterations !== undefined && (!Number.isInteger(maxIterations) || maxIterations < 1)) {
    fail("maxIterations phải là số nguyên từ 1 trở lên.");
  }
  if (initialCentroids !== "dataset") {
    const size = dataset.points[0].length;
    const valid =
      Array.isArray(initialCentroids) &&
      initialCentroids.length === k &&
      initialCentroids.every(
        (c) => Array.isArray(c) && c.length === size && c.every(Number.isFinite),
      );
    if (!valid) fail(`initialCentroids phải là "dataset" hoặc k tâm, mỗi tâm ${size} số.`);
  }
  if (highlight !== undefined && !(highlight in dataset.points)) {
    fail("highlight phải là số thứ tự của một điểm.");
  }
  if (controls?.k && !(validK(controls.k.min) && validK(controls.k.max))) {
    fail("controls.k vượt quá các K có tâm ban đầu.");
  }
  return config as KMeansConfig;
}

export function initialCentroidsOf(config: KMeansConfig, dataset: KMeansDataset): number[][] {
  return config.initialCentroids === "dataset"
    ? dataset.initialCentroids[config.k]
    : config.initialCentroids;
}

export function buildKMeansFrames(config: KMeansConfig, dataset: KMeansDataset): KMeansFrame[] {
  const { standardize, maxIterations } = config;
  return runKMeans(dataset.points, initialCentroidsOf(config, dataset), {
    standardize,
    maxIterations,
  }).frames;
}

const NOT_YET = "chưa có";

export function kmeansMetrics(
  config: KMeansConfig,
  frame: KMeansFrame,
  kLabel: string,
  fractionDigits: number,
): Metric[] {
  const { hideCentroids, k } = config;
  const format = new Intl.NumberFormat("vi-VN", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
  return [
    { id: "iteration", label: "Vòng lặp", value: hideCentroids ? NOT_YET : `${frame.iteration}` },
    { id: "k", label: kLabel, value: hideCentroids ? NOT_YET : `${k}` },
    {
      id: "inertia",
      label: "Tổng bình phương khoảng cách",
      value: frame.inertia === null ? NOT_YET : format.format(frame.inertia),
    },
  ];
}

export function KPicker({
  label,
  config,
  onConfigChange,
}: {
  label: string;
  config: KMeansConfig;
  onConfigChange: (next: KMeansConfig) => void;
}) {
  const range = config.controls?.k;
  if (!range) return null;
  // Đổi K thì dùng tâm có sẵn của K mới (KM-11).
  const change = (k: number) => onConfigChange({ ...config, k, initialCentroids: "dataset" });
  return (
    <div className="k-picker" role="group" aria-label={label}>
      <span>{label}</span>
      <Button
        aria-label="Giảm K"
        disabled={config.k <= range.min}
        onClick={() => change(config.k - 1)}
      >
        −
      </Button>
      <output>{config.k}</output>
      <Button
        aria-label="Tăng K"
        disabled={config.k >= range.max}
        onClick={() => change(config.k + 1)}
      >
        +
      </Button>
    </div>
  );
}

/** Dòng giải thích dưới chú giải (KM-06, UI-12, KM-13). Luôn có mặt để máy đọc báo khi đổi. */
export function SceneStatus({
  frame,
  group,
  member,
}: {
  frame: KMeansFrame;
  group: string; // "nhóm" hoặc "màu"
  member: string; // "khách" hoặc "điểm ảnh"
}) {
  const names = frame.emptyClusters.map((index) => `${group} ${index + 1}`).join(", ");
  const empty =
    names && `${names[0].toUpperCase()}${names.slice(1)} chưa có ${member} nào nên tâm đứng yên.`;
  const limit =
    frame.status === "limit" &&
    `Đã dừng ở giới hạn ${frame.iteration} vòng, kết quả chưa hội tụ.`;
  return (
    <p className="scene-status" role="status">
      {[empty, limit].filter(Boolean).join(" ")}
    </p>
  );
}
