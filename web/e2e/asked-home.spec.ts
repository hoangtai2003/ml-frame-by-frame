// Kiểm thử cảnh căn 70 m² chưa có giá ở bước 2 của linear regression: AT-52, LR-13, LR-21, LR-22, PLAY-04, PLAY-05, PLAY-08, NFR-07, UI-09.
import { expect, test, type Page } from "@playwright/test";
import apartments from "../../shared/data/apartments.json" with { type: "json" };
import {
  button, clippedTexts, expectFrame, expectStep, flightSamples, floorError, hiddenCorners,
  manualClock, measure, next, openStep, picture, ruler, stablePicture, stage, textProblems,
  waitForLastFrame,
} from "./helpers";

/** Số liệu theo hợp đồng, ghi tay để không lấy lại cấu hình trong mã nguồn. */
const ASKED = 70;
const NEIGHBORS = {
  D: { point: [71, 3550], board: ["Căn D · 71 m²", "3.550 triệu đồng"] },
  E: { point: [71, 4050], board: ["Căn E · 71 m²", "4.050 triệu đồng"] },
};
const NAMES = Object.keys(NEIGHBORS) as (keyof typeof NEIGHBORS)[];
const SIZES = { asked: ASKED, D: 71, E: 71 };
const LAST = 3;
const open = (page: Page, step = 2) => openStep(page, step, "linear-regression");

/** Vạch nét đứt, dấu "?", mốc 70, vòng và chữ cái, chân của bản sao đã đáp: đo trên màn hình. */
const readMarks = (page: Page) =>
  page.locator(".scene > svg").evaluate((svg) => {
    const box = (e: Element) => {
      const { left, right, top, bottom } = e.getBoundingClientRect();
      return { left, right, top, bottom, x: (left + right) / 2, y: (top + bottom) / 2 };
    };
    const all = (selector: string) => [...svg.querySelectorAll(selector)];
    // Góc gần mắt nhất của bản sao là đỉnh thấp nhất của đường viền ngoài.
    const feet = all("[data-landed]").map((copy) => {
      const outline = copy.querySelector("polygon")!;
      const matrix = outline.getScreenCTM()!;
      const corners = [...outline.points].map((corner) => corner.matrixTransform(matrix));
      const { x, y } = corners.reduce((low, corner) => (corner.y > low.y ? corner : low));
      return { x, y };
    });
    return {
      guides: all('[data-mark="asked"]').map(box),
      badges: all("[data-predicted]").map((e) => ({ text: e.textContent, ...box(e) })),
      ticks: all("[data-asked-tick]").map((e) => ({ text: e.textContent, ...box(e) })),
      named: all('[data-mark="named"]').map((e) => ({
        name: e.textContent!,
        ring: box(e.querySelector("circle")!),
        letter: box(e.querySelector("text")!),
      })),
      feet,
      axis: box(svg.querySelector('[data-tick="y"]')!.parentElement!.querySelector("line")!).y,
    };
  });

/** Chữ D, E chạm vạch nét đứt, chạm dấu "?" hoặc chạm một điểm bất kỳ. */
async function letterProblems(page: Page) {
  const { guides, badges, named } = await readMarks(page);
  const dots = await page
    .locator(".scene > svg [data-point] [data-mark]")
    .evaluateAll((all) => all.map((e) => (({ left, right, top, bottom }) => ({ left, right, top, bottom }))(e.getBoundingClientRect())));
  const obstacles = [
    // Hộp bao của một đường thẳng đứng rộng 0 px, nên cộng nửa nét vẽ 2 px.
    ...guides.map((b) => ({ what: "vạch", left: b.left - 1, right: b.right + 1, top: b.top, bottom: b.bottom })),
    ...badges.map((b) => ({ ...b, what: "dấu hỏi" })),
    ...dots.map((b) => ({ ...b, what: "điểm" })),
  ];
  return named.flatMap(({ name, letter }) => {
    // Khung chữ cao hơn nét chữ; chữ in hoa cỡ 14 px chỉ cao khoảng 10 px quanh tâm.
    const ink = { ...letter, top: letter.y - 5, bottom: letter.y + 5 };
    return obstacles
      .filter((b) => ink.left < b.right && b.left < ink.right && ink.top < b.bottom && b.top < ink.bottom)
      .map(({ what }) => `${name} đè ${what}`);
  });
}

