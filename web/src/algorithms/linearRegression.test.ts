// So bản TypeScript với kết quả bản Python: AT-39 đến AT-41.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { runLinearRegression, valueAt, type Line, type LineFrame } from "./linearRegression";

interface Dataset {
  points: number[][];
  initialLine: Line;
}

function load<T>(path: string): T {
  const url = new URL(`../../../shared/${path}`, import.meta.url);
  return JSON.parse(readFileSync(url, "utf-8")) as T;
}

const datasets: Record<string, Dataset> = {
  apartments: load("data/apartments.json"),
  "hot-tea": load("data/hot-tea.json"),
};
const expected = load<{
  datasets: Record<string, LineFrame[]>;
  edgeCases: (Dataset & { name: string; frames: LineFrame[] })[];
}>("expected/linear-regression.json");

const names = Object.keys(datasets);
const TOLERANCE = 1e-6;
const run = ({ points, initialLine }: Dataset) => runLinearRegression(points, initialLine);

function expectClose(actual: number[], wanted: number[], tolerance = TOLERANCE) {
  expect(actual).toHaveLength(wanted.length);
  actual.forEach((x, i) => expect(Math.abs(x - wanted[i])).toBeLessThanOrEqual(tolerance));
}

const numbers = ({ line }: LineFrame) => [line.slope, line.intercept];

function expectSameFrames(actual: LineFrame[], wanted: LineFrame[]) {
  expect(actual.map((f) => [f.phase, f.sameX])).toEqual(wanted.map((f) => [f.phase, f.sameX]));
  actual.forEach((frame, i) => {
    expectClose(numbers(frame), numbers(wanted[i]));
    expectClose(frame.residuals, wanted[i].residuals);
    // Sai số tương đối khi tổng lớn, vì tổng của căn hộ lên tới hàng chục triệu.
    expectClose([frame.sse], [wanted[i].sse], TOLERANCE * Math.max(1, wanted[i].sse));
  });
}

describe("AT-39: mọi khung khớp bản Python", () => {
  it("file kết quả có đủ hai bộ dữ liệu", () => {
    expect(Object.keys(expected.datasets)).toEqual(names);
    expect(expected.edgeCases.length).toBeGreaterThan(0);
  });

  it.each(names)("%s", (name) => {
    expectSameFrames(run(datasets[name]), expected.datasets[name]);
  });

  it.each(expected.edgeCases)("$name", (c) => expectSameFrames(run(c), c.frames));
});

it.each(names)("AT-40: tổng không tăng, đường cuối không phụ thuộc đường đầu (%s)", (name) => {
  const { points } = datasets[name];
  const wanted = run(datasets[name])[2];
  const starts = [[20, 500], [-60, 9000], [0, 0], [500, -3000], numbers(wanted)];
  for (const [slope, intercept] of starts) {
    const frames = runLinearRegression(points, { slope, intercept });
    expect(frames).toHaveLength(3);
    expect(frames[1].sse).toBeLessThanOrEqual(frames[0].sse * (1 + 1e-9));
    expect(frames[2].sse).toBeLessThanOrEqual(frames[1].sse * (1 + 1e-9));
    expectClose(numbers(frames[2]), numbers(wanted));
  }
});

it("AT-41: mọi điểm có cùng x thì giữ độ dốc", () => {
  const frames = runLinearRegression([[0.1, 1], [0.1, 2], [0.1, 6]], { slope: 2, intercept: 0 });
  expect(frames.every((f) => f.sameX)).toBe(true);
  expect(frames[2].line).toEqual(frames[1].line);
  expect(frames[2].line.slope).toBe(2);
  expect(valueAt(frames[2].line, 0.1)).toBeCloseTo(3);
});

it.each([
  { name: "không có điểm", points: [], slope: 0 },
  { name: "chỉ có một điểm", points: [[1, 2]], slope: 0 },
  { name: "điểm thiếu số", points: [[1, 2], [3]], slope: 0 },
  { name: "giá trị không hữu hạn", points: [[1, 2], [3, NaN]], slope: 0 },
  { name: "đường không hữu hạn", points: [[1, 2], [3, 4]], slope: Infinity },
])("AT-41: từ chối đầu vào sai: $name", ({ points, slope }) => {
  expect(() => runLinearRegression(points, { slope, intercept: 0 })).toThrow(RangeError);
});
