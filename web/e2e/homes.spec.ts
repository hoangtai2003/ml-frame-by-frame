// Kiểm thử cảnh dãy căn hộ ở bước 1 của linear regression: AT-51, LR-13, LR-19, LR-20, PLAY-04, PLAY-05, NFR-07, UI-09.
import { expect, test, type Page } from "@playwright/test";
import apartments from "../../shared/data/apartments.json" with { type: "json" };
import {
  button, clippedTexts, expectFrame, expectStep, measure, next, openStep, picture, ruler,
  stablePicture, stage, textProblems, waitForLastFrame,
} from "./helpers";

/** Ba căn theo hợp đồng, ghi tay để không lấy lại cấu hình trong mã nguồn. */
const HOMES = {
  A: { point: [36, 2100], board: ["Căn A · 36 m²", "2.100 triệu đồng"] },
  B: { point: [65, 3400], board: ["Căn B · 65 m²", "3.400 triệu đồng"] },
  C: { point: [107, 5150], board: ["Căn C · 107 m²", "5.150 triệu đồng"] },
};
const NAMES = Object.keys(HOMES) as (keyof typeof HOMES)[];
const open = (page: Page, step = 1) => openStep(page, step, "linear-regression");

/** Diện tích sàn của từng căn, tính bằng px² từ các đỉnh của đa giác trên màn hình. */
const floorAreas = (page: Page) =>
  page.locator(".scene").evaluate((scene) =>
    Object.fromEntries(
      [...scene.querySelectorAll<SVGPolygonElement>("[data-floor]")].map((floor) => {
        const matrix = floor.getScreenCTM()!;
        const corners = [...floor.points].map((corner) => corner.matrixTransform(matrix));
        const twice = corners.reduce((sum, { x, y }, i) => {
          const following = corners[(i + 1) % corners.length];
          return sum + x * following.y - following.x * y;
        }, 0);
        return [floor.closest<SVGElement>("[data-home]")!.dataset.home!, Math.abs(twice) / 2];
      }),
    ),
  );

/** Độ lệch lớn nhất của số px² trên mỗi m² giữa ba căn, so với mức trung bình. */
async function floorError(page: Page) {
  const areas = await floorAreas(page);
  expect(Object.keys(areas).sort()).toEqual(NAMES);
  const perMeter = NAMES.map((name) => areas[name] / HOMES[name].point[0]);
  const mean = perMeter.reduce((sum, value) => sum + value, 0) / perMeter.length;
  return Math.max(...perMeter.map((value) => Math.abs(value / mean - 1)));
}

/** Các góc sàn bị căn khác hoặc bảng giá che mất. */
const hiddenCorners = (page: Page) =>
  page.locator(".scene").evaluate((scene) =>
    [...scene.querySelectorAll<SVGPolygonElement>("[data-floor]")].flatMap((floor) => {
      const matrix = floor.getScreenCTM()!;
      const corners = [...floor.points].map((corner) => corner.matrixTransform(matrix));
      const middle = {
        x: corners.reduce((sum, { x }) => sum + x, 0) / corners.length,
        y: corners.reduce((sum, { y }) => sum + y, 0) / corners.length,
      };
      const home = floor.closest<SVGElement>("[data-home]")!;
      return corners.flatMap(({ x, y }, i) => {
        // Lùi vào trong một chút để không trúng nét viền.
        const top = document.elementFromPoint(x + (middle.x - x) * 0.05, y + (middle.y - y) * 0.05);
        return top?.closest("[data-home]") === home ? [] : [`${home.dataset.home} góc ${i}`];
      });
    }),
  );

