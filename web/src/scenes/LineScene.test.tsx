// Kiểm cảnh đường thẳng bằng cách vẽ ra chuỗi HTML: LR-09 đến LR-15, LR-17.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { valueAt, type LineConfig, type LineFrame } from "../algorithms/linearRegression";
import { lineScene } from "./LineScene";

const { Scene, Controls, parseConfig, buildFrames, metrics, roundOf } = lineScene;
const base: LineConfig = { dataset: "apartments", initialLine: "dataset" };
const tea: LineConfig = { dataset: "hot-tea", initialLine: "dataset" };

function draw(config: LineConfig, from: LineFrame, to: LineFrame, t: number) {
  return renderToStaticMarkup(<Scene config={config} from={from} to={to} t={t} />);
}
function render(config: LineConfig, from: number, to: number, t: number) {
  const frames = buildFrames(config);
  return draw(config, frames[from], frames[to], t);
}

/** Thuộc tính số của mọi phần tử có data-mark này trên hình, không tính chú giải. */
function marks(html: string, name: string) {
  const picture = html.slice(0, html.indexOf("<figcaption>"));
  return [...picture.matchAll(new RegExp(`<\\w+ data-mark="${name}"([^>]*)>`, "g"))].map((m) =>
    Object.fromEntries([...m[1].matchAll(/(\w+)="([\d.-]+)"/g)].map(([, k, v]) => [k, Number(v)])),
  );
}

it("LR-09: sai số nối từ điểm tới đường, dài đúng tỉ lệ với sai số của khung", () => {
  const frame = buildFrames(base)[1];
  const segments = marks(render(base, 0, 1, 1), "residual");
  expect(segments).toHaveLength(30);
  const scale = (segments[0].y2 - segments[0].y1) / frame.residuals[0];
  segments.forEach(({ x1, x2, y1, y2 }, i) => {
    expect(x1).toBe(x2);
    expect(y2 - y1).toBeCloseTo(frame.residuals[i] * scale, 6);
  });
});

it.each([base, tea])("LR-10: cạnh ô vuông bằng đoạn sai số và nằm sát đoạn đó ($dataset)", (config) => {
  for (const frame of [0, 2]) {
    const html = render({ ...config, showSquares: true }, frame, frame, 1);
    const [squares, segments] = [marks(html, "square"), marks(html, "residual")];
    expect(squares).toHaveLength(30);
    squares.forEach(({ x, y, width, height }, i) => {
      const { x1, y1, y2 } = segments[i];
      expect(width).toBe(height);
      expect(height).toBeCloseTo(Math.abs(y1 - y2), 6);
      expect(y).toBeCloseTo(Math.min(y1, y2), 6);
      expect(Math.min(Math.abs(x - x1), Math.abs(x + width - x1))).toBeCloseTo(0, 6);
    });
  }
  expect(render(config, 0, 0, 1)).not.toContain('data-mark="square"');
});

it("LR-11: đường đi đều theo t, và khi xoay luôn qua điểm trung bình", () => {
  const ends = [0, 0.5, 1].map((t) => marks(render(base, 0, 1, t), "line")[0]);
  expect(ends[1].y1).toBeCloseTo((ends[0].y1 + ends[2].y1) / 2, 6);
  expect(ends[1].y2).toBeCloseTo((ends[0].y2 + ends[2].y2) / 2, 6);
  for (const t of [0, 0.3, 0.7, 1]) {
    const html = render(base, 1, 2, t);
    const [{ x1, x2, y1, y2 }] = marks(html, "line");
    const at = html.match(/translate\(([\d.]+) ([\d.]+)\)"><title>Điểm trung bình/)!;
    const slope = (y2 - y1) / (x2 - x1);
    expect(y1 + slope * (Number(at[1]) - x1)).toBeCloseTo(Number(at[2]), 6);
  }
  expect(render(base, 0, 0, 1)).not.toContain('data-mark="mean"');
});

it("LR-13: ô chỉ số theo khung, có đơn vị", () => {
  const values = (config: LineConfig, i: number) =>
    metrics(config, buildFrames(config)[i]).map((m) => m.value);
  expect(values(base, 0)).toEqual([
    "20,0 triệu đồng/m²",
    "500 triệu đồng",
    "91.106.900 (triệu đồng)²",
  ]);
  expect(values(base, 2)).toEqual([
    "44,4 triệu đồng/m²",
    "449 triệu đồng",
    "3.076.470 (triệu đồng)²",
  ]);
  expect(values({ ...base, hideLine: true }, 0)).toEqual(["chưa có", "chưa có", "chưa có"]);
});

it("LR-14: đọc giá ở 70 m² trên đường, phần ngoài dữ liệu vẽ nét đứt", () => {
  const config = { ...base, predictAt: 70 };
  const price = valueAt(buildFrames(config)[2].line, 70);
  const label = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 }).format(price);
  expect(render(config, 1, 2, 1)).toContain(`>${label} triệu đồng</text>`);
  expect(render(config, 1, 2, 1)).toContain("Căn 70 m² cần đoán giá");
  expect(render({ ...config, hideLine: true }, 0, 0, 1)).toContain(">?</text>");
  expect(marks(render(base, 0, 0, 1), "line-outside")).toHaveLength(2);
});

