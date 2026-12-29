// Kiểm cảnh chủ cửa hàng bằng cách vẽ ra chuỗi HTML: KM-16, KM-09, UI-04, UI-09, UI-13.
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import customers from "../../../shared/data/customers.json";
import { createLayout, GROUP_STYLES, POINTS_ONLY } from "./customerPlot";
import { OWNER, PEOPLE, Person } from "./illustration";
import { ownerScene, type Loop, type OwnerConfig } from "./OwnerScene";

const size = vi.hoisted(() => ({ width: 826, narrow: false }));
vi.mock("./useSceneSize", () => ({ useSceneSize: () => ({ ref: { current: null }, ...size }) }));
const resize = (width: number, narrow = width < 400) => Object.assign(size, { width, narrow });
beforeEach(() => resize(826));

// Bề rộng cảnh ở cửa sổ 360, 1024, 1280, 1440 và 1920 px.
const WIDTHS = [302, 410, 666, 826, 1306];

const { Scene, parseConfig, buildFrames, metrics, roundOf } = ownerScene;
const above: Loop = { center: [6.8, 645], radius: [8.2, 340], tilt: -6 };
const below: Loop = { center: [24.5, 165], radius: [17.6, 147], tilt: 10 };
const belowLeft: Loop = { center: [15.9, 195], radius: [8.7, 162], tilt: 8 };
const belowRight: Loop = { center: [32.7, 111], radius: [9.4, 114], tilt: -6 };
const base: OwnerConfig = {
  dataset: "customers",
  ways: [
    { name: "Cách 1: hai nhóm", loops: [above, below] },
    { name: "Cách 2: ba nhóm", loops: [above, belowLeft, belowRight] },
  ],
};
const frames = buildFrames(base);
const LAST = frames.length - 1;

/** Hình ở giữa khung `frame` và khung sau, giống cách trình phát đưa vào. */
function render(frame: number, t = 0) {
  const from = Math.min(frame, LAST - 1);
  return renderToStaticMarkup(
    <Scene config={base} from={frames[from]} to={frames[from + 1]} t={frame === LAST ? 1 : t} />,
  );
}

const names = (html: string, attribute: string) =>
  [...html.matchAll(new RegExp(`${attribute}="([^"]*)"`, "g"))].map((m) => m[1]);

/** Điểm và vòng của từng cách, đọc lại từ hình đã vẽ. */
function drawnWays(html: string) {
  return html.split("<figcaption>")[0].split(/data-way="\d"/).slice(1).map((part) => ({
    chartWidth: Number(names(part, "data-chart-width")[0]),
    points: [...part.matchAll(/data-point="" transform="translate\(([\d.-]+) ([\d.-]+)\) scale\(([\d.]+)\)"/g)]
      .map(([, x, y, scale]) => ({ x: Number(x), y: Number(y), radius: 5.5 * Number(scale) })),
    loops: [...part.matchAll(/data-loop=""[^>]* d="M([^"]*)"/g)]
      .map((m) => m[1].split("L").map((pair) => pair.split(" ").map(Number))),
  }));
}
type Way = ReturnType<typeof drawnWays>[number];
const loopCounts = (html: string) => drawnWays(html).map((way) => way.loops.length);

/** Quy tắc nonzero, như trình duyệt: nét bút đi quá chỗ bắt đầu một đoạn nên có phần chồng lên nhau. */
function contains(loop: number[][], { x, y }: Way["points"][number]) {
  let winding = 0;
  loop.forEach(([x1, y1], i) => {
    const [x2, y2] = loop[(i + 1) % loop.length];
    if (y1 > y !== y2 > y && x < x1 + ((y - y1) / (y2 - y1)) * (x2 - x1)) winding += y2 > y1 ? 1 : -1;
  });
  return winding !== 0;
}

it("KM-16: ba khung, cách 1 khoanh trước rồi tới cách 2, roundOf luôn là 0", () => {
  expect(frames).toHaveLength(3);
  expect(frames.map(roundOf)).toEqual([0, 0, 0]);
  expect(frames.map((_, i) => loopCounts(render(i)))).toEqual([[0, 0], [2, 0], [2, 3]]);
});

it("KM-16: từng vòng được vẽ dần, không để lại vệt khi chưa vẽ", () => {
  expect(loopCounts(render(0, 1e-9))).toEqual([0, 0]);
  expect(loopCounts(render(0, 0.3))).toEqual([1, 0]);
  expect(loopCounts(render(0, 0.8))).toEqual([2, 0]);
  expect(loopCounts(render(1, 1e-9))).toEqual([2, 0]);
  expect(loopCounts(render(1, 0.5))).toEqual([2, 2]);
  expect(loopCounts(render(1, 0.9))).toEqual([2, 3]);

  const length = (t: number) => {
    const [loop] = drawnWays(render(0, t))[0].loops;
    return loop.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - loop[i][0], y - loop[i][1]), 0);
  };
  const lengths = [0.1, 0.2, 0.3, 0.4, 0.5].map(length);
  expect(lengths).toEqual([...lengths].sort((a, b) => a - b));
  expect(lengths[0]).toBeLessThan(lengths[4] / 4);
});

