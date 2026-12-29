// Kiểm cảnh căn hộ chưa có giá bằng cách vẽ ra chuỗi HTML: LR-13, LR-21, LR-22, UI-04, UI-09, UI-13.
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import apartments from "../../../shared/data/apartments.json";
import { askedHomeScene, type AskedHomeConfig } from "./AskedHomeScene";
import { homesScene } from "./HomesScene";
import { COLORS } from "./linePlot";

const size = vi.hoisted(() => ({ width: 826, narrow: false }));
vi.mock("./useSceneSize", () => ({ useSceneSize: () => ({ ref: { current: null }, ...size }) }));
const resize = (width: number, narrow = width < 400) => Object.assign(size, { width, narrow });
beforeEach(() => resize(826));

const { Scene, parseConfig, buildFrames, metrics, roundOf } = askedHomeScene;
const base: AskedHomeConfig = {
  dataset: "apartments",
  area: 70,
  neighbors: [
    { index: 3, name: "D" },
    { index: 14, name: "E" },
  ],
};
// Bề rộng cảnh ở cửa sổ 1280, 1440 và 1920 px; 410 là 1024 px, 302 là điện thoại 360 px.
const DESKTOP = [666, 826, 1306];
const ALL = [302, 410, ...DESKTOP];
const HOMES = ["asked", "D", "E"];

const frames = buildFrames(base);
const LAST = frames.length - 1;

/** Hình ở giữa khung `frame` và khung sau, giống cách trình phát đưa vào. */
function render(frame: number, t = 0, config = base) {
  const from = Math.min(frame, LAST - 1);
  return renderToStaticMarkup(
    <Scene config={config} from={frames[from]} to={frames[from + 1]} t={frame === LAST ? 1 : t} />,
  );
}
const pictureOf = (html: string) => html.split("<figcaption>")[0];
const names = (html: string, attribute: string) =>
  [...html.matchAll(new RegExp(` ${attribute}="([^"]*)"`, "g"))].map((m) => m[1]);
const spot = (html: string, attribute: string) => {
  const [, x, y] = html.match(new RegExp(`${attribute} transform="translate\\(([\\d.-]+) ([\\d.-]+)\\)`))!;
  return [Number(x), Number(y)];
};
const textsOf = (html: string, name: string) =>
  [...html.split(`data-label="${name}"`)[1].split("</g>")[0].matchAll(/<text.*?<\/text>/g)].map((m) =>
    m[0].replace(/<[^>]+>/g, ""),
  );
const cornersOf = (points: string) => points.split(" ").map((pair) => pair.split(",").map(Number));

/** Thước đo dựng từ các mốc số trên trục. */
function ruler(html: string, axis: "x" | "y") {
  const ticks = [...html.matchAll(new RegExp(`data-tick="${axis}" x="([\\d.]+)" y="([\\d.]+)"[^>]*>([\\d.]+)<`, "g"))]
    .map((m) => ({ at: Number(axis === "x" ? m[1] : m[2]), value: Number(m[3].replace(".", "")) }));
  const [first, last] = [ticks[0], ticks[ticks.length - 1]];
  return (value: number) =>
    first.at + ((value - first.value) * (last.at - first.at)) / (last.value - first.value);
}

/** Hai đầu của vạch nét đứt trên đồ thị. */
function guide(html: string) {
  const match = pictureOf(html).match(/data-mark="asked" d="M([\d.]+) ([\d.]+)V([\d.]+)"/);
  return match && { x: Number(match[1]), bottom: Number(match[2]), top: Number(match[3]) };
}

it("LR-22: bốn khung, lần lượt đáp xuống trục, vạch đi lên, đánh dấu D và E", () => {
  expect(frames).toHaveLength(4);
  expect(frames.map(roundOf)).toEqual([0, 0, 0, 0]);
  const shown = frames.map((_, i) => {
    const html = pictureOf(render(i));
    return [names(html, "data-landed").length, names(html, "data-predicted").length, names(html, "data-mark").filter((m) => m === "named").length];
  });
  expect(shown).toEqual([[0, 0, 0], [1, 0, 0], [1, 1, 0], [1, 1, 2]]);
  expect(frames.map((_, i) => guide(render(i)) !== null)).toEqual([false, false, true, true]);
});

