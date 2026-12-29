// Kiểm cảnh căn hộ bằng cách vẽ ra chuỗi HTML: LR-13, LR-19, LR-20, UI-04, UI-09, UI-13.
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import apartments from "../../../shared/data/apartments.json";
import type { LineConfig } from "../algorithms/linearRegression";
import { Apartment, boardSize, planFor, PriceBoard } from "./apartment";
import { homesScene, type HomesConfig } from "./HomesScene";
import { COLORS } from "./linePlot";
import { lineScene } from "./LineScene";

const size = vi.hoisted(() => ({ width: 826, narrow: false }));
vi.mock("./useSceneSize", () => ({ useSceneSize: () => ({ ref: { current: null }, ...size }) }));
const resize = (width: number, narrow = width < 400) => Object.assign(size, { width, narrow });
beforeEach(() => resize(826));

const { Scene, parseConfig, buildFrames, metrics, roundOf } = homesScene;
const base: HomesConfig = {
  dataset: "apartments",
  homes: [
    { index: 27, name: "A" },
    { index: 11, name: "B" },
    { index: 15, name: "C" },
  ],
};
/** Số liệu ghi tay theo hợp đồng, để không lấy lại từ mã nguồn. */
const FACTS = { A: [36, "2.100"], B: [65, "3.400"], C: [107, "5.150"] } as const;
const NAMES = Object.keys(FACTS) as (keyof typeof FACTS)[];
// Bề rộng cảnh ở cửa sổ 1280, 1440 và 1920 px; 410 là 1024 px, 302 là điện thoại 360 px.
const DESKTOP = [666, 826, 1306];
const ALL = [302, 410, ...DESKTOP];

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
  [...html.matchAll(/data-point="([^"]*)" transform="translate\(([\d.-]+) ([\d.-]+)\)"/g)].map((m) => ({
    name: m[1],
    x: Number(m[2]),
    y: Number(m[3]),
  }));
const spot = (html: string, attribute: string) => {
  const [, x, y] = html.match(new RegExp(`${attribute} transform="translate\\(([\\d.-]+) ([\\d.-]+)\\)`))!;
  return [Number(x), Number(y)];
};
const textsOf = (html: string, name: string) =>
  [...html.split(`data-label="${name}"`)[1].split("</g>")[0].matchAll(/<text.*?<\/text>/g)].map((m) =>
    m[0].replace(/<[^>]+>/g, ""),
  );

/** Diện tích đa giác sàn trên hình, tính bằng px². */
function floorArea(html: string) {
  const points = html.match(/<polygon data-floor="" points="([^"]+)"/)![1]
    .split(" ")
    .map((pair) => pair.split(",").map(Number));
  const twice = points.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length];
    return sum + x * nextY - nextX * y;
  }, 0);
  return Math.abs(twice) / 2;
}

it("LR-20: năm khung, thêm từng căn rồi đủ 30 điểm, roundOf luôn là 0", () => {
  expect(frames).toHaveLength(5);
  expect(frames.map(roundOf)).toEqual([0, 0, 0, 0, 0]);
  const shown = frames.map((_, i) => positions(render(i)).map((p) => p.name));
  expect(shown.slice(0, 4)).toEqual([[], ["A"], ["A", "B"], ["A", "B", "C"]]);
  expect(shown[4]).toHaveLength(30);
  expect(shown[4].filter((name) => name === "")).toHaveLength(27);
});

it.each(ALL)("LR-19: bảng giá khớp dữ liệu, rộng %s", (width) => {
  resize(width);
  base.homes.forEach(({ index, name }) => {
    const [area, price] = FACTS[name as keyof typeof FACTS];
    expect(apartments.points[index]).toEqual([area, Number(price.replace(".", ""))]);
    expect(textsOf(render(0), name)).toEqual([`Căn ${name} · ${area} m²`, `${price} triệu đồng`]);
  });
});

it("LR-19: đổi căn thì bảng giá và sàn đổi theo dữ liệu", () => {
  const homes = [{ index: 26, name: "A" }, ...base.homes.slice(1)];
  const html = render(0, 0, { ...base, homes });
  expect(textsOf(html, "A")).toEqual(["Căn A · 38 m²", "1.750 triệu đồng"]);
  const [a, c] = ["A", "C"].map((name) => floorArea(html.split(`data-home="${name}"`)[1]));
  expect(a / c / (38 / 107)).toBeCloseTo(1, 2);
});