/** Những gì đang hiện, gọn trong một chuỗi: bản sao, vạch, dấu hỏi, số vòng, số điểm. */
const watchStates = () => {
  const seen: string[] = [];
  Object.assign(window, { seen });
  new MutationObserver(() => {
    const count = (selector: string) => document.querySelectorAll(`.scene > svg ${selector}`).length;
    if (!count("[data-home]")) return;
    const copy = count("[data-flying]") ? "bay" : count("[data-landed]") ? "đáp" : "chưa";
    const state = `${copy}|vạch ${count('[data-mark="asked"]')}|hỏi ${count("[data-predicted]")}|vòng ${count('[data-mark="named"]')}|điểm ${count("[data-point]")}`;
    if (seen.at(-1) !== state) seen.push(state);
  }).observe(document, { subtree: true, childList: true, attributes: true });
};
const seenStates = (page: Page) => page.evaluate(() => (window as unknown as { seen: string[] }).seen);

/**
 * Bấm nút có chữ `label` ngay trong trang khi `selector` vừa hiện, để không lệ thuộc máy nhanh hay
 * chậm. Khung cuối đã có đủ mọi thứ, nên phải thấy cảnh về khung đầu rồi mới bắt đầu chờ.
 */
const clickWhenShown = (page: Page, selector: string, label: string) =>
  page.evaluate(
    ([shown, text]) => {
      const scene = document.querySelector(".scene")!;
      let rewound = !scene.querySelector("[data-landed]");
      const observer = new MutationObserver(() => {
        if (!rewound) rewound = !scene.querySelector("[data-landed]");
        if (!rewound || !scene.querySelector(shown)) return;
        observer.disconnect();
        Object.assign(window, { clicked: true });
        [...document.querySelectorAll<HTMLElement>("a, button")].find((e) => e.textContent!.startsWith(text))!.click();
      });
      observer.observe(scene, { subtree: true, childList: true, attributes: true });
    },
    [selector, label],
  );
const wasClicked = (page: Page) => page.evaluate(() => (window as unknown as { clicked?: boolean }).clicked);

