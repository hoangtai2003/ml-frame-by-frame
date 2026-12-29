// Kiểm thử cảnh chủ cửa hàng ở bước 2 của K-means: AT-50, KM-16, KM-09, PLAY-04, PLAY-05, NFR-07, UI-09.
import { expect, test, type Page } from "@playwright/test";
import customers from "../../shared/data/customers.json" with { type: "json" };
import {
  button, clippedTexts, expectFrame, expectStep, measure, openStep, picture, ruler, spread,
  stablePicture, stage, textProblems, waitForLastFrame,
} from "./helpers";

type Customer = number[];
// Cách chia theo hợp đồng, ghi tay để không lấy lại cấu hình trong mã nguồn.
const upper = ([, spend]: Customer) => spend >= 380;
const lower = (customer: Customer) => !upper(customer);
const lowerLeft = (customer: Customer) => lower(customer) && customer[0] <= 22;
const lowerRight = (customer: Customer) => lower(customer) && customer[0] >= 25;
const WAYS = [
  { name: "Cách 1: hai nhóm", groups: [upper, lower] },
  { name: "Cách 2: ba nhóm", groups: [upper, lowerLeft, lowerRight] },
];
const sizesOf = ({ groups }: (typeof WAYS)[number]) =>
  groups.map((belongs) => customers.points.filter(belongs).length);

const way = (page: Page, number: number) => page.locator(`.scene [data-way="${number}"]`);

/** Với mỗi điểm của một cách: các vòng chứa nó, xét trên nét đang hiện trên màn hình. */
const loopsAround = (page: Page, number: number) =>
  way(page, number).evaluate((card) => {
    const loops = [...card.querySelectorAll<SVGPathElement>("[data-loop]")];
    return [...card.querySelectorAll("[data-point] [data-mark]")].map((mark) => {
      const { left, right, top, bottom } = mark.getBoundingClientRect();
      const center = new DOMPoint((left + right) / 2, (top + bottom) / 2);
      return loops.flatMap((loop, i) =>
        loop.isPointInFill(center.matrixTransform(loop.getScreenCTM()!.inverse())) ? [i] : [],
      );
    });
  });

/** Các chữ bị nét khoanh chạm vào, và các chữ tràn khỏi thẻ đồ thị. */
const cardProblems = (page: Page) =>
  page.locator(".scene").evaluate((scene) => {
    const problems: string[] = [];
    const texts = [...scene.querySelectorAll<SVGTextElement>("svg text")];
    for (const loop of scene.querySelectorAll<SVGPathElement>("[data-loop]")) {
      const matrix = loop.getScreenCTM()!;
      const half = parseFloat(getComputedStyle(loop).strokeWidth) / 2;
      const spots = Array.from({ length: Math.ceil(loop.getTotalLength() / 2) }, (_, i) =>
        new DOMPoint(...(({ x, y }) => [x, y])(loop.getPointAtLength(i * 2))).matrixTransform(matrix),
      );
      for (const text of texts) {
        const { left, right, top, bottom } = text.getBoundingClientRect();
        const touched = spots.some(
          ({ x, y }) => x > left - half && x < right + half && y > top - half && y < bottom + half,
        );
        if (touched) problems.push(`vòng đè ${text.textContent}`);
      }
    }
    for (const card of scene.querySelectorAll("[data-way]")) {
      const frame = [...card.querySelectorAll("rect")].at(-1)!.getBoundingClientRect(); // mặt thẻ
      for (const text of card.querySelectorAll("text")) {
        const { left, right, top, bottom } = text.getBoundingClientRect();
        if (left < frame.left || right > frame.right || top < frame.top || bottom > frame.bottom) {
          problems.push(`${text.textContent} tràn khỏi thẻ`);
        }
      }
    }
    return problems;
  });