for (const [width, height] of [[1024, 768], [1280, 720], [1440, 900], [1920, 1080]]) {
  test(`AT-51: ba căn hộ hóa thành điểm rồi đủ 30 điểm, ở ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    await page.evaluate(() => document.fonts.ready);
    await waitForLastFrame(page);
    const end = await picture(page);

    // Bảng giá đúng với dữ liệu.
    await expect(page.locator("[data-home]")).toHaveCount(3);
    await expect(page.locator("[data-label]")).toHaveCount(3);
    for (const name of NAMES) {
      expect(apartments.points).toContainEqual(HOMES[name].point);
      await expect(page.locator(`[data-home="${name}"]`)).toHaveCount(1);
      await expect(page.locator(`[data-label="${name}"] text`)).toHaveText(HOMES[name].board);
    }

    // Diện tích sàn tỉ lệ với số m², và sàn nhìn thấy trọn.
    expect(await floorError(page)).toBeLessThanOrEqual(0.02);
    expect(await hiddenCorners(page)).toEqual([]);

    // Vị trí đúng theo mốc số trên trục, cho ba căn và cho cả 30 điểm.
    const { ticks, points } = await measure(page.locator(".scene"));
    const [x, y] = [ruler(ticks.x), ruler(ticks.y)];
    const near = (point: { x: number; y: number }, [area, price]: number[]) =>
      Math.abs(point.x - x.at(area)) <= 1.5 && Math.abs(point.y - y.at(price)) <= 1.5;
    for (const name of NAMES) {
      const drawn = points.filter((point) => point.name === name);
      expect(drawn).toHaveLength(1);
      expect(near(drawn[0], HOMES[name].point), name).toBe(true);
    }
    expect(points).toHaveLength(30);
    const left = [...points];
    for (const [area, price] of apartments.points) {
      const off = left.map((point) => Math.hypot(point.x - x.at(area), point.y - y.at(price)));
      const nearest = off.indexOf(Math.min(...off));
      expect(near(left[nearest], [area, price]), `căn ${area} m², ${price} triệu`).toBe(true);
      left.splice(nearest, 1);
    }

    // Chữ ở khung cuối.
    expect(await clippedTexts(page)).toEqual([]);
    expect(await textProblems(page)).toEqual([]);

    // Thấy trọn cảnh, chú giải và nút phát mà không phải cuộn.
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    for (const part of [".scene > svg", ".legend", ".player-controls"]) {
      const box = (await page.locator(part).boundingBox())!;
      expect(box.y, part).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height, part).toBeLessThanOrEqual(height);
    }

    // Phát lại và ghi mọi hình đã hiện: A, B, C lần lượt, sau đó mới tới các căn khác.
    await page.evaluate(() => {
      const seen: string[] = [];
      Object.assign(window, { seen });
      new MutationObserver(() => {
        const list = (selector: string, key: string) =>
          [...document.querySelectorAll<SVGElement>(`.scene ${selector}`)].map((e) => e.dataset[key]).join("");
        const others = document.querySelectorAll('.scene [data-point=""]').length;
        const state = `${list("[data-point]", "point")}|${list("[data-flying]", "flying")}|${others > 0 ? "+" : ""}`;
        if (seen.at(-1) !== state) seen.push(state);
      }).observe(document.querySelector(".scene")!, { subtree: true, childList: true, attributes: true });
    });
    await button(page, "Phát lại").click();
    await waitForLastFrame(page);
    const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen);
    // Trạng thái nghỉ giữa hai căn chỉ hiện khi một nhịp rơi đúng vào khung, nên bỏ qua.
    const moving = seen.filter((state) => !state.endsWith("||"));
    expect(moving).toEqual(["|A|", "A|B|", "AB|C|", "ABC||+"]);
    expect(await picture(page)).toBe(end);
  });
}

test("AT-51: phép kiểm bắt được sàn sai tỉ lệ và sàn bị che", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await waitForLastFrame(page);
  const home = page.locator('[data-home="B"]');
  const placed = (await home.getAttribute("transform"))!;
  // Diện tích lớn hơn 4% thì phải vượt mức cho phép.
  await home.evaluate((e, transform) => e.setAttribute("transform", `${transform} scale(1.02)`), placed);
  expect(await floorError(page)).toBeGreaterThan(0.02);
  await home.evaluate((e, transform) => e.setAttribute("transform", `translate(60 -40) ${transform}`), placed);
  expect(await hiddenCorners(page)).not.toEqual([]);
});

test("LR-20: dừng khi từng căn đang bay rồi chạy tiếp, cuối cùng vẫn cùng một hình", async ({ page }) => {
  await open(page);
  await waitForLastFrame(page);
  const end = await picture(page);
  for (const name of NAMES) {
    // Bấm Dừng ngay trong trang khi căn này vừa rời chỗ, để không lệ thuộc máy nhanh hay chậm.
    await page.evaluate((flying) => {
      const observer = new MutationObserver(() => {
        if (!document.querySelector(`[data-flying="${flying}"]`)) return;
        observer.disconnect();
        [...document.querySelectorAll("button")].find((b) => b.textContent === "Dừng")!.click();
      });
      observer.observe(document.querySelector(".scene")!, { subtree: true, childList: true });
    }, name);
    await button(page, "Phát lại").click();
    await expect(button(page, "Chạy tiếp")).toBeVisible();
    await expect(page.locator(`[data-flying="${name}"]`)).toHaveCount(1);
    await expect(page.locator("[data-flying]")).toHaveCount(1);
    await expect(page.locator(`[data-point="${name}"]`)).toHaveCount(0);
    const paused = await picture(page);
    expect(paused).not.toBe(end);
    await page.waitForTimeout(400);
    expect(await picture(page)).toBe(paused);
    await button(page, "Chạy tiếp").click();
    await waitForLastFrame(page);
    expect(await picture(page)).toBe(end);
  }
});

for (const [width, height] of [[1280, 720], [1440, 900], [1920, 1080]]) {
  test(`LR-20: đường bay từ căn hộ tới điểm, không che chữ, ở ${width}x${height}`, async ({ page }) => {
    // Tự điều khiển đồng hồ, để máy nhanh hay chậm đều xét đúng những nhịp như nhau.
    await page.addInitScript(() => {
      let now = 0;
      let waiting: FrameRequestCallback[] = [];
      performance.now = () => now;
      window.requestAnimationFrame = (callback) => waiting.push(callback);
      window.cancelAnimationFrame = () => (waiting = []);
      Object.assign(window, {
        tick: () => {
          now += 20;
          const due = waiting;
          waiting = [];
          due.forEach((callback) => callback(now));
        },
      });
    });
    await page.setViewportSize({ width, height });
    await open(page);
    await page.evaluate(() => document.fonts.ready);
    const samples = await page.evaluate(async () => {
      const list = [];
      const box = (e: Element) => e.getBoundingClientRect();
      for (let i = 0; i < 150; i++) {
        (window as unknown as { tick(): void }).tick();
        await new Promise((resolve) => setTimeout(resolve, 5)); // chờ React vẽ
        const copy = document.querySelector<SVGElement>("[data-flying]");
        if (!copy) continue;
        const at = box(copy);
        const [x, y] = [(at.left + at.right) / 2, (at.top + at.bottom) / 2];
        const home = box(document.querySelector(`[data-home="${copy.dataset.flying}"]`)!);
        const chart = box(document.querySelector("[data-chart-width]")!);
        // Đa giác đầu tiên của bản sao là đường viền ngoài. Hộp bao thì rộng hơn hẳn vì hình có dáng thoi.
        const outline = copy.querySelector("polygon");
        const covers = (px: number, py: number) =>
          outline!.isPointInFill(new DOMPoint(px, py).matrixTransform(outline!.getScreenCTM()!.inverse()));
        list.push({
          name: copy.dataset.flying!,
          x,
          y,
          atHome: x > home.left && x < home.right && y > home.top && y < home.bottom,
          inChart: x > chart.left && y > chart.top,
          apartment: copy.querySelector("polygon") !== null && !copy.querySelector("[data-mark]"),
          crossed: [...document.querySelectorAll(".scene > svg text")]
            .filter((text) => {
              const b = box(text);
              if (!outline || at.left > b.right || b.left > at.right || at.top > b.bottom || b.top > at.bottom) return false;
              // Xét từng chấm cách nhau 2 px trong vùng có nét chữ, bỏ khoảng trống của dòng ở trên và dưới.
              for (let px = b.left; px <= b.right; px += 2) {
                for (let py = b.top + 3; py <= b.bottom - 2; py += 2) if (covers(px, py)) return true;
              }
              return false;
            })
            .map((text) => text.textContent),
        });
      }
      return list;
    });
    await waitForLastFrame(page);
    const { points } = await measure(page.locator(".scene"));
    for (const name of NAMES) {
      const flight = samples.filter((sample) => sample.name === name);
      expect(flight.length, name).toBeGreaterThan(25);
      // PLAY-08: từ nhịp đầu tới nhịp cuối, mỗi nhịp cách nhau 20 ms.
      expect((flight.length - 1) * 20, `${name}: thời gian bay`).toBeLessThanOrEqual(700);
      expect(flight[0].atHome, `${name}: nhịp đầu ở trên căn của nó`).toBe(true);
      const inChart = flight.filter((sample) => sample.apartment && sample.inChart);
      expect(inChart.length, `${name}: số nhịp còn là căn hộ trong đồ thị`).toBeGreaterThanOrEqual(3);
      const [last, dot] = [flight[flight.length - 1], points.find((point) => point.name === name)!];
      expect(Math.hypot(last.x - dot.x, last.y - dot.y), `${name}: cách chỗ đáp`).toBeLessThan(5);
      expect(flight.flatMap((sample) => sample.crossed), `${name}: đi qua chữ`).toEqual([]);
    }
  });
}

test("LR-19: cùng phạm vi trục và cùng 30 căn với bước 2", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  /** Hai đầu của mỗi trục và mọi điểm, đổi từ px trên màn hình về m² và triệu đồng. */
  const read = async (step: number) => {
    await open(page, step);
    await expectStep(page, step);
    if (step === 1) await waitForLastFrame(page); // bước 2 đứng yên ở khung 0
    const { ticks, points } = await measure(page.locator(".scene"));
    const [x, y] = [ruler(ticks.x), ruler(ticks.y)];
    const area = (px: number) => ticks.x[0].value + (px - x.at(ticks.x[0].value)) / x.perUnit;
    const price = (px: number) => ticks.y[0].value + (px - y.at(ticks.y[0].value)) / y.perUnit;
    const grid = await page.locator(".scene").evaluate((scene) => {
      const line = (axis: string) =>
        scene.querySelector(`[data-tick="${axis}"]`)!.parentElement!.querySelector("line")!.getBoundingClientRect();
      return { left: line("y").left, right: line("y").right, top: line("x").top, bottom: line("x").bottom };
    });
    return {
      range: [area(grid.left), area(grid.right), price(grid.bottom), price(grid.top)],
      points: points.map((point) => [area(point.x), price(point.y)]),
    };
  };
  const [first, second] = [await read(1), await read(2)];
  for (const { range, points } of [first, second]) {
    expect(points).toHaveLength(30);
    // Sai số cho phép ứng với khoảng 1,5 px.
    [30, 115, 0, 7000].forEach((edge, i) =>
      expect(Math.abs(range[i] - edge), `mép ${edge}`).toBeLessThanOrEqual(i < 2 ? 0.6 : 50),
    );
    const left = [...points];
    for (const [area, price] of apartments.points) {
      const off = left.map((point) => Math.hypot((point[0] - area) / 0.6, (point[1] - price) / 50));
      const nearest = off.indexOf(Math.min(...off));
      expect(off[nearest], `căn ${area} m², ${price} triệu`).toBeLessThanOrEqual(1);
      left.splice(nearest, 1);
    }
  }
});

test("NFR-07: dãy căn hộ tới thẳng khung cuối khi giảm chuyển động, cả khi phát lại", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  // Ghi lại nếu có lúc nào bản sao của căn hộ hiện ra.
  await page.addInitScript(() => {
    Object.assign(window, { flew: false });
    new MutationObserver(() => {
      if (document.querySelector("[data-flying]")) Object.assign(window, { flew: true });
    }).observe(document, { subtree: true, childList: true });
  });
  await open(page);
  await expect(stage(page)).toHaveAttribute("data-frame", "4", { timeout: 500 });
  await expect(page.locator("[data-point]")).toHaveCount(30);
  const end = await picture(page);
  await button(page, "Phát lại").click();
  await expect(stage(page)).toHaveAttribute("data-frame", "4", { timeout: 500 });
  expect(await picture(page)).toBe(end);
  expect(await page.evaluate(() => (window as unknown as { flew: boolean }).flew)).toBe(false);
});

test("PLAY-05: sang bước 2 khi căn hộ đang bay thì không sót chuyển động, quay lại thì phát từ đầu", async ({ page }) => {
  const errors: unknown[] = [];
  page.on("pageerror", (error) => errors.push(error));
  await open(page, 2);
  await expectStep(page, 2);
  const wanted = await stablePicture(page);
  await open(page);
  await expect(page.locator("[data-home]")).toHaveCount(3);
  await waitForLastFrame(page);
  const end = await stablePicture(page);
  // Bấm Tiếp ngay trong trang khi căn B đang bay, để chắc chắn là còn dở.
  await page.evaluate(() => {
    const observer = new MutationObserver(() => {
      if (!document.querySelector('[data-flying="B"]')) return;
      observer.disconnect();
      Object.assign(window, { left: true });
      [...document.querySelectorAll<HTMLElement>("a, button")].find((e) => e.textContent!.startsWith("Tiếp:"))!.click();
    });
    observer.observe(document.querySelector(".scene")!, { subtree: true, childList: true });
  });
  await button(page, "Phát lại").click();
  await expectStep(page, 2);
  expect(await page.evaluate(() => (window as unknown as { left?: boolean }).left)).toBe(true);
  await expect(page.locator("[data-flying], [data-home], [data-label]")).toHaveCount(0);
  await page.waitForTimeout(800);
  expect(await stablePicture(page)).toBe(wanted);
  await button(page, "Lùi").click();
  await expectStep(page, 1);
  await expectFrame(page, 0);
  await expect(page.locator("[data-point]")).toHaveCount(0);
  await waitForLastFrame(page);
  expect(await stablePicture(page)).toBe(end);
  await expect(next(page)).toHaveText("Tiếp: Vấn đề");
  expect(errors).toEqual([]);
});

test("PLAY-04: mở lại bước 1 của linear regression bằng địa chỉ thì cho cùng hình", async ({ page }) => {
  await open(page);
  await waitForLastFrame(page);
  const first = await stablePicture(page);
  await page.goto("about:blank");
  await open(page);
  await waitForLastFrame(page);
  expect(await stablePicture(page)).toBe(first);
});

test("LR-19, LR-13, UI-09: lời mô tả đúng số liệu, ô chỉ số chưa có, chú giải đủ ký hiệu", async ({ page }) => {
  await open(page);
  const metrics = page.locator(".metrics dd");
  await expect(metrics).toHaveText(["chưa có", "chưa có", "chưa có"]); // từ khung đầu
  await waitForLastFrame(page);
  await expect(metrics).toHaveText(["chưa có", "chưa có", "chưa có"]);

  const image = page.locator(".scene").getByRole("img");
  await expect(image).toHaveCount(1);
  await expect(image).toHaveAccessibleName(
    "Ba căn hộ to nhỏ khác nhau, mỗi căn có bảng giá: căn A rộng 36 m², giá 2.100 triệu đồng; " +
      "căn B rộng 65 m², giá 3.400 triệu đồng; căn C rộng 107 m², giá 5.150 triệu đồng. " +
      "Bên cạnh là đồ thị theo diện tích và giá, mỗi căn hộ thành một điểm.",
  );

  // Xét ở khung cuối, khi mọi ký hiệu đã hiện.
  await expect(page.getByRole("list", { name: "Chú giải" }).getByRole("listitem")).toHaveText([
    "Căn hộ",
    /Căn A, B, C trong hình$/,
  ]);
  const marks = (selector: string) =>
    page.locator(selector).evaluateAll((all) => [...new Set(all.map((e) => (e as SVGElement).dataset.mark))].sort());
  expect(await marks(".scene > svg [data-mark]")).toEqual(["named", "point"]);
  expect(await marks(".legend [data-mark]")).toEqual(["named", "point"]);
});
