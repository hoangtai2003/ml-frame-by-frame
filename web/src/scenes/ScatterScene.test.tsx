// Kiểm cảnh K-means bằng cách vẽ ra chuỗi HTML: KM-06, KM-09, KM-10, UI-04, UI-09.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import customers from "../../../shared/data/customers.json";
import { fitScaling, type KMeansConfig } from "../algorithms/kmeans";
import { GROUP_STYLES } from "./customerPlot";
import { reducedPixels, pixelScene } from "./PixelScene";
import { ticks } from "./plot";
import { scatterScene } from "./ScatterScene";

const { Scene, parseConfig, buildFrames, metrics, roundOf } = scatterScene;
const base: KMeansConfig = {
  dataset: "customers",
  k: 3,
  initialCentroids: "dataset",
  standardize: true,
};

function render(config: KMeansConfig, from: number, to: number, t: number) {
  const frames = buildFrames(config);
  return renderToStaticMarkup(<Scene config={config} from={frames[from]} to={frames[to]} t={t} />);
}

/** Vị trí 60 khách rồi tới các tâm, theo thứ tự vẽ. */
const positions = (html: string) =>
  [...html.matchAll(/<g data-(?:point|centroid)="\d?" transform="translate\(([\d.-]+) ([\d.-]+)\)"/g)].map((m) => [
    Number(m[1]),
    Number(m[2]),
  ]);

it("KM-09: một độ lệch chuẩn dài bằng nhau trên hai trục", () => {
  const drawn = positions(render(base, 0, 0, 1));
  expect(drawn).toHaveLength(60 + 3);
  const { std } = fitScaling(customers.points);
  const [a, b] = [0, 1].map((d) => {
    const values = customers.points.map((p) => p[d]);
    const i = values.indexOf(Math.min(...values));
    const j = values.indexOf(Math.max(...values));
    return Math.abs(drawn[j][d] - drawn[i][d]) / ((values[j] - values[i]) / std[d]);
  });
  expect(a).toBeCloseTo(b, 6);
});

it("tâm đi từ khung này sang khung kia theo t, khách đứng yên", () => {
  const [start, middle, end] = [0, 0.5, 1].map((t) => positions(render(base, 1, 2, t)));
  expect(middle.slice(0, 60)).toEqual(start.slice(0, 60));
  for (let c = 60; c < 63; c++) {
    expect(middle[c][0]).toBeCloseTo((start[c][0] + end[c][0]) / 2, 6);
    expect(middle[c][1]).toBeCloseTo((start[c][1] + end[c][1]) / 2, 6);
  }
  expect(end.slice(60)).not.toEqual(start.slice(60));
});

it("KM-10: sáu nhóm khác nhau cả màu lẫn hình", () => {
  expect(new Set(GROUP_STYLES.map((s) => s.color)).size).toBe(6);
  expect(new Set(GROUP_STYLES.map((s) => s.path)).size).toBe(6);
});

it.each([2, 3, 4, 5, 6])("UI-09: chú giải đủ mọi nhóm, K = %s", (k) => {
  const html = render({ ...base, k }, 0, 1, 0);
  for (let i = 1; i <= k; i++) expect(html).toContain(`Khách nhóm ${i}`);
  expect(html).toContain("Khách chưa gán nhóm");
  expect(render({ ...base, k }, 1, 2, 0)).not.toContain("Khách chưa gán nhóm");
});

it("KM-06: báo nhóm trống ở khung đã gán", () => {
  const config: KMeansConfig = {
    ...base,
    initialCentroids: [[17, 160], [30, 160], [200, 3000]],
  };
  expect(render(config, 0, 1, 0)).not.toContain("đang trống");
  expect(render(config, 0, 1, 1)).toContain("Khách nhóm 3 (đang trống)");
  expect(render(config, 0, 1, 1)).toContain("Nhóm 3 chưa có khách nào nên tâm đứng yên.");
});

it("UI-04: ô chỉ số theo khung", () => {
  const frames = buildFrames(base);
  const values = (i: number) => metrics(base, frames[i]).map((m) => m.value);
  expect(values(0)).toEqual(["0", "3", "chưa có"]);
  expect(values(frames.length - 1)).toEqual(["6", "3", "12,5"]);
});

it("roundOf không giảm qua các khung", () => {
  const rounds = buildFrames(base).map(roundOf);
  expect(rounds[0]).toBe(0);
  expect(rounds).toEqual([...rounds].sort((a, b) => a - b));
});

it("UI-13: mốc số tròn, không quá số mốc cho phép", () => {
  expect(ticks(-1.7, 42.7, 6)).toEqual([0, 10, 20, 30, 40]);
  expect(ticks(-16, 991, 6)).toEqual([0, 200, 400, 600, 800]);
  expect(ticks(-1.7, 42.7, 4)).toEqual([0, 20, 40]);
  expect(ticks(-16, 991, 4)).toEqual([0, 250, 500, 750]);
});

it("KM-13: chạm giới hạn vòng lặp thì ghi rõ là chưa hội tụ", () => {
  const config = { ...base, maxIterations: 1 };
  expect(render(config, 0, 2, 0)).not.toContain("chưa hội tụ");
  expect(render(config, 0, 2, 1)).toContain("chưa hội tụ");
});

it.each([2, 4, 8])("AT-19: ảnh rút màu có tối đa K màu ở mọi khung đã gán, K = %s", (k) => {
  const frames = pixelScene.buildFrames(
    pixelScene.parseConfig({
      dataset: "sample-image",
      k,
      initialCentroids: "dataset",
      standardize: false,
    }),
  );
  for (const frame of frames.slice(1)) {
    expect(new Set(reducedPixels(frame).map(String)).size).toBeLessThanOrEqual(k);
  }
});

describe("parseConfig", () => {
  it("nhận cấu hình đúng", () => {
    expect(parseConfig(base)).toMatchObject(base);
  });

  it.each([
    ["không phải đối tượng", null],
    ["sai dữ liệu", { ...base, dataset: "sample-image" }],
    ["K quá lớn", { ...base, k: 7 }],
    ["K không nguyên", { ...base, k: 2.5 }],
    ["thiếu standardize", { ...base, standardize: undefined }],
    ["thiếu tâm", { ...base, initialCentroids: [[1, 1]] }],
    ["tâm sai số chiều", { ...base, initialCentroids: [[1], [2], [3]] }],
    ["giới hạn bằng 0", { ...base, maxIterations: 0 }],
  ])("từ chối: %s", (_, raw) => {
    expect(() => parseConfig(raw)).toThrow("Cấu hình cảnh K-means sai");
  });
});