for (const [width, height] of [[1024, 768], [1280, 720], [1440, 900], [1920, 1080]]) {
  test(`AT-52: căn 70 m² chưa có giá, cạnh D và E, ở ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    await page.evaluate(() => document.fonts.ready);
    await waitForLastFrame(page);
    await expectFrame(page, LAST);
    const end = await picture(page);

    // Dữ liệu thật có D, E và không có căn nào rộng 70 m².
    expect(apartments.points).toHaveLength(30);
    expect(apartments.points.filter(([area]) => area === ASKED)).toEqual([]);

    // Bảng giá.
    await expect(page.locator("[data-home]")).toHaveCount(3);
    await expect(page.locator("[data-label]")).toHaveCount(3);
    await expect(page.locator('[data-label="asked"] text')).toHaveText(["Căn 70 m²", "?"]);
    for (const name of NAMES) {
      expect(apartments.points).toContainEqual(NEIGHBORS[name].point);
      await expect(page.locator(`[data-label="${name}"] text`)).toHaveText(NEIGHBORS[name].board);
    }

    // Diện tích sàn tỉ lệ với 70, 71, 71, và sàn nhìn thấy trọn.
    expect(await floorError(page, SIZES)).toBeLessThanOrEqual(0.005);
    expect(await hiddenCorners(page)).toEqual([]);

    // Đúng 30 điểm, mỗi điểm là một căn trong dữ liệu, không có điểm nào ở 70 m².
    const { ticks, points } = await measure(page.locator(".scene"));
    const [x, y] = [ruler(ticks.x), ruler(ticks.y)];
    expect(points).toHaveLength(30);
    const left = [...points];
    for (const [area, price] of apartments.points) {
      const off = left.map((point) => Math.hypot(point.x - x.at(area), point.y - y.at(price)));
      const nearest = off.indexOf(Math.min(...off));
      expect(off[nearest], `căn ${area} m², ${price} triệu`).toBeLessThanOrEqual(1.5);
      left.splice(nearest, 1);
    }
    for (const point of points) expect(Math.abs(point.x - x.at(ASKED))).toBeGreaterThan(x.perUnit / 2);
    await expect(page.locator('.scene > svg [data-mark="point"]')).toHaveCount(30); // không có điểm ngoài [data-point]

    // Vạch nét đứt, dấu hỏi, mốc 70 và chân của bản sao cùng đứng ở 70 m².
    const { guides, badges, ticks: askedTicks, feet, axis, named } = await readMarks(page);
    for (const [what, list] of Object.entries({ guides, badges, askedTicks, feet })) {
      expect(list, what).toHaveLength(1);
      expect(Math.abs(list[0].x - x.at(ASKED)), what).toBeLessThanOrEqual(1);
    }
    expect(badges[0].text).toBe("?");
    expect(askedTicks[0].text).toBe("70");
    expect(Math.abs(axis - y.at(0))).toBeLessThanOrEqual(1);
    expect(Math.abs(feet[0].y - axis), "bản sao đứng trên trục ngang").toBeLessThanOrEqual(3);
    // Vạch đi từ bản sao lên quá căn đắt nhất, nên không gợi ý một mức giá nào.
    expect(guides[0].bottom).toBeLessThan(axis);
    expect(guides[0].top).toBeLessThan(y.at(Math.max(...apartments.points.map(([, price]) => price))));
    expect(Math.abs(badges[0].bottom - guides[0].top)).toBeLessThanOrEqual(2);

    // Vòng và chữ D, E ở đúng điểm, chữ gần điểm của mình hơn điểm của căn kia.
    expect(named.map(({ name }) => name).sort()).toEqual(NAMES);
    for (const { name, ring, letter } of named) {
      const [area, price] = NEIGHBORS[name as keyof typeof NEIGHBORS].point;
      expect(Math.hypot(ring.x - x.at(area), ring.y - y.at(price)), `vòng ${name}`).toBeLessThanOrEqual(1.5);
      const away = (other: number[]) => Math.hypot(letter.x - x.at(other[0]), letter.y - y.at(other[1]));
      const rival = NAMES.find((candidate) => candidate !== name)!;
      expect(away([area, price]), `chữ ${name}`).toBeLessThan(away(NEIGHBORS[rival].point));
      expect(points.filter((point) => point.name === name)).toHaveLength(1);
    }

    // Chữ ở khung cuối.
    expect(await clippedTexts(page)).toEqual([]);
    expect(await textProblems(page)).toEqual([]);
    expect(await letterProblems(page)).toEqual([]);

    // Thấy trọn cảnh, chú giải và nút phát mà không phải cuộn.
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    for (const part of [".scene > svg", ".legend", ".player-controls"]) {
      const box = (await page.locator(part).boundingBox())!;
      expect(box.y, part).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height, part).toBeLessThanOrEqual(height);
    }

    // Phát lại: bay, đáp, vạch lên, dấu hỏi, rồi mới tới hai vòng; lúc nào cũng đủ 30 điểm.
    await page.evaluate(watchStates);
    await button(page, "Phát lại").click();
    await waitForLastFrame(page);
    const seen = await seenStates(page);
    // Trạng thái nghỉ giữa hai khung chỉ hiện khi một nhịp rơi đúng vào khung, nên bỏ qua.
    const moving = seen.filter((state) => !/^(chưa|đáp\|vạch 0)/.test(state));
    expect(moving).toEqual([
      "bay|vạch 0|hỏi 0|vòng 0|điểm 30",
      "đáp|vạch 1|hỏi 0|vòng 0|điểm 30",
      "đáp|vạch 1|hỏi 1|vòng 0|điểm 30",
      "đáp|vạch 1|hỏi 1|vòng 1|điểm 30",
      "đáp|vạch 1|hỏi 1|vòng 2|điểm 30",
    ]);
    for (const state of seen) expect(state).toContain("điểm 30");
    expect(await picture(page)).toBe(end);
  });
}

test("AT-52: phép kiểm bắt được sàn sai tỉ lệ, vạch lệch chỗ và chữ đè vạch", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await waitForLastFrame(page);
  const shift = (selector: string, transform: string) =>
    page.locator(selector).first().evaluate((e, value) => e.setAttribute("transform", value), transform);

  const placed = (await page.locator('[data-home="E"]').getAttribute("transform"))!;
  await shift('[data-home="E"]', `${placed} scale(1.01)`);
  expect(await floorError(page, SIZES)).toBeGreaterThan(0.005);

  // Dời vạch sang đúng 71 m², chỗ của D và E.
  const { ticks } = await measure(page.locator(".scene"));
  const x = ruler(ticks.x);
  await shift('.scene > svg [data-mark="asked"]', `translate(${x.perUnit} 0)`);
  expect(Math.abs((await readMarks(page)).guides[0].x - x.at(ASKED))).toBeGreaterThan(1);

  expect(await letterProblems(page)).toEqual([]);
  const { guides, named } = await readMarks(page);
  await shift('.scene > svg [data-mark="named"] text', `translate(${guides[0].x - named[0].letter.x} 0)`);
  expect((await letterProblems(page)).join()).toContain("đè vạch");
});

for (const [width, height] of [[1280, 720], [1440, 900], [1920, 1080]]) {
  test(`LR-22, PLAY-08: căn 70 m² bay tới trục ngang, không che chữ, ở ${width}x${height}`, async ({ page }) => {
    await manualClock(page);
    await page.setViewportSize({ width, height });
    await open(page);
    await page.evaluate(() => document.fonts.ready);
    const flight = await flightSamples(page);
    await waitForLastFrame(page);
    expect(flight.length).toBeGreaterThan(25);
    expect(flight.every((sample) => sample.name === "asked" && sample.apartment)).toBe(true); // không hóa thành điểm
    expect((flight.length - 1) * 20, "thời gian bay").toBeLessThanOrEqual(700);
    expect(flight[0].atHome, "nhịp đầu ở trên căn của nó").toBe(true);
    expect(flight.filter((sample) => sample.inChart).length).toBeGreaterThanOrEqual(3);
    expect(flight.flatMap((sample) => sample.crossed), "đi qua chữ").toEqual([]);
    const landed = (await page.locator("[data-landed]").boundingBox())!;
    const last = flight[flight.length - 1];
    expect(Math.hypot(last.x - landed.x - landed.width / 2, last.y - landed.y - landed.height / 2)).toBeLessThan(5);
  });
}

test("LR-22: dừng khi đang bay, khi vạch đang lên, khi đang đánh dấu, rồi chạy tiếp", async ({ page }) => {
  await open(page);
  await waitForLastFrame(page);
  const end = await picture(page);
  const guide = '.scene > svg [data-mark="asked"]';
  for (const { shown, counts } of [
    { shown: '[data-flying="asked"]', counts: [1, 0, 0, 0, 0] },
    { shown: 'svg [data-chart-width] [data-mark="asked"]', counts: [0, 1, 1, 0, 0] },
    { shown: 'svg [data-chart-width] [data-mark="named"]', counts: [0, 1, 1, 1, 1] },
  ]) {
    await clickWhenShown(page, shown, "Dừng");
    await button(page, "Phát lại").click();
    await expect(button(page, "Chạy tiếp")).toBeVisible();
    for (const [i, selector] of ["[data-flying]", "[data-landed]", guide, "[data-predicted]", '.scene > svg [data-mark="named"]'].entries()) {
      await expect(page.locator(selector), selector).toHaveCount(counts[i]);
    }
    await expect(page.locator("[data-point]")).toHaveCount(30);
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
  await page.addInitScript(watchStates);
  await open(page);
  await expect(stage(page)).toHaveAttribute("data-frame", String(LAST), { timeout: 500 });
  // Khung cuối tự kể đủ ý: căn đã nằm ở trục, có vạch, dấu hỏi và hai vòng.
  for (const [selector, count] of [
    ["[data-landed]", 1], ["[data-asked-tick]", 1], ['.scene > svg [data-mark="asked"]', 1],
    ["[data-predicted]", 1], ['.scene > svg [data-mark="named"]', 2], ["[data-point]", 30],
  ] as const) {
    await expect(page.locator(selector), selector).toHaveCount(count);
  }
  const end = await picture(page);
  await button(page, "Phát lại").click();
  await expect(stage(page)).toHaveAttribute("data-frame", String(LAST), { timeout: 500 });
  expect(await picture(page)).toBe(end);
  // Chỉ từng thấy khung đầu hoặc khung cuối, không có hình dở dang.
  const seen = new Set(await seenStates(page));
  seen.delete("chưa|vạch 0|hỏi 0|vòng 0|điểm 30");
  expect([...seen]).toEqual(["đáp|vạch 1|hỏi 1|vòng 2|điểm 30"]);
});

for (const { to, label } of [{ to: 3, label: "Tiếp:" }, { to: 1, label: "Lùi" }]) {
  test(`PLAY-05: rời bước 2 sang bước ${to} khi căn hộ đang bay, quay lại thì phát từ đầu`, async ({ page }) => {
    const errors: unknown[] = [];
    page.on("pageerror", (error) => errors.push(error));
    // Bước 3 đứng yên ở khung 0, bước 1 chạy tới khung cuối.
    const settle = () => (to === 3 ? expectFrame(page, 0) : waitForLastFrame(page));
    await open(page, to);
    await expectStep(page, to);
    await settle();
    const wanted = await stablePicture(page);
    await open(page);
    await expect(page.locator('[data-home="asked"]')).toHaveCount(1);
    await waitForLastFrame(page);
    const end = await stablePicture(page);

    await clickWhenShown(page, '[data-flying="asked"]', label);
    await button(page, "Phát lại").click();
    await expectStep(page, to);
    expect(await wasClicked(page)).toBe(true);
    await expect(
      page.locator('[data-home="asked"], [data-flying="asked"], [data-landed], [data-asked-tick], [data-predicted]'),
    ).toHaveCount(0);
    await settle();
    await page.waitForTimeout(800); // chuyển động cũ, nếu còn sót, kịp vẽ đè lên
    expect(await stablePicture(page)).toBe(wanted);

    await (to === 3 ? button(page, "Lùi") : next(page)).click();
    await expectStep(page, 2);
    await expectFrame(page, 0);
    await expect(page.locator("[data-landed]")).toHaveCount(0);
    await waitForLastFrame(page);
    expect(await stablePicture(page)).toBe(end);
    expect(errors).toEqual([]);
  });
}

test("PLAY-04: mở lại bước 2 của linear regression bằng địa chỉ thì cho cùng hình", async ({ page }) => {
  await open(page);
  await waitForLastFrame(page);
  const first = await stablePicture(page);
  await page.goto("about:blank");
  await open(page);
  await waitForLastFrame(page);
  expect(await stablePicture(page)).toBe(first);
});

test("LR-21, LR-13, UI-09: lời mô tả đúng số liệu, ô chỉ số chưa có, chú giải đủ ký hiệu", async ({ page }) => {
  await open(page);
  const metrics = page.locator(".metrics dd");
  await expect(metrics).toHaveText(["chưa có", "chưa có", "chưa có"]); // từ khung đầu
  await waitForLastFrame(page);
  await expect(metrics).toHaveText(["chưa có", "chưa có", "chưa có"]);

  const image = page.locator(".scene").getByRole("img");
  await expect(image).toHaveCount(1);
  await expect(image).toHaveAccessibleName(
    "Căn 70 m² chưa có giá, bảng giá ghi dấu hỏi. Phía sau là hai căn đã bán, cùng rộng 71 m²: " +
      "căn D giá 3.550 triệu đồng; căn E giá 4.050 triệu đồng. Bên cạnh là đồ thị 30 căn đã bán " +
      "theo diện tích và giá; vạch nét đứt ở 70 m² có dấu hỏi vì chưa biết giá.",
  );

  // Xét ở khung cuối, khi mọi ký hiệu đã hiện. Chữ trong ký hiệu mẫu đứng trước tên của nó.
  await expect(page.getByRole("list", { name: "Chú giải" }).getByRole("listitem")).toHaveText([
    "Căn hộ", "DCăn D, E", "?Căn 70 m², giá ?",
  ]);
  const marks = (selector: string) =>
    page.locator(selector).evaluateAll((all) => [...new Set(all.map((e) => (e as SVGElement).dataset.mark))].sort());
  expect(await marks(".scene > svg [data-mark]")).toEqual(["asked", "named", "point"]);
  expect(await marks(".legend [data-mark]")).toEqual(["asked", "named", "point"]);
});