it.each(WIDTHS)("KM-09: mỗi thẻ đủ 60 điểm, đúng chỗ createLayout tính, rộng %s", (width) => {
  resize(width);
  for (let i = 0; i <= LAST; i++) {
    const ways = drawnWays(render(i));
    expect(ways).toHaveLength(2);
    for (const { chartWidth, points } of ways) {
      const layout = createLayout(POINTS_ONLY, chartWidth, size.narrow ? 4 : 5, true);
      expect(points).toHaveLength(customers.points.length);
      expect(points).toHaveLength(60);
      expect(points.map(({ x, y }) => [x, y])).toEqual(
        layout.points.map(([px, py]) => [layout.x(px), layout.y(py)]),
      );
      // Một độ lệch chuẩn dài bằng nhau trên hai trục.
      expect(layout.x(1) - layout.x(0)).toBeCloseTo(layout.y(0) - layout.y(1), 6);
    }
  }
});

it.each(WIDTHS)("KM-16: mỗi khách nằm trong đúng một vòng của mỗi cách, rộng %s", (width) => {
  resize(width);
  const groups = drawnWays(render(LAST)).map(({ points, loops }) => {
    for (const point of points) expect(loops.filter((loop) => contains(loop, point))).toHaveLength(1);
    return loops.map((loop) => points.filter((point) => contains(loop, point)).length);
  });
  expect(groups).toEqual([[26, 34], [26, 18, 16]]);
});

it.each(WIDTHS)("KM-16: vòng không chạm điểm nào và không đè chữ trục, rộng %s", (width) => {
  resize(width);
  for (const { points, loops, chartWidth } of drawnWays(render(LAST))) {
    const layout = createLayout(POINTS_ONLY, chartWidth, 5, true);
    for (const [x, y] of loops.flat()) {
      for (const point of points) expect(Math.hypot(x - point.x, y - point.y)).toBeGreaterThan(point.radius);
      expect(x).toBeGreaterThan(layout.left - 3); // mốc số cách trục 8 px
      expect(x).toBeLessThan(layout.right + 3);
      expect(y).toBeGreaterThan(layout.top - 3);
      expect(y).toBeLessThan(layout.bottom + 3);
    }
  }
});

it("cửa hàng, chủ và đám mây đứng nguyên ở mọi khung", () => {
  const still = (html: string) => html.split('data-way="1"')[0];
  expect(names(still(render(0)), "data-shop")).toHaveLength(1);
  expect(names(still(render(0)), "data-owner")).toHaveLength(1);
  for (const [frame, t] of [[0, 0.5], [1, 0.3], [2, 1]]) {
    expect(still(render(frame, t))).toBe(still(render(0)));
  }
});

it("chủ cửa hàng khác ba khách: có tạp dề, không xách túi, áo và tóc riêng", () => {
  expect(OWNER.apron).toBeDefined();
  expect(OWNER.bags).toEqual([]);
  for (const customer of PEOPLE) {
    expect(customer.apron).toBeUndefined();
    expect(customer.coat).not.toBe(OWNER.coat);
    expect(customer.head).not.toBe(OWNER.head);
  }
  // Mặc định là dáng của bước 1.
  const draw = (look: typeof OWNER) => renderToStaticMarkup(<Person look={look} />);
  expect(draw({ ...OWNER, arms: "down", mood: "smile" })).toBe(draw(OWNER));
  expect(draw({ ...OWNER, arms: "chin", mood: "unsure" })).not.toBe(draw(OWNER));
});

it("KM-16: vòng và quần áo không dùng màu của nhóm nào", () => {
  const html = render(LAST).toLowerCase();
  for (const { color } of GROUP_STYLES) expect(html).not.toContain(color);
  const strokes = [...html.matchAll(/data-loop=""[^>]* stroke="([^"]*)"/g)].map((m) => m[1]);
  expect(strokes).toEqual(Array(5).fill("var(--ink)"));
});

it("UI-04: ba ô chỉ số chưa có giá trị", () => {
  for (const frame of frames) {
    expect(metrics(base, frame).map((m) => [m.id, m.value])).toEqual([
      ["iteration", "chưa có"], ["k", "chưa có"], ["inertia", "chưa có"],
    ]);
  }
});