it.each(ALL)("LR-19: ba căn cùng tỉ lệ, diện tích sàn tỉ lệ với m², rộng %s", (width) => {
  resize(width);
  const html = render(0);
  const perMeter = NAMES.map((name) => {
    const home = html.split(`data-home="${name}"`)[1];
    const scale = Number(home.match(/scale\(([\d.]+)\)/)![1]);
    return (floorArea(home) * scale ** 2) / FACTS[name][0];
  });
  for (const value of perMeter) expect(Math.abs(value / perMeter[0] - 1)).toBeLessThan(0.005);
});

it("LR-19: căn càng rộng càng nhiều đồ, và mỗi căn trong hình chỉ có một sàn", () => {
  for (const t of [0, 0.5]) expect(names(render(0, t), "data-floor")).toHaveLength(3);
  const [a, b, c] = NAMES.map((name) => {
    const [area] = FACTS[name];
    const html = renderToStaticMarkup(<Apartment area={area} plan={planFor(area)} />);
    return html.match(/<polygon/g)!.length;
  });
  expect(b).toBeGreaterThan(a);
  expect(c).toBeGreaterThan(b);
});

it.each(DESKTOP)("LR-20: mọi điểm trùng vị trí với cảnh line cùng kích thước, rộng %s", (width) => {
  resize(width);
  const html = render(LAST);
  const drawn = positions(html);
  resize(Number(names(html, "data-chart-width")[0]));
  const config: LineConfig = { dataset: "apartments", initialLine: "dataset", hideLine: true };
  const [start] = lineScene.buildFrames(config);
  const expected = positions(
    renderToStaticMarkup(<lineScene.Scene config={config} from={start} to={start} t={1} />),
  );
  for (const { index, name } of base.homes) {
    expect(drawn.find((p) => p.name === name)).toEqual({ ...expected[index], name });
  }
  const place = ({ x, y }: { x: number; y: number }) => `${x} ${y}`;
  expect(drawn.map(place).sort()).toEqual(expected.map(place).sort());
});

it.each(ALL)("LR-20: ba điểm đúng chỗ theo mốc số trên trục, rộng %s", (width) => {
  resize(width);
  const html = render(LAST);
  const ruler = (axis: "x" | "y") => {
    const ticks = [...html.matchAll(new RegExp(`data-tick="${axis}" x="([\\d.]+)" y="([\\d.]+)"[^>]*>([\\d.]+)<`, "g"))]
      .map((m) => ({ at: Number(axis === "x" ? m[1] : m[2]), value: Number(m[3].replace(".", "")) }));
    const [first, last] = [ticks[0], ticks[ticks.length - 1]];
    return (value: number) =>
      first.at + ((value - first.value) * (last.at - first.at)) / (last.value - first.value);
  };
  const [x, y] = [ruler("x"), ruler("y")];
  for (const { index, name } of base.homes) {
    const dot = positions(html).find((p) => p.name === name)!;
    expect(dot.x).toBeCloseTo(x(apartments.points[index][0]), 4);
    expect(dot.y).toBeCloseTo(y(apartments.points[index][1]), 4);
  }
});

it.each(ALL)("LR-20: bản sao rời đúng căn của nó và tới đúng điểm, rộng %s", (width) => {
  resize(width);
  base.homes.forEach(({ name }, order) => {
    const leaving = render(order, 1e-6);
    const landing = render(order, 1 - 1e-6);
    const landed = render(order + 1);
    expect(names(leaving, "data-flying")).toEqual([name]);
    expect(names(landed, "data-flying")).toEqual([]);

    // Lúc rời chỗ, bản sao trùng khít với căn hộ.
    const flying = leaving.split(`data-flying="${name}"`)[1];
    const [, scale, dx, dy] = flying.match(/scale\(([\d.]+)\) translate\(([\d.-]+) ([\d.-]+)\)/)!.map(Number);
    const [x, y] = spot(leaving, `data-flying="${name}"`);
    const [homeX, homeY] = spot(leaving, `data-home="${name}"`);
    expect(x + dx * scale).toBeCloseTo(homeX, 1);
    expect(y + dy * scale).toBeCloseTo(homeY, 1);

    const chart = spot(landed, 'data-chart-width="\\d+"');
    const dot = spot(landed, `data-point="${name}"`);
    const end = spot(landing, `data-flying="${name}"`);
    expect(end[0]).toBeCloseTo(chart[0] + dot[0], 2);
    expect(end[1]).toBeCloseTo(chart[1] + dot[1], 2);
  });
});

