// Kiểm cảnh cửa hàng bằng cách vẽ ra chuỗi HTML: KM-14, KM-15, KM-09, UI-04, UI-09, UI-13.
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import customers from "../../../shared/data/customers.json";
import type { KMeansConfig } from "../algorithms/kmeans";
import { GROUP_STYLES } from "./customerPlot";
import { PEOPLE } from "./illustration";
import { scatterScene } from "./ScatterScene";
import { shopScene, type ShopConfig } from "./ShopScene";

const size = vi.hoisted(() => ({ width: 826, narrow: false }));
vi.mock("./useSceneSize", () => ({ useSceneSize: () => ({ ref: { current: null }, ...size }) }));
const resize = (width: number, narrow = width < 600) => Object.assign(size, { width, narrow });
beforeEach(() => resize(826));

const { Scene, parseConfig, buildFrames, metrics, roundOf } = shopScene;
const base: ShopConfig = {
  dataset: "customers",
  people: [
    { index: 34, name: "A" },
    { index: 21, name: "B" },
    { index: 6, name: "C" },
  ],
};
const frames = buildFrames(base);
const LAST = frames.length - 1;

/** Hình ở giữa khung `frame` và khung sau, giống cách trình phát đưa vào. */
function render(frame: number, t = 0, config = base) {
  const from = Math.min(frame, LAST - 1);
  return renderToStaticMarkup(
    <Scene config={config} from={frames[from]} to={frames[from + 1]} t={frame === LAST ? 1 : t} />,
  );
}

const names = (html: string, attribute: string) =>
  [...html.matchAll(new RegExp(`${attribute}="([^"]*)"`, "g"))].map((m) => m[1]);
const positions = (html: string) =>
  [...html.matchAll(/data-point="([^"]*)" transform="(translate\([^)]*\))"/g)].map((m) => ({
    name: m[1],
    place: m[2],
  }));
const labelOf = (html: string, name: string) =>
  [...html.split(`data-label="${name}"`)[1].matchAll(/<text[^>]*>([^<]*)</g)]
    .slice(0, 2)
    .map((m) => m[1]);

it("KM-15: năm khung, thêm từng người rồi đủ 60 điểm, roundOf luôn là 0", () => {
  expect(frames).toHaveLength(5);
  expect(frames.map(roundOf)).toEqual([0, 0, 0, 0, 0]);
  const shown = frames.map((_, i) => positions(render(i)).map((p) => p.name));
  expect(shown.slice(0, 4)).toEqual([[], ["A"], ["A", "B"], ["A", "B", "C"]]);
  expect(shown[4]).toHaveLength(customers.points.length);
  expect(shown[4]).toHaveLength(60);
});

it("KM-14: nhãn khớp dữ liệu, ở cả hai cỡ hình", () => {
  expect(labelOf(render(0), "A")).toEqual(["Khách A", "4 lần · 720 nghìn/lần"]);
  expect(labelOf(render(0), "B")).toEqual(["Khách B", "18 lần · 205 nghìn/lần"]);
  expect(labelOf(render(0), "C")).toEqual(["Khách C", "31 lần · 65 nghìn/lần"]);
  resize(302);
  expect(labelOf(render(0), "A")).toEqual(["Khách A: 4 lần", "720 nghìn/lần"]);
  expect(labelOf(render(0), "B")).toEqual(["Khách B: 18 lần", "205 nghìn/lần"]);
  expect(labelOf(render(0), "C")).toEqual(["Khách C: 31 lần", "65 nghìn/lần"]);
});

it("KM-14: đổi khách thì nhãn đổi theo dữ liệu", () => {
  const people = [{ index: 0, name: "A" }, ...base.people.slice(1)];
  expect(labelOf(render(0, 0, { ...base, people }), "A")).toEqual(["Khách A", "9 lần · 225 nghìn/lần"]);
});