it("UI-09: mọi loại dấu trên hình có trong chú giải, ở mọi khung", () => {
  for (let i = 0; i <= LAST; i++) {
    const [picture, legend] = render(i, 0.5).split("<figcaption>");
    const explained = new Set(names(legend, "data-mark"));
    expect(explained).toEqual(new Set(["unassigned", "loop", "question"]));
    for (const mark of names(picture, "data-mark")) expect(explained).toContain(mark);
  }
});

it.each(WIDTHS)("UI-13: chữ từ 12 px, số mốc vừa phải, tên trục vừa thẻ, rộng %s", (width) => {
  resize(width);
  const html = render(LAST);
  const scale = Number(html.match(/data-shop="" transform="[^"]*scale\(([\d.]+)\)/)![1]);
  const sign = Number(html.match(/font-size="([\d.]+)" font-weight="800"[^>]*>CỬA HÀNG/)![1]);
  expect(sign * scale).toBeGreaterThanOrEqual(12);
  for (const value of names(html, "font-size")) expect(Number(value)).toBeGreaterThanOrEqual(12);
  for (const axis of ["x", "y"]) {
    const count = names(html, "data-tick").filter((tick) => tick === axis).length / 2;
    expect(count).toBeLessThanOrEqual(size.narrow ? 4 : 5);
  }
  const { chartWidth } = drawnWays(html)[0];
  const { left, right, xTitle, yTitle } = createLayout(POINTS_ONLY, chartWidth, 5, true);
  expect((left + right) / 2 + (xTitle.length * 7.8) / 2).toBeLessThan(chartWidth);
  expect(6 + yTitle[0].length * 7.8).toBeLessThan(chartWidth);
});

it("ở 1440 px cảnh không cao hơn bước 1", () => {
  const height = Number(render(LAST).match(/<svg width="\d+" height="([\d.]+)"/)![1]);
  expect(height).toBeLessThanOrEqual(410);
});

it("KM-16: trình đọc màn hình nghe được hai cách chia và số khách trong từng vòng", () => {
  const [label] = names(render(0), "aria-label");
  expect(label).toContain("Chủ cửa hàng đang phân vân giữa hai cách chia cùng 60 khách");
  expect(label).toContain("Cách 1: hai nhóm, khoanh 2 vòng, có 26 khách và 34 khách");
  expect(label).toContain("Cách 2: ba nhóm, khoanh 3 vòng, có 26 khách, 18 khách và 16 khách");
});

describe("parseConfig", () => {
  it("nhận cấu hình đúng, tilt có thể bỏ trống", () => {
    expect(parseConfig(base)).toEqual(base);
    const flat = { center: [6.8, 645], radius: [9, 340] };
    expect(() => parseConfig(withLoops([flat, below]))).not.toThrow();
  });

  const [one, two] = base.ways;
  const withLoops = (loops: unknown[]) => ({ ...base, ways: [{ ...one, loops }, two] });
  it.each([
    ["không phải đối tượng", null, "đối tượng"],
    ["sai dữ liệu", { ...base, dataset: "sample-image" }, "dataset"],
    ["thiếu ways", { dataset: "customers" }, "đúng hai cách"],
    ["chỉ có một cách", { ...base, ways: [one] }, "đúng hai cách"],
    ["cách rỗng", { ...base, ways: [null, two] }, "name của cách 1"],
    ["thiếu tên", { ...base, ways: [one, { ...two, name: " " }] }, "name của cách 2"],
    ["tên quá dài", { ...base, ways: [{ ...one, name: "Cách 1: chia thành hai nhóm" }, two] }, "name của cách 1"],
    ["cách 1 có ba vòng", { ...base, ways: [{ ...two }, two] }, "cách 1 phải có đúng 2 vòng"],
    ["cách 2 có hai vòng", { ...base, ways: [one, one] }, "cách 2 phải có đúng 3 vòng"],
    ["thiếu tâm", withLoops([above, { radius: [1, 1] }]), "center của vòng 2, cách 1"],
    ["vòng rỗng", withLoops([above, null]), "center của vòng 2, cách 1"],
    ["bán kính âm", withLoops([{ ...above, radius: [8, -1] }, below]), "radius của vòng 1, cách 1"],
    ["độ nghiêng là chữ", withLoops([{ ...above, tilt: "6" }, below]), "tilt của vòng 1, cách 1"],
    ["khách ngoài mọi vòng", withLoops([{ ...above, radius: [8.2, 200] }, below]), "nằm ngoài mọi vòng của cách 1"],
    ["khách trong hai vòng", withLoops([{ ...above, radius: [12, 640] }, below]), "nằm trong 2 vòng của cách 1"],
  ])("từ chối: %s", (_, raw, reason) => {
    expect(() => parseConfig(raw)).toThrow("Cấu hình cảnh chủ cửa hàng sai");
    expect(() => parseConfig(raw)).toThrow(reason);
  });
});