it("LR-14: nhãn giá dài hơn đường gióng thì đơn vị xuống dòng, chữ vẫn đủ", () => {
  const label = (predictAt: number) =>
    render({ ...base, predictAt }, 2, 2, 1).match(/<text data-predicted=""[^>]*>(.*?)<\/text>/)![1];
  expect(label(70)).not.toContain("<tspan");
  expect(label(40).match(/<tspan/g)).toHaveLength(2);
  expect(label(40).replace(/<[^>]+>/g, "")).toMatch(/^[\d.]+ triệu đồng$/);
});

it("LR-15: báo khi mọi điểm có cùng x", () => {
  const message = "Mọi điểm có cùng giá trị ngang nên không tính được độ dốc.";
  const frame = buildFrames(base)[2];
  expect(draw(base, frame, frame, 1)).not.toContain(message);
  const stuck = { ...frame, sameX: true };
  expect(draw(base, stuck, stuck, 1)).toMatch(new RegExp(`role="status">${message}`));
});

it("LR-17: bật tắt ô vuông dùng lại đúng mảng khung, đặt lại thì tạo mảng mới", () => {
  const config = parseConfig({ ...base, controls: { toggleSquares: true } });
  const changed: LineConfig[] = [];
  const element = (Controls as (props: object) => { props: { onClick: () => void } })({
    config,
    onConfigChange: (next: LineConfig) => changed.push(next),
  });
  element.props.onClick();
  expect(changed[0].showSquares).toBe(true);
  expect(buildFrames(changed[0])).toBe(buildFrames(config));
  expect(buildFrames({ ...config })).not.toBe(buildFrames(config));
});

it("bài không có vòng lặp nên roundOf luôn là 0", () => {
  expect(buildFrames(base).map(roundOf)).toEqual([0, 0, 0]);
});

describe("parseConfig", () => {
  it("nhận cấu hình đúng", () => {
    const config = { ...base, movedPoint: { index: 3, y: 1000 }, predictAt: 70 };
    expect(parseConfig(config)).toMatchObject(config);
  });

  it.each([
    ["không phải đối tượng", null],
    ["sai dữ liệu", { ...base, dataset: "customers" }],
    ["thiếu đường ban đầu", { dataset: "apartments" }],
    ["đường thiếu độ dốc", { ...base, initialLine: { intercept: 1 } }],
    ["điểm kéo không có", { ...base, movedPoint: { index: 30, y: 1 } }],
    ["điểm kéo tới chỗ vô hạn", { ...base, movedPoint: { index: 0, y: Infinity } }],
    ["trục quá ngắn", { ...base, xMax: 50 }],
    ["dự đoán ngoài trục", { ...base, predictAt: 200 }],
    ["điểm đánh dấu không có", { ...base, controls: { dragPoint: 30 } }],
  ])("từ chối: %s", (_, raw) => {
    expect(() => parseConfig(raw)).toThrow("Cấu hình cảnh đường thẳng sai");
  });
});