it.each([302, 410, 710, 826])("KM-09, KM-15: mọi điểm trùng vị trí với cảnh scatter, rộng %s", (width) => {
  resize(width);
  const html = render(LAST);
  const drawn = positions(html);
  const chartWidth = Number(names(html, "data-chart-width")[0]);

  resize(chartWidth);
  const config: KMeansConfig = {
    dataset: "customers",
    k: 3,
    initialCentroids: "dataset",
    standardize: true,
    hideCentroids: true,
  };
  const [start] = scatterScene.buildFrames(config);
  const expected = positions(
    renderToStaticMarkup(<scatterScene.Scene config={config} from={start} to={start} t={1} />),
  ).map((p) => p.place);

  for (const { index, name } of base.people) {
    expect(drawn.find((p) => p.name === name)?.place).toBe(expected[index]);
  }
  expect(drawn.map((p) => p.place).sort()).toEqual([...expected].sort());
});

it.each([302, 826])("KM-15: bản sao rời chỗ người đứng và tới đúng điểm, rộng %s", (width) => {
  resize(width);
  const at = (html: string, attribute: string) => {
    const [, x, y] = html.match(new RegExp(`${attribute} transform="translate\\(([\\d.-]+) ([\\d.-]+)\\)`))!;
    return [Number(x), Number(y)];
  };
  base.people.forEach(({ name }, order) => {
    const leaving = render(order, 1e-6);
    const landing = render(order, 1 - 1e-6);
    const landed = render(order + 1);
    expect(names(leaving, "data-flying")).toEqual([name]);
    expect(names(landed, "data-flying").filter((n) => n === name)).toEqual([]);

    expect(at(leaving, `data-flying="${name}"`)[0]).toBeCloseTo(at(leaving, `data-person="${name}"`)[0], 2);
    const chart = at(landed, 'data-chart-width="\\d+"');
    const dot = at(landed, `data-point="${name}"`);
    const end = at(landing, `data-flying="${name}"`);
    expect(end[0]).toBeCloseTo(chart[0] + dot[0], 2);
    expect(end[1]).toBeCloseTo(chart[1] + dot[1], 2);
  });
});

// Chỗ trống từ mép trên của cảnh tới mép dưới tầm nhìn, đo trên trang, không cuộn.
it.each([
  ["390x844", 332, true, 477],
  ["1024x768", 410, false, 587],
])("KM-15: xếp dọc thì trọn cảnh nằm trong tầm nhìn, cửa sổ %s", (_, width, narrow, room) => {
  resize(width, narrow);
  const height = Number(render(LAST).match(/<svg width="\d+" height="([\d.]+)"/)![1]);
  expect(height).toBeLessThanOrEqual(room);
});

it.each([302, 332, 410, 826])("KM-15: còn là hình người khi đã vào đồ thị, rộng %s", (width) => {
  resize(width);
  const spot = (html: string, attribute: string) => {
    const [, x, y] = html.match(new RegExp(`${attribute} transform="translate\\(([\\d.-]+) ([\\d.-]+)\\)`))!;
    return [Number(x), Number(y)];
  };
  base.people.forEach(({ name }, order) => {
    const [left, top] = spot(render(0), 'data-chart-width="\\d+"');
    const inside = Array.from({ length: 100 }, (_, i) => render(order, (i + 0.5) / 100)).filter((html) => {
      const [x, y] = spot(html, `data-flying="${name}"`);
      return x > left && y > top;
    });
    const flying = (html: string) => html.split(`data-flying="${name}"`)[1].split("data-chart-width")[0];
    expect(inside.length).toBeGreaterThan(10);
    expect(flying(inside[0])).not.toContain("data-mark"); // chưa có chấm nào
    expect(flying(inside[inside.length - 1])).toContain("data-mark");
  });
});

