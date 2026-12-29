// Kiểm chỗ dành cho tên trục, mốc số và chú giải khi chữ đều bề rộng: UI-09, UI-13.
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import apartments from "../../../shared/data/apartments.json";
import customers from "../../../shared/data/customers.json";
import hotTea from "../../../shared/data/hot-tea.json";
import {
  Axes,
  axisTitle,
  CHAR_WIDTH,
  FONT_SIZE,
  GRID,
  INK,
  MUTED,
  NEUTRAL,
  splitWidth,
  SURFACE,
} from "./plot";

const LENGTHS = [230, 260, 302, 340, 450];

it.each([customers, apartments, hotTea])("tên trục dọc không dài hơn trục ($attributes.1.label)", (data) => {
  const { label, unit } = data.attributes[1];
  for (const length of LENGTHS) {
    const lines = axisTitle(label, unit, length);
    expect(lines.join(" ")).toBe(`${label} (${unit})`);
    for (const line of lines) expect(line.length * CHAR_WIDTH).toBeLessThanOrEqual(length);
  }
});

it("tên trục chỉ xuống dòng khi thiếu chỗ, và xuống ở trước đơn vị", () => {
  const { label, unit } = customers.attributes[1];
  expect(axisTitle(label, unit, 450)).toHaveLength(1);
  expect(axisTitle(label, unit, 230)).toEqual([label, `(${unit})`]);
});

it("vẽ đủ các dòng của tên trục, mỗi dòng một phần tử", () => {
  const html = renderToStaticMarkup(
    <Axes
      left={76}
      right={290}
      top={10}
      bottom={240}
      xTicks={[]}
      yTicks={[]}
      xLabel="Ngang"
      yTitle={["Dọc", "(cốc)"]}
    />,
  );
  const titles = [...html.matchAll(/data-axis-title="y" y="(\d+)">([^<]+)</g)];
  expect(titles.map((m) => m[2])).toEqual(["Dọc", "(cốc)"]);
  expect(Number(titles[1][1]) - Number(titles[0][1])).toBeGreaterThanOrEqual(FONT_SIZE * 1.32);
});

it("chú giải nằm cạnh hình khi đủ chỗ, và hình luôn rộng hơn chú giải", () => {
  expect(splitWidth(302)).toEqual({ beside: false, plotWidth: 302 });
  expect(splitWidth(710)).toEqual({ beside: false, plotWidth: 540 });
  for (const width of [730, 752, 826, 1000]) {
    const { beside, plotWidth } = splitWidth(width);
    expect(beside).toBe(true);
    expect(width - plotWidth).toBeGreaterThanOrEqual(252);
    expect(plotWidth).toBeGreaterThan(width / 2);
  }
});

it("NFR-08: màu lấy từ tokens.css, điểm chưa gán đạt 3:1 và lưới nhạt hơn", () => {
  const css = readFileSync(new URL("../styles/tokens.css", import.meta.url), "utf8");
  const luminance = (variable: string) => {
    const name = variable.slice(4, -1); // bỏ "var(" và ")"
    const hex = css.match(new RegExp(`${name}: #([0-9a-f]{6})`))![1];
    const [r, g, b] = [0, 2, 4].map((i) => {
      const value = parseInt(hex.slice(i, i + 2), 16) / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (color: string) => (luminance(SURFACE) + 0.05) / (luminance(color) + 0.05);
  expect(contrast(NEUTRAL)).toBeGreaterThanOrEqual(3);
  expect(contrast(MUTED)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(INK)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(GRID)).toBeLessThan(1.6);
});