it.each(ALL)("LR-20: còn là căn hộ khi đã vào đồ thị, rồi mới thành điểm, rộng %s", (width) => {
  resize(width);
  base.homes.forEach(({ name }, order) => {
    const [left, top] = spot(render(0), 'data-chart-width="\\d+"');
    const inside = Array.from({ length: 100 }, (_, i) => render(order, (i + 0.5) / 100)).filter((html) => {
      const [x, y] = spot(html, `data-flying="${name}"`);
      return x > left && y > top;
    });
    const flying = (html: string) => html.split(`data-flying="${name}"`)[1].split("data-chart-width")[0];
    expect(inside.length).toBeGreaterThan(10);
    expect(flying(inside[0])).not.toContain("data-mark");
    expect(flying(inside[0])).toContain("<polygon");
    expect(flying(inside[inside.length - 1])).toContain('data-mark="point"');
  });
});

it("căn hộ và bảng giá đứng nguyên ở mọi khung", () => {
  const still = (html: string) => html.match(/ data-(?:home|label)="[^"]*" transform="[^"]*"/g);
  expect(still(render(0))).toHaveLength(6);
  for (const [frame, t] of [[0, 0.5], [2, 0.3], [3, 0.5], [4, 1]]) {
    expect(still(render(frame, t))).toEqual(still(render(0)));
  }
});

it.each([302, 410, 626, 666, 752, 826, 1066, 1306])(
  "LR-19: bảng giá không đè nhau, không lố ra ngoài cảnh hay thẻ đồ thị, rộng %s",
  (width) => {
    resize(width);
    const html = render(0);
    const beside = html.includes("Bên cạnh là đồ thị");
    const boxes = NAMES.map((name) => {
      const [x, y] = spot(html, `data-label="${name}"`);
      const rects = html.split(`data-label="${name}"`)[1].match(/<rect x="([\d.-]+)" y="4.1" width="([\d.]+)" height="([\d.]+)"/)!;
      return { left: x + Number(rects[1]), right: x - Number(rects[1]), top: y, bottom: y + Number(rects[3]) + 5 };
    });
    const [chartX, chartY] = spot(html, 'data-chart-width="\\d+"');
    boxes.forEach((a, i) => {
      expect(a.left).toBeGreaterThanOrEqual(0);
      expect(a.right).toBeLessThanOrEqual(beside ? chartX - 3 : width);
      if (!beside) expect(a.bottom).toBeLessThanOrEqual(chartY);
      for (const b of boxes.slice(i + 1)) {
        expect(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top).toBe(true);
      }
    });
  },
);