it("cửa hàng, ba người và ba nhãn đứng nguyên ở mọi khung", () => {
  const still = (html: string) => html.match(/ data-(?:shop|person|label)="[^"]*" transform="[^"]*"/g);
  expect(still(render(0))).toHaveLength(7);
  for (const [frame, t] of [[0, 0.5], [2, 0.3], [3, 0.5], [4, 1]]) {
    expect(still(render(frame, t))).toEqual(still(render(0)));
  }
});

it("UI-04: ba ô chỉ số giữ như bước 1 cũ", () => {
  const values = frames.map((frame) => metrics(base, frame).map((m) => [m.id, m.value]));
  for (const row of values) {
    expect(row).toEqual([["iteration", "chưa có"], ["k", "chưa có"], ["inertia", "chưa có"]]);
  }
});

it("UI-09: mọi loại dấu trên hình có trong chú giải, ở mọi khung", () => {
  for (let i = 0; i <= LAST; i++) {
    const [picture, legend] = render(i, 0.5).split("<figcaption>");
    const explained = new Set(names(legend, "data-mark"));
    for (const mark of names(picture, "data-mark")) expect(explained).toContain(mark);
    expect(legend).toContain("Khách A, B, C trong hình");
  }
});

it("quần áo và túi không dùng màu của nhóm nào", () => {
  const html = render(LAST).toLowerCase();
  for (const { color } of GROUP_STYLES) expect(html).not.toContain(color);
  expect(new Set(PEOPLE.map((p) => p.head)).size).toBe(PEOPLE.length);
});

it.each([302, 410, 710, 826])("UI-13: chữ từ 12 px, tối đa 4 mốc số khi hẹp, rộng %s", (width) => {
  resize(width);
  const html = render(LAST);
  const scale = Number(html.match(/data-shop="" transform="[^"]*scale\(([\d.]+)\)/)![1]);
  const sign = Number(html.match(/font-size="([\d.]+)" font-weight="800"[^>]*>CỬA HÀNG/)![1]);
  expect(sign * scale).toBeGreaterThanOrEqual(12);
  for (const value of names(html, "font-size")) expect(Number(value)).toBeGreaterThanOrEqual(12);
  for (const axis of ["x", "y"]) {
    const count = names(html, "data-tick").filter((tick) => tick === axis).length;
    expect(count).toBeLessThanOrEqual(size.narrow ? 4 : 5);
  }
});

it("mô tả cho trình đọc màn hình có đủ số liệu ba khách", () => {
  const [label] = names(render(0), "aria-label");
  expect(label).toContain("khách A mua 4 lần, trung bình 720 nghìn đồng mỗi lần");
  expect(label).toContain("khách B mua 18 lần, trung bình 205 nghìn đồng mỗi lần");
  expect(label).toContain("khách C mua 31 lần, trung bình 65 nghìn đồng mỗi lần");
});

describe("parseConfig", () => {
  it("nhận cấu hình đúng", () => {
    expect(parseConfig(base)).toEqual(base);
  });

  const [a, b, c] = base.people;
  it.each([
    ["không phải đối tượng", null],
    ["sai dữ liệu", { ...base, dataset: "sample-image" }],
    ["thiếu people", { dataset: "customers" }],
    ["chỉ có hai khách", { ...base, people: [a, b] }],
    ["có bốn khách", { ...base, people: [a, b, c, { index: 1, name: "D" }] }],
    ["phần tử rỗng", { ...base, people: [a, b, null] }],
    ["index ngoài dữ liệu", { ...base, people: [a, b, { index: 60, name: "C" }] }],
    ["index không nguyên", { ...base, people: [a, b, { index: 1.5, name: "C" }] }],
    ["trùng khách", { ...base, people: [a, b, { index: 34, name: "C" }] }],
    ["trùng tên", { ...base, people: [a, b, { index: 6, name: "A" }] }],
    ["tên dài", { ...base, people: [a, b, { index: 6, name: "Khách C" }] }],
  ])("từ chối: %s", (_, raw) => {
    expect(() => parseConfig(raw)).toThrow("Cấu hình cảnh cửa hàng sai");
  });
});