it("LR-21: đủ 30 điểm ở mọi khung và mọi lúc, không điểm nào cho căn chưa có giá", () => {
  for (let i = 0; i <= LAST; i++) {
    for (const t of [0, 0.3, 0.7, 0.99]) {
      const html = pictureOf(render(i, t));
      const points = names(html, "data-point");
      expect(points).toHaveLength(30);
      expect(points.filter((name) => name !== "")).toEqual(["D", "E"]);
      expect(names(html, "data-mark").filter((mark) => mark === "point")).toHaveLength(30);
    }
  }
});

it.each(ALL)("LR-21: mọi điểm đúng chỗ theo mốc số trên trục, rộng %s", (width) => {
  resize(width);
  const html = render(LAST);
  const [x, y] = [ruler(html, "x"), ruler(html, "y")];
  const key = (px: number, py: number) => `${px.toFixed(3)} ${py.toFixed(3)}`;
  const drawn = [...html.matchAll(/data-point="[^"]*" transform="translate\(([\d.]+) ([\d.]+)\)"/g)];
  expect(drawn.map((m) => key(Number(m[1]), Number(m[2]))).sort()).toEqual(
    apartments.points.map(([area, price]) => key(x(area), y(price))).sort(),
  );
  // Số liệu của D và E ghi tay theo hợp đồng.
  for (const [name, price] of [["D", 3550], ["E", 4050]] as const) {
    const [px, py] = spot(html, `data-point="${name}"`);
    expect(px).toBeCloseTo(x(71), 3);
    expect(py).toBeCloseTo(y(price), 3);
  }
});

it.each(ALL)("LR-21: bảng khớp dữ liệu, căn 70 m² ghi dấu hỏi, rộng %s", (width) => {
  resize(width);
  const html = render(0);
  expect(textsOf(html, "asked")).toEqual(["Căn 70 m²", "?"]);
  expect(textsOf(html, "D")).toEqual(["Căn D · 71 m²", "3.550 triệu đồng"]);
  expect(textsOf(html, "E")).toEqual(["Căn E · 71 m²", "4.050 triệu đồng"]);
  // Dấu hỏi là chữ to nhất trong hình.
  const sizes = names(pictureOf(html), "font-size").map(Number);
  const question = Number(html.split('data-label="asked"')[1].match(/<tspan font-size="(\d+)"/)![1]);
  expect(question).toBe(Math.max(...sizes));
  expect(question).toBeGreaterThanOrEqual(24);
});

it("LR-21: đổi cấu hình thì bảng và mốc trên trục đổi theo", () => {
  const html = render(LAST, 0, { ...base, area: 62 });
  expect(textsOf(html, "asked")).toEqual(["Căn 62 m²", "?"]);
  expect(html).toContain("Căn 62 m² giá bao nhiêu?");
  expect(guide(html)!.x).toBeCloseTo(ruler(html, "x")(62), 3);
});

it.each(ALL)("LR-21: ba căn cùng tỉ lệ, diện tích sàn tỉ lệ với m², rộng %s", (width) => {
  resize(width);
  const html = render(0);
  expect(names(html, "data-home").sort()).toEqual(["D", "E", "asked"]);
  expect(names(html, "data-floor")).toHaveLength(3);
  const perMeter = HOMES.map((name) => {
    const home = html.split(`data-home="${name}"`)[1];
    const scale = Number(home.match(/scale\(([\d.]+)\)/)![1]);
    const corners = cornersOf(home.match(/data-floor="" points="([^"]+)"/)![1]);
    const twice = corners.reduce((sum, [x, y], i) => {
      const [nextX, nextY] = corners[(i + 1) % corners.length];
      return sum + x * nextY - nextX * y;
    }, 0);
    return ((Math.abs(twice) / 2) * scale ** 2) / (name === "asked" ? 70 : 71);
  });
  for (const value of perMeter) expect(Math.abs(value / perMeter[0] - 1)).toBeLessThan(0.005);
});

it("LR-21: ba căn có tường khác màu nhau, và khác các màu có nghĩa trên đồ thị", () => {
  const html = render(0);
  const colors = HOMES.map((name) => {
    const home = html.split(`data-home="${name}"`)[1].split(/data-(?:home|chart-width)=/)[0];
    for (const color of Object.values(COLORS)) expect(home).not.toContain(color);
    return new Set(home.match(/fill="#[0-9a-f]{6}"/g));
  });
  const [asked, d, e] = colors;
  for (const [a, b] of [[asked, d], [asked, e], [d, e]]) {
    expect([...a].filter((color) => !b.has(color)).length).toBeGreaterThan(5);
  }
});

it("căn 70 m² đứng trước, bảng của nó mang màu của vạch nét đứt", () => {
  const html = render(LAST);
  expect(names(html, "data-home").at(-1)).toBe("asked"); // vẽ sau cùng nên không bị che
  const [askedY, dY, eY] = HOMES.map((name) => spot(html, `data-home="${name}"`)[1]);
  expect(askedY).toBeGreaterThan(Math.max(dY, eY));
  expect(html.split('data-label="asked"')[1].split("</g>")[0]).toContain(COLORS.asked);
  for (const name of ["D", "E"]) {
    expect(html.split(`data-label="${name}"`)[1].split("</g>")[0]).not.toContain(COLORS.asked);
  }
});

it.each(ALL)("LR-22: bản sao rời đúng căn 70 m², đáp xuống trục ở đúng 70 và nằm lại, rộng %s", (width) => {
  resize(width);
  const leaving = render(0, 1e-6);
  expect(names(leaving, "data-flying")).toEqual(["asked"]);
  const [, scale, dx, dy] = leaving.split('data-flying="asked"')[1]
    .match(/scale\(([\d.]+)\) translate\(([\d.-]+) ([\d.-]+)\)/)!.map(Number);
  const [x, y] = spot(leaving, 'data-flying="asked"');
  const [homeX, homeY] = spot(leaving, 'data-home="asked"');
  expect(x + dx * scale).toBeCloseTo(homeX, 1);
  expect(y + dy * scale).toBeCloseTo(homeY, 1);

  const landed = render(1);
  expect(names(landed, "data-flying")).toEqual([]);
  const [chartX, chartY] = spot(landed, 'data-chart-width="\\d+"');
  const copy = landed.split('data-landed="asked"')[1];
  const [, small, sx, sy] = copy.match(/scale\(([\d.]+)\) translate\(([\d.-]+) ([\d.-]+)\)/)!.map(Number);
  const [endX, endY] = spot(landed, 'data-landed="asked"');
  const outline = cornersOf(copy.match(/<polygon points="([^"]+)"/)![1]);
  const [frontX, frontY] = outline.reduce((low, corner) => (corner[1] > low[1] ? corner : low));
  const [footX, footY] = [endX + (frontX + sx) * small - chartX, endY + (frontY + sy) * small - chartY];
  expect(footX).toBeCloseTo(ruler(landed, "x")(70), 1);
  // Nằm trên trục, không lấn xuống các mốc số.
  const axis = ruler(landed, "y")(0);
  expect(footY).toBeLessThanOrEqual(axis);
  expect(footY).toBeGreaterThan(axis - 4);

  // Các khung sau vẫn ở đó.
  for (const frame of [2, LAST]) expect(spot(render(frame), 'data-landed="asked"')).toEqual([endX, endY]);
});

it("LR-22: bản sao không bao giờ hóa thành điểm", () => {
  for (const t of [0.1, 0.5, 0.95, 0.999]) {
    const flying = render(0, t).split('data-flying="asked"')[1].split("data-chart-width")[0];
    expect(flying).toContain("<polygon");
    expect(flying).not.toContain("data-mark");
  }
});

it.each(ALL)("LR-22: vạch nét đứt đứng đúng 70 m², đi lên từ bản sao tới dấu hỏi, rộng %s", (width) => {
  resize(width);
  const heights = [0.2, 0.5, 0.8].map((t) => {
    const html = render(1, t);
    const { x, bottom, top } = guide(html)!;
    expect(x).toBeCloseTo(ruler(html, "x")(70), 3);
    return bottom - top;
  });
  expect(heights[0]).toBeLessThan(heights[1]);
  expect(heights[1]).toBeLessThan(heights[2]);

  const html = render(LAST);
  const { x, bottom, top } = guide(html)!;
  expect(x).toBeCloseTo(ruler(html, "x")(70), 3);
  expect(bottom).toBeLessThan(ruler(html, "y")(0));
  const highest = Math.max(...apartments.points.map(([, price]) => price));
  expect(top).toBeLessThan(ruler(html, "y")(highest)); // không gợi ý một mức giá nào
  const [badgeX, badgeY] = spot(html, 'data-predicted=""');
  expect(badgeX).toBe(x);
  expect(badgeY).toBeLessThan(top);
  expect(html.split('data-predicted=""')[1].split("</g>")[0]).toContain("?</text>");
  expect(html).toMatch(/data-asked-tick=""[^>]*>70</);
});

it.each([302, 395, 410, 626, 666, 752, 826, 951, 1066, 1306])(
  "LR-22: chữ D và E không đè vạch, điểm hay nhau, rộng %s",
  (width) => {
    resize(width);
    const html = pictureOf(render(LAST));
    const { x } = guide(html)!;
    const dots = [...html.matchAll(/data-point="[^"]*" transform="translate\(([\d.]+) ([\d.]+)\)"/g)]
      .map((m) => [Number(m[1]), Number(m[2])]);
    const letters = ["D", "E"].map((name) => {
      const [px, py] = spot(html, `data-point="${name}"`);
      const mark = html.split(`data-point="${name}"`)[1].split('data-mark="named"')[1];
      const [, dx, dy, text] = mark.match(/<text x="([^"]+)" y="([^"]+)"[^>]*>(.)</)!;
      expect(text).toBe(name);
      return [px + Number(dx), py + Number(dy)];
    });
    for (const [lx, ly] of letters) {
      expect(Math.abs(lx - x)).toBeGreaterThan(8); // nửa bề rộng chữ là 4,2 px
      for (const [px, py] of dots) expect(Math.hypot(lx - px, ly - py)).toBeGreaterThan(12);
    }
    const [[ax, ay], [bx, by]] = letters;
    expect(Math.hypot(ax - bx, ay - by)).toBeGreaterThan(18);
  },
);

it("căn hộ và bảng giá đứng nguyên ở mọi khung", () => {
  const still = (html: string) => html.match(/ data-(?:home|label)="[^"]*" transform="[^"]*"/g);
  expect(still(render(0))).toHaveLength(6);
  for (const [frame, t] of [[0, 0.5], [1, 0.3], [2, 0.5], [LAST, 1]]) {
    expect(still(render(frame, t))).toEqual(still(render(0)));
  }
});

it("cùng khung, cùng t thì cùng hình, bất kể xem theo thứ tự nào", () => {
  const first = render(1, 0.4);
  render(LAST);
  render(0, 0.9);
  expect(render(1, 0.4)).toBe(first);
  expect(render(0, 1)).toBe(render(1, 0));
  expect(render(1, 1)).toBe(render(2, 0));
});

it.each([302, 395, 410, 626, 666, 752, 826, 951, 1066, 1306])(
  "LR-21: bảng không đè nhau, không lố ra ngoài cảnh hay thẻ đồ thị, rộng %s",
  (width) => {
    resize(width);
    const html = render(0);
    const beside = html.includes("Bên cạnh là đồ thị");
    const boxes = HOMES.map((name) => {
      const [x, y] = spot(html, `data-label="${name}"`);
      const rect = html.split(`data-label="${name}"`)[1].match(/<rect x="([\d.-]+)" y="4.1" width="([\d.]+)" height="([\d.]+)"/)!;
      return { left: x + Number(rect[1]), right: x - Number(rect[1]), top: y, bottom: y + Number(rect[3]) + 5 };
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

// Đo trên trang: ở 1024x768 cảnh cao 492 px thì nút phát chạm đáy; ở đây chừa dư ít nhất 60 px.
it.each([
  ["1024x768", 410, 432],
  ["1280x720", 666, 400],
  ["1440x900", 826, 410],
  ["1920x1080", 1306, 580],
])("LR-21: chiều cao cảnh ở cửa sổ %s", (_, width, room) => {
  resize(width);
  const height = Number(render(LAST).match(/<svg width="\d+" height="([\d.]+)"/)![1]);
  expect(height).toBeLessThanOrEqual(room);
});

it("cùng đồ thị với cảnh homes: cùng kích thước thẻ, cùng mốc số", () => {
  const homes = {
    dataset: "apartments",
    homes: [{ index: 27, name: "A" }, { index: 11, name: "B" }, { index: 15, name: "C" }],
  } as const;
  const config = homesScene.parseConfig(homes);
  const [start] = homesScene.buildFrames(config);
  const read = (html: string) => [names(html, "data-chart-width"), html.match(/<text data-tick="[^<]+</g)];
  for (const width of DESKTOP) {
    resize(width);
    const other = renderToStaticMarkup(<homesScene.Scene config={config} from={start} to={start} t={0} />);
    expect(read(render(0))).toEqual(read(other));
  }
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
    const items = [...legend.matchAll(/<\/svg>([^<]+)<\/li>/g)].map((m) => m[1]);
    expect(items).toEqual(["Căn hộ", "Căn D, E", "Căn 70 m², giá ?"]);
    // Vừa một hàng rộng 395 px: mỗi mục có hình 36 px, khe 4 px, chữ 7,8 px; hai mục cách nhau 16 px.
    expect(items.reduce((sum, text) => sum + 40 + text.length * 7.8, 32)).toBeLessThan(395);
  }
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

it("mô tả cho trình đọc màn hình có đủ số liệu và vị trí đồ thị", () => {
  const [label] = names(render(0), "aria-label");
  expect(label).toBe(
    "Căn 70 m² chưa có giá, bảng giá ghi dấu hỏi. Phía sau là hai căn đã bán, cùng rộng 71 m²: " +
      "căn D giá 3.550 triệu đồng; căn E giá 4.050 triệu đồng. Bên cạnh là đồ thị 30 căn đã bán theo " +
      "diện tích và giá; vạch nét đứt ở 70 m² có dấu hỏi vì chưa biết giá.",
  );
  resize(410);
  expect(names(render(0), "aria-label")[0]).toContain("Bên dưới là đồ thị");
});

describe("parseConfig", () => {
  it("nhận cấu hình đúng", () => {
    expect(parseConfig(base)).toEqual(base);
  });

  const [d, e] = base.neighbors;
  it.each([
    ["không phải đối tượng", null, "đối tượng"],
    ["sai dữ liệu", { ...base, dataset: "hot-tea" }, "dataset"],
    ["thiếu area", { dataset: "apartments", neighbors: [d, e] }, "area phải là một số"],
    ["area là chữ", { ...base, area: "70" }, "area phải là một số"],
    ["area trùng dữ liệu", { ...base, area: 71 }, "trùng một căn đã bán rộng 71 m²"],
    ["area quá nhỏ", { ...base, area: 40 }, "từ 45 đến dưới 85"],
    ["area quá lớn", { ...base, area: 90 }, "từ 45 đến dưới 85"],
    ["thiếu neighbors", { dataset: "apartments", area: 70 }, "neighbors phải có đúng 2 căn"],
    ["một hàng xóm", { ...base, neighbors: [d] }, "neighbors phải có đúng 2 căn"],
    ["ba hàng xóm", { ...base, neighbors: [d, e, { index: 16, name: "F" }] }, "neighbors phải có đúng 2 căn"],
    ["index ngoài dữ liệu", { ...base, neighbors: [d, { index: 30, name: "E" }] }, "index"],
    ["trùng căn", { ...base, neighbors: [d, { index: 3, name: "E" }] }, "index bị trùng"],
    ["trùng tên", { ...base, neighbors: [d, { index: 14, name: "D" }] }, "name bị trùng"],
    ["tên dài", { ...base, neighbors: [d, { index: 14, name: "Căn E" }] }, "name"],
    ["khác diện tích", { ...base, neighbors: [d, { index: 16, name: "E" }] }, "rộng bằng nhau"],
    ["hàng xóm quá lớn", { ...base, neighbors: [{ index: 0, name: "D" }, { index: 10, name: "E" }] }, "từ 45 đến dưới 85"],
  ])("từ chối: %s", (_, raw, reason) => {
    expect(() => parseConfig(raw)).toThrow("Cấu hình cảnh căn chưa có giá sai");
    expect(() => parseConfig(raw)).toThrow(reason);
  });

  it("từ chối hai hàng xóm cùng giá", () => {
    // Dữ liệu không có hai căn nào trùng cả diện tích lẫn giá, nên tạm sửa giá của căn E.
    const point = apartments.points[14];
    const price = point[1];
    try {
      point[1] = 3550;
      expect(() => parseConfig(base)).toThrow("khác giá");
    } finally {
      point[1] = price;
    }
  });
});