/** Ghi lại nét khoanh của hai cách sau mỗi lần cảnh thay đổi. */
type Strokes = [first: string[], second: string[]];
const watchLoops = () => {
  const seen: Strokes[] = [];
  Object.assign(window, { seen });
  new MutationObserver(() => {
    if (!document.querySelector("[data-way]")) return;
    const strokes = [1, 2].map((number) =>
      [...document.querySelectorAll(`[data-way="${number}"] [data-loop]`)].map((e) => e.getAttribute("d")!),
    ) as Strokes;
    if (JSON.stringify(seen.at(-1)) !== JSON.stringify(strokes)) seen.push(strokes);
  }).observe(document, { subtree: true, childList: true, attributes: true });
};
const seenLoops = (page: Page) => page.evaluate(() => (window as unknown as { seen: Strokes[] }).seen);

for (const [width, height] of [[1024, 768], [1280, 720], [1440, 900], [1920, 1080]]) {
  test(`AT-50: hai cách khoanh trên cùng 60 khách, ở ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openStep(page, 2);
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator("[data-shop]")).toHaveCount(1);
    await expect(page.locator("[data-owner]")).toHaveCount(1);
    await expect(page.locator("[data-way]")).toHaveCount(2);
    await waitForLastFrame(page);
    const end = await picture(page);

    for (const [i, { name, groups }] of WAYS.entries()) {
      await expect(way(page, i + 1).getByText(name, { exact: true })).toHaveCount(1);
      await expect(way(page, i + 1).locator("[data-loop]")).toHaveCount(groups.length);
      await expect(way(page, i + 1).locator('[data-point] [data-mark="unassigned"]')).toHaveCount(60);

      // Vị trí của đủ 60 khách đúng theo mốc số trên trục.
      const { ticks, points } = await measure(way(page, i + 1));
      const [x, y] = [ruler(ticks.x), ruler(ticks.y)];
      expect(points).toHaveLength(60);
      const around = await loopsAround(page, i + 1);
      const left = points.map((point, index) => ({ ...point, loops: around[index] }));
      for (const customer of customers.points) {
        const off = left.map((point) => Math.hypot(point.x - x.at(customer[0]), point.y - y.at(customer[1])));
        const nearest = off.indexOf(Math.min(...off));
        expect(off[nearest], `${name}, khách ${customer}`).toBeLessThanOrEqual(1.5);
        // Mỗi khách nằm trong đúng một vòng, là vòng của nhóm mình.
        const group = groups.findIndex((belongs) => belongs(customer));
        expect(left[nearest].loops, `${name}, khách ${customer}`).toEqual([group]);
        left.splice(nearest, 1);
      }
      // KM-09: một độ lệch chuẩn dài bằng nhau trên hai trục.
      expect((x.perUnit * spread(0)) / (-y.perUnit * spread(1))).toBeCloseTo(1, 1);
    }

    // Vòng cùng màu với tên thẻ, là màu trung tính của chữ, không phải màu nhóm.
    const colors = await page.locator(".scene").evaluate((scene) => ({
      loops: [...scene.querySelectorAll("[data-loop]")].map((e) => getComputedStyle(e).stroke),
      name: getComputedStyle(scene.querySelector("[data-way] text")!).fill,
    }));
    expect(colors.loops).toEqual(Array(5).fill(colors.name));

    // Chữ ở khung cuối.
    expect(await clippedTexts(page)).toEqual([]);
    expect(await textProblems(page)).toEqual([]);
    expect(await cardProblems(page)).toEqual([]);

    // Thấy trọn cảnh, chú giải và nút phát mà không phải cuộn.
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    for (const part of [".scene > svg", ".legend", ".player-controls"]) {
      const box = (await page.locator(part).boundingBox())!;
      expect(box.y, part).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height, part).toBeLessThanOrEqual(height);
    }

    // Phát lại: cách 1 vẽ dần tới đủ hai vòng, sau đó mới tới cách 2.
    await page.evaluate(watchLoops);
    await button(page, "Phát lại").click();
    await waitForLastFrame(page);
    const seen = await seenLoops(page);
    const [first, second] = seen[seen.length - 1];
    expect([first.length, second.length]).toEqual([2, 3]);
    const started = seen.findIndex((strokes) => strokes[1].length > 0);
    expect(seen[0]).toEqual([[], []]);
    expect(seen.slice(0, started).filter(([a]) => a.length > 0).length).toBeGreaterThan(3); // vẽ dần
    for (const strokes of seen.slice(started)) expect(strokes[0]).toEqual(first);
    expect(await picture(page)).toBe(end);
  });
}

test("AT-50: phép kiểm bắt được vòng bỏ sót khách, vòng đè chữ và chữ tràn thẻ", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openStep(page, 2);
  await page.evaluate(() => document.fonts.ready);
  await waitForLastFrame(page);
  expect(await cardProblems(page)).toEqual([]);
  const loop = way(page, 2).locator("[data-loop]").nth(2);
  await loop.evaluate((e) => e.setAttribute("transform", "translate(-60 0)"));
  const counts = (await loopsAround(page, 2)).map((loops) => loops.length);
  expect(counts).toContain(0);
  expect(counts).toContain(2);
  await loop.evaluate((e) => e.setAttribute("transform", "translate(0 30)"));
  expect((await cardProblems(page)).join()).toContain("vòng đè 40");
  await loop.evaluate((e) => e.removeAttribute("transform"));
  await way(page, 1).locator("text").first().evaluate((e) => (e.textContent = "Cách 1: chia khách thành hai nhóm lớn"));
  expect((await cardProblems(page)).join()).toContain("tràn khỏi thẻ");
});

test("KM-16: dừng khi đang vẽ từng cách rồi chạy tiếp", async ({ page }) => {
  await openStep(page, 2);
  await waitForLastFrame(page);
  const end = await picture(page);
  for (const [number, counts] of [[1, [1, 0]], [2, [2, 1]]] as const) {
    // Bấm Dừng ngay trong trang khi nét đầu tiên của cách này vừa hiện, để không lệ thuộc máy nhanh hay chậm.
    await page.evaluate((shown) => {
      const observer = new MutationObserver(() => {
        if (!document.querySelector(`[data-way="${shown}"] [data-loop]`)) return;
        observer.disconnect();
        [...document.querySelectorAll("button")].find((b) => b.textContent === "Dừng")!.click();
      });
      // Chờ cảnh về khung đầu rồi mới theo dõi, vì khung cuối đã có đủ vòng.
      const rewound = new MutationObserver(() => {
        if (document.querySelector(".scene [data-loop]")) return;
        rewound.disconnect();
        observer.observe(document.querySelector(".scene")!, { subtree: true, childList: true });
      });
      rewound.observe(document.querySelector(".scene")!, { subtree: true, childList: true });
    }, number);
    await button(page, "Phát lại").click();
    await expect(button(page, "Chạy tiếp")).toBeVisible();
    for (const i of [0, 1]) await expect(way(page, i + 1).locator("[data-loop]")).toHaveCount(counts[i]);
    const paused = await picture(page);
    expect(paused).not.toBe(end);
    await page.waitForTimeout(400);
    expect(await picture(page)).toBe(paused);
    await button(page, "Chạy tiếp").click();
    await waitForLastFrame(page);
    expect(await picture(page)).toBe(end);
  }
});

test("NFR-07: bước 2 tới thẳng khung cuối khi giảm chuyển động, cả khi phát lại", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(watchLoops);
  await openStep(page, 2);
  await expect(stage(page)).toHaveAttribute("data-frame", "2", { timeout: 500 });
  await expect(page.locator("[data-loop]")).toHaveCount(5);
  const end = await picture(page);
  await button(page, "Phát lại").click();
  await expect(stage(page)).toHaveAttribute("data-frame", "2", { timeout: 500 });
  expect(await picture(page)).toBe(end);
  // Chỉ từng thấy hình chưa có vòng hoặc hình đã đủ vòng, không có nét vẽ dở.
  const seen = await seenLoops(page);
  const drawn = seen.filter((strokes) => strokes.flat().length > 0);
  expect(drawn.length).toBeGreaterThan(0);
  for (const strokes of drawn) expect(strokes).toEqual(seen[seen.length - 1]);
});

test("PLAY-05: sang bước 3 khi đang vẽ thì không sót vòng nào, quay lại thì phát từ đầu", async ({ page }) => {
  const errors: unknown[] = [];
  page.on("pageerror", (error) => errors.push(error));
  await openStep(page, 3);
  await expectStep(page, 3);
  const wanted = await picture(page);
  await openStep(page, 2);
  await expect(page.locator("[data-owner]")).toHaveCount(1);
  await waitForLastFrame(page);
  const end = await stablePicture(page);
  // Bấm Tiếp ngay trong trang khi cách 2 vừa bắt đầu, để chắc chắn là đang vẽ dở.
  await page.evaluate(() => {
    const observer = new MutationObserver(() => {
      const drawn = document.querySelectorAll('[data-way="2"] [data-loop]').length;
      if (drawn !== 1) return;
      observer.disconnect();
      [...document.querySelectorAll<HTMLElement>("a, button")].find((e) => e.textContent!.startsWith("Tiếp:"))!.click();
    });
    observer.observe(document.querySelector(".scene")!, { subtree: true, childList: true });
  });
  await button(page, "Phát lại").click();
  await expectStep(page, 3);
  await expect(page.locator("[data-owner], [data-shop], [data-loop]")).toHaveCount(0);
  await page.waitForTimeout(800);
  expect(await picture(page)).toBe(wanted);
  await button(page, "Lùi").click();
  await expectStep(page, 2);
  await expectFrame(page, 0);
  await waitForLastFrame(page);
  expect(await stablePicture(page)).toBe(end);
  expect(errors).toEqual([]);
});

test("PLAY-04: mở lại bước 2 bằng địa chỉ thì cho cùng hình", async ({ page }) => {
  await openStep(page, 2);
  await waitForLastFrame(page);
  const first = await stablePicture(page);
  await page.goto("about:blank");
  await openStep(page, 2);
  await waitForLastFrame(page);
  expect(await stablePicture(page)).toBe(first);
});

test("KM-16, UI-09: trình đọc màn hình nghe đúng số khách từng vòng, chú giải đủ ký hiệu", async ({ page }) => {
  await openStep(page, 2);
  await waitForLastFrame(page);
  const image = page.locator(".scene").getByRole("img");
  await expect(image).toHaveCount(1);
  await expect(image).toHaveAccessibleName(/Chủ cửa hàng đang phân vân giữa hai cách chia cùng 60 khách/);
  for (const [i, option] of WAYS.entries()) {
    const sizes = sizesOf(option);
    const around = await loopsAround(page, i + 1);
    expect(sizes.map((_, loop) => around.filter((loops) => loops.includes(loop)).length)).toEqual(sizes);
    const counts = sizes.map((size) => `${size} khách`);
    const spoken = `${counts.slice(0, -1).join(", ")} và ${counts.at(-1)}`;
    await expect(image).toHaveAccessibleName(
      new RegExp(`${option.name}, khoanh ${sizes.length} vòng, có ${spoken}\\.`),
    );
  }

  // Xét ở khung cuối, khi mọi ký hiệu đã hiện.
  await expect(page.getByRole("list", { name: "Chú giải" }).getByRole("listitem")).toHaveText([
    "Khách", "Nhóm khoanh bằng tay", "Chủ đang phân vân",
  ]);
  const marks = (selector: string) =>
    page.locator(selector).evaluateAll((all) => [...new Set(all.map((e) => (e as SVGElement).dataset.mark))].sort());
  expect(await marks(".scene > svg [data-mark]")).toEqual(["loop", "question", "unassigned"]);
  expect(await marks(".legend [data-mark]")).toEqual(["loop", "question", "unassigned"]);
});