it("mũi tên chỉ hiện khi còn chỗ, không ló ra dưới bảng giá", () => {
  const arrows = (width: number) => {
    resize(width);
    return (render(0).match(/d="M0 -2\.5H/g) ?? []).length;
  };
  expect([302, 410, 826].map(arrows)).toEqual([0, 1, 1]);
});

// Cảnh cao vừa đủ để thấy trọn hình và nút phát mà không cuộn; đo trên trang.
it.each([
  ["1024x768", 410, 492],
  ["1280x720", 666, 460],
  ["1440x900", 826, 410],
  ["1920x1080", 1306, 560],
])("LR-19: chiều cao cảnh ở cửa sổ %s", (_, width, room) => {
  resize(width);
  const height = Number(render(LAST).match(/<svg width="\d+" height="([\d.]+)"/)![1]);
  expect(height).toBeLessThanOrEqual(room);
});

it("LR-13, UI-04: chưa có đường nên ba ô chỉ số ghi “chưa có” ở mọi khung", () => {
  for (const frame of frames) {
    expect(metrics(base, frame).map((m) => [m.id, m.value])).toEqual([
      ["slope", "chưa có"], ["intercept", "chưa có"], ["sse", "chưa có"],
    ]);
  }
});

it("UI-09: mọi loại dấu trên hình có trong chú giải, ở mọi khung", () => {
  for (let i = 0; i <= LAST; i++) {
    const [picture, legend] = render(i, 0.5).split("<figcaption>");
    const explained = new Set(names(legend, "data-mark"));
    for (const mark of names(picture, "data-mark")) expect(explained).toContain(mark);
    expect(legend).toContain("Căn hộ");
    expect(legend).toContain("Căn A, B, C trong hình");
  }
});

it("đồ đạc và tường không dùng các màu có nghĩa trên đồ thị", () => {
  const html = render(0).split("<figcaption>")[0].toLowerCase();
  for (const color of Object.values(COLORS)) expect(html).not.toContain(color);
});

it.each(ALL)("UI-13: chữ từ 12 px, tối đa 4 mốc số khi hẹp, tên trục đủ chữ, rộng %s", (width) => {
  resize(width);
  const html = render(LAST);
  for (const value of names(html, "font-size")) expect(Number(value)).toBeGreaterThanOrEqual(12);
  for (const axis of ["x", "y"]) {
    const count = names(html, "data-tick").filter((tick) => tick === axis).length;
    expect(count).toBeGreaterThanOrEqual(3);
    expect(count).toBeLessThanOrEqual(size.narrow ? 4 : 5);
  }
  expect(html).toContain(">Diện tích (m²)</text>");
  expect(html).toContain(">Giá (triệu đồng)</text>");
});

it("mô tả cho trình đọc màn hình có đủ số liệu ba căn và vị trí đồ thị", () => {
  const [label] = names(render(0), "aria-label");
  expect(label).toContain("căn A rộng 36 m², giá 2.100 triệu đồng");
  expect(label).toContain("căn B rộng 65 m², giá 3.400 triệu đồng");
  expect(label).toContain("căn C rộng 107 m², giá 5.150 triệu đồng");
  expect(label).toContain("Bên cạnh là đồ thị");
  resize(410);
  expect(names(render(0), "aria-label")[0]).toContain("Bên dưới là đồ thị");
});

it("dùng lại được cho căn chưa có giá: sàn đúng tỉ lệ, bảng ghi dấu hỏi", () => {
  const draw = (area: number) =>
    floorArea(renderToStaticMarkup(<Apartment area={area} plan={planFor(area)} />));
  expect(draw(70) / draw(36) / (70 / 36)).toBeCloseTo(1, 2);
  const style = { fontSize: 13 };
  const board = renderToStaticMarkup(<PriceBoard lines={["Căn 70 m²", "?", ""]} style={style} />);
  expect(board.replace(/<[^>]+>/g, "")).toBe("Căn 70 m²?");
  expect(boardSize(["Căn 70 m²", "?", ""], style).width).toBeGreaterThan(70);
});

describe("parseConfig", () => {
  it("nhận cấu hình đúng", () => {
    expect(parseConfig(base)).toEqual(base);
  });

  const [a, b, c] = base.homes;
  it.each([
    ["không phải đối tượng", null],
    ["sai dữ liệu", { ...base, dataset: "hot-tea" }],
    ["thiếu homes", { dataset: "apartments" }],
    ["chỉ có hai căn", { ...base, homes: [a, b] }],
    ["có bốn căn", { ...base, homes: [a, b, c, { index: 1, name: "D" }] }],
    ["phần tử rỗng", { ...base, homes: [a, b, null] }],
    ["index ngoài dữ liệu", { ...base, homes: [a, b, { index: 30, name: "C" }] }],
    ["index âm", { ...base, homes: [a, b, { index: -1, name: "C" }] }],
    ["index không nguyên", { ...base, homes: [a, b, { index: 1.5, name: "C" }] }],
    ["trùng căn", { ...base, homes: [a, b, { index: 27, name: "C" }] }],
    ["trùng tên", { ...base, homes: [a, b, { index: 15, name: "A" }] }],
    ["tên dài", { ...base, homes: [a, b, { index: 15, name: "Căn C" }] }],
  ])("từ chối: %s", (_, raw) => {
    expect(() => parseConfig(raw)).toThrow("Cấu hình cảnh căn hộ sai");
  });
});
