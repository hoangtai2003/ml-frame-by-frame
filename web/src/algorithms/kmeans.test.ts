// So bản TypeScript với kết quả bản Python: AT-02 đến AT-05, AT-18, AT-29, AT-31.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  runKMeans,
  squaredDistance,
  toOriginal,
  toScaled,
  type KMeansFrame,
  type Scaling,
} from "./kmeans";

interface Dataset {
  points: number[][];
  initialCentroids: Record<string, number[][]>;
}
interface ExpectedRun {
  scaling: Scaling;
  frames: KMeansFrame[];
}
interface EdgeCase extends ExpectedRun {
  name: string;
  points: number[][];
  initialCentroids: number[][];
  standardize: boolean;
  maxIterations: number;
}

function load<T>(path: string): T {
  const url = new URL(`../../../shared/${path}`, import.meta.url);
  return JSON.parse(readFileSync(url, "utf-8")) as T;
}

const customers = load<Dataset>("data/customers.json");
const image = load<Dataset>("data/sample-image.json");
const expected = load<{ customers: Record<string, ExpectedRun>; edgeCases: EdgeCase[] }>(
  "expected/kmeans.json",
);
const expectedImage = load<Record<string, { frameCount: number; lastFrame: KMeansFrame }>>(
  "expected/kmeans-image.json",
);

const TOLERANCE = 1e-6;
const customerKs = ["2", "3", "4", "5", "6"];
const imageKs = ["2", "3", "4", "5", "6", "7", "8"];

function expectClose(actual: number[], wanted: number[]) {
  expect(actual).toHaveLength(wanted.length);
  actual.forEach((x, i) => expect(Math.abs(x - wanted[i])).toBeLessThanOrEqual(TOLERANCE));
}

function expectSameFrame(actual: KMeansFrame, wanted: KMeansFrame) {
  const { centroids, inertia, ...rest } = actual;
  const { centroids: wantedCentroids, inertia: wantedInertia, ...wantedRest } = wanted;
  expect(rest).toEqual(wantedRest);
  expect(centroids).toHaveLength(wantedCentroids.length);
  centroids.forEach((c, i) => expectClose(c, wantedCentroids[i]));
  if (wantedInertia === null) {
    expect(inertia).toBeNull();
  } else {
    // Sai số tương đối khi tổng lớn, vì tổng của ảnh lên tới hàng triệu.
    const allowed = TOLERANCE * Math.max(1, wantedInertia);
    expect(Math.abs(inertia! - wantedInertia)).toBeLessThanOrEqual(allowed);
  }
}

function expectSameRun(actual: ExpectedRun, wanted: ExpectedRun) {
  expectClose(actual.scaling.mean, wanted.scaling.mean);
  expectClose(actual.scaling.std, wanted.scaling.std);
  expect(actual.frames).toHaveLength(wanted.frames.length);
  actual.frames.forEach((frame, i) => expectSameFrame(frame, wanted.frames[i]));
}

const runCustomers = (k: string, maxIterations?: number) =>
  runKMeans(customers.points, customers.initialCentroids[k], {
    standardize: true,
    maxIterations,
  });

it("file kết quả có đủ mọi K", () => {
  expect(Object.keys(expected.customers)).toEqual(customerKs);
  expect(Object.keys(expectedImage)).toEqual(imageKs);
  expect(expected.edgeCases.length).toBeGreaterThan(0);
});

describe("AT-02: mọi khung khớp bản Python", () => {
  it.each(customerKs)("khách hàng, K = %s", (k) => {
    expectSameRun(runCustomers(k), expected.customers[k]);
  });

  it.each(expected.edgeCases)("$name", (c) => {
    const { standardize, maxIterations } = c;
    expectSameRun(runKMeans(c.points, c.initialCentroids, { standardize, maxIterations }), c);
  });
});

describe("AT-18: khung cuối của ảnh mẫu khớp bản Python", () => {
  it.each(imageKs)("K = %s", (k) => {
    const { frames } = runKMeans(image.points, image.initialCentroids[k], {
      standardize: false,
    });
    expect(frames).toHaveLength(expectedImage[k].frameCount);
    expectSameFrame(frames[frames.length - 1], expectedImage[k].lastFrame);
  });
});

it("AT-03: điểm cách đều hai tâm vào tâm có số thứ tự nhỏ hơn", () => {
  const points = [[0, 0], [1, 0], [2, 0]];
  for (const centroids of [[[0, 0], [2, 0]], [[2, 0], [0, 0]]]) {
    expect(runKMeans(points, centroids, { standardize: false }).frames[1].labels[1]).toBe(0);
  }
});

it("AT-04: nhóm trống giữ nguyên tâm và được báo", () => {
  const centroids = [...customers.initialCentroids["2"], [10_000, 100_000]];
  const { frames } = runKMeans(customers.points, centroids, { standardize: true });
  for (const frame of frames.slice(1)) {
    expect(frame.emptyClusters).toEqual([2]);
    expect(frame.centroids[2]).toEqual(frames[0].centroids[2]);
  }
  expect(frames.at(-1)!.status).toBe("converged");
});

it.each(customerKs)("AT-05: tổng bình phương khoảng cách không tăng, K = %s", (k) => {
  const values = runCustomers(k).frames.slice(1).map((f) => f.inertia!);
  for (let i = 1; i < values.length; i++) {
    expect(values[i]).toBeLessThanOrEqual(values[i - 1] + 1e-9);
  }
});

it("AT-29: dừng ở khung gán khi ổn định, ở khung dời tâm khi chạm giới hạn", () => {
  expect(runCustomers("3").frames.at(-1)).toMatchObject({ phase: "assign", status: "converged" });
  const limited = runCustomers("3", 1).frames;
  expect(limited).toHaveLength(3);
  expect(limited[2]).toMatchObject({ iteration: 1, phase: "move", status: "limit" });
});

it("AT-31: tâm đặt trùng một khách thì khoảng cách ở khung 0 bằng 0", () => {
  const customer = customers.points[7];
  const { frames, scaling } = runKMeans(customers.points, [customer, customers.points[0]], {
    standardize: true,
  });
  const centroid = frames[0].centroids[0];
  expect(squaredDistance(toScaled(customer, scaling), centroid)).toBe(0);
  expectClose(toOriginal(centroid, scaling), customer);
});

it.each([
  { name: "không có điểm", points: [], centroids: [[0, 0]], maxIterations: 50 },
  { name: "không có tâm", points: [[0, 0]], centroids: [], maxIterations: 50 },
  { name: "khác số thuộc tính", points: [[0, 0]], centroids: [[0]], maxIterations: 50 },
  { name: "giá trị không hữu hạn", points: [[0, NaN]], centroids: [[0, 0]], maxIterations: 50 },
  { name: "giới hạn vòng lặp bằng 0", points: [[0, 0]], centroids: [[0, 0]], maxIterations: 0 },
])("từ chối đầu vào sai: $name", ({ points, centroids, maxIterations }) => {
  expect(() => runKMeans(points, centroids, { standardize: false, maxIterations })).toThrow(
    RangeError,
  );
});
