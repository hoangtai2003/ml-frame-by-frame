// Kiểm thử phong cách trang và nút phát: PLAY-03, UI-08, UI-13, NFR-08, NFR-09, NFR-11.
import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  button, clippedTexts, expectFrame, expectStep, LESSONS, metric, openStep, picture, stage,
  STEP_COUNT, tabTo, waitForLastFrame,
} from "./helpers";

/** Các bước có hình đứng yên (PLAY-03). Ghi tay theo SRS, không suy ra từ mã nguồn. */
const STILL: Record<string, number[]> = {
  "linear-regression": [3, 4, 9], // bước 1 và 2 có chuyển động theo LR-20, LR-22
  "k-means": [3, 9], // bước 1 và 2 có chuyển động theo KM-15, KM-16
};
const steps = LESSONS.flatMap((lesson) =>
  Array.from({ length: STEP_COUNT }, (_, i) => ({
    lesson,
    step: i + 1,
    still: STILL[lesson].includes(i + 1),
  })),
);
const playerButtons = (page: Page) => button(page, /^(Phát lại|Dừng|Chạy tiếp)$/);

for (const { lesson, step } of steps.filter(({ still }) => still)) {
  test(`PLAY-03: ${lesson} bước ${step} đứng yên thì ẩn nút phát, Space và R không đổi gì`, async ({ page }) => {
    const errors: unknown[] = [];
    page.on("pageerror", (error) => errors.push(error));
    await openStep(page, step, lesson);
    await expectStep(page, step);
    await expect(playerButtons(page)).toHaveCount(0);
    const frame = (await stage(page).getAttribute("data-frame"))!;
    const before = await picture(page);
    for (const key of ["Space", "r", "R", "Space"]) {
      await page.keyboard.press(key);
      await expectFrame(page, Number(frame));
    }
    await page.waitForTimeout(300);
    await expectFrame(page, Number(frame));
    expect(await picture(page)).toBe(before);
    await expect(playerButtons(page)).toHaveCount(0);
    await expectStep(page, step);
    expect(errors).toEqual([]);
  });
}

for (const { lesson, step } of steps.filter(({ still }) => !still)) {
  test(`PLAY-03: ${lesson} bước ${step} phát lại, dừng và chạy tiếp được`, async ({ page }) => {
    await openStep(page, step, lesson);
    await expectStep(page, step);
    await expect(playerButtons(page)).toHaveCount(2);
    const lock = button(page, "Dừng");
    // Chạy xong thì nút Dừng khóa lại.
    await expect(lock).toHaveAttribute("aria-disabled", "true");
    const end = await picture(page);

    await button(page, "Phát lại").click();
    await lock.click();
    await expect(button(page, "Chạy tiếp")).toBeVisible();
    const paused = await picture(page);
    expect(paused).not.toBe(end);
    await page.waitForTimeout(400);
    expect(await picture(page)).toBe(paused);

    await button(page, "Chạy tiếp").click();
    await expect(lock).toHaveAttribute("aria-disabled", "true");
    expect(await picture(page)).toBe(end);
  });
}

const look = (locator: Locator) =>
  locator.evaluate((element) => {
    const { backgroundColor, borderStyle, color, cursor, fontWeight } = getComputedStyle(element);
    const luminance = (css: string) => {
      const [r, g, b] = css.match(/[\d.]+/g)!.slice(0, 3).map((part) => {
        const value = Number(part) / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const [low, high] = [luminance(color), luminance(backgroundColor)].sort((a, b) => a - b);
    return {
      style: { backgroundColor, borderStyle, color, cursor, fontWeight },
      contrast: (high + 0.05) / (low + 0.05),
    };
  });

/** Nút khóa phải khác nút thường, đọc được, tới được bằng Tab, và bấm kiểu nào cũng không có tác dụng. */
async function checkLocked(page: Page, name: string, normal: Locator) {
  const locked = button(page, name);
  await expect(locked).toHaveAttribute("aria-disabled", "true");
  await page.mouse.move(0, 0);
  const [a, b] = [await look(locked), await look(normal)];
  for (const key of ["backgroundColor", "borderStyle", "color", "cursor", "fontWeight"] as const) {
    expect(a.style[key], `${name}: ${key}`).not.toBe(b.style[key]);
  }
  expect(a.contrast, name).toBeGreaterThanOrEqual(4.5);

  const [before, address] = [await picture(page), page.url()];
  await locked.click({ force: true }); // Playwright coi aria-disabled là không bấm được
  await page.locator("body").evaluate(() => (document.activeElement as HTMLElement).blur());
  await tabTo(page, locked);
  await expect(locked).toBeFocused();
  expect(await locked.evaluate((e) => getComputedStyle(e).outlineStyle)).toBe("solid");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  await page.waitForTimeout(200);
  expect(await picture(page)).toBe(before);
  expect(page.url()).toBe(address);
}

test("nút khóa nhìn khác nút thường, vẫn nhận tiêu điểm, bấm không có tác dụng", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 }); // để có nút Các bài mà so
  await openStep(page, 1);
  await waitForLastFrame(page); // hình phải đứng yên thì mới so được trước và sau khi bấm
  await checkLocked(page, "Lùi", button(page, "Các bài"));
});

test("nút khóa ở bước Tự thử: Dừng, Vòng trước, Vòng sau, Tăng K, Giảm K", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openStep(page, 7);
  const normal = button(page, "Đặt lại");
  await waitForLastFrame(page);
  await checkLocked(page, "Dừng", normal);
  await checkLocked(page, "Vòng sau", normal);
  while (await button(page, "Vòng trước").isEnabled()) await button(page, "Vòng trước").click();
  await checkLocked(page, "Vòng trước", normal);
  while (await button(page, "Tăng K").isEnabled()) await button(page, "Tăng K").click();
  await expect(metric(page, "k")).toHaveText("6");
  await checkLocked(page, "Tăng K", normal);
  while (await button(page, "Giảm K").isEnabled()) await button(page, "Giảm K").click();
  await expect(metric(page, "k")).toHaveText("2");
  await checkLocked(page, "Giảm K", normal);
});

test("NFR-11: chữ có dấu vẽ bằng font đóng gói cùng trang", async ({ page }) => {
  const fonts: { url: string; status: number }[] = [];
  page.on("response", (response) => {
    if (response.url().includes(".woff2")) fonts.push({ url: response.url(), status: response.status() });
  });
  await openStep(page, 4);
  await page.evaluate(() => document.fonts.ready);
  expect(fonts.length).toBeGreaterThan(0);
  for (const { url, status } of fonts) {
    expect(new URL(url).hostname).toBe("localhost");
    expect(status).toBeLessThan(400);
  }

  // Hỏi trình duyệt font đã thật sự dùng để vẽ, vì font-family chỉ cho biết font được yêu cầu.
  const devtools = await page.context().newCDPSession(page);
  await devtools.send("DOM.enable");
  await devtools.send("CSS.enable");
  const { root } = await devtools.send("DOM.getDocument");
  const usedFor = async (selector: string) => {
    const { nodeId } = await devtools.send("DOM.querySelector", { nodeId: root.nodeId, selector });
    expect(nodeId, selector).toBeGreaterThan(0);
    return (await devtools.send("CSS.getPlatformFontsForNode", { nodeId })).fonts;
  };
  // Tiêu đề, lời giảng, tên trục trong cảnh, chú giải và nút, chỗ nào cũng có chữ có dấu.
  for (const selector of [
    "#step-title", ".notes > p:nth-of-type(2)", '[data-axis-title="y"]', ".legend li",
    ".step-buttons .button-primary",
  ]) {
    await expect(page.locator(selector).first()).toHaveText(/[ạảấầậắặẹếềệịọốồộớờợụứừựđơưáàóíý]/i);
    const used = await usedFor(selector);
    expect(used.length, selector).toBeGreaterThan(0);
    for (const font of used) {
      expect(font.familyName, selector).toContain("JetBrains Mono");
      expect(font.isCustomFont, selector).toBe(true);
    }
  }
});

for (const lesson of LESSONS) {
  for (const width of [360, 1440]) {
    test(`NFR-09: chữ trong cảnh không bị cắt, ${lesson} ở ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      for (let step = 1; step <= STEP_COUNT; step++) {
        await openStep(page, step, lesson);
        await expectStep(page, step);
        await page.evaluate(() => document.fonts.ready);
        expect(await clippedTexts(page), `bước ${step}`).toEqual([]);
        // Bước 8 của K-means là ảnh trên canvas nên không có chữ trong SVG.
        if (lesson === "k-means" && step === 8) continue;
        expect(await page.locator(".scene svg text").count()).toBeGreaterThan(5);
      }
    });
  }
}

test("NFR-09: phép kiểm chữ bị cắt bắt được lỗi ở cả bốn phía", async ({ page }) => {
  const long = "một nhãn dài hơn hẳn chỗ dành cho nó ".repeat(4).trim();
  for (const width of [360, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const selector of [
      '[data-axis-title="y"]', // chữ xoay dọc, tràn ở trên và dưới
      '[data-tick="y"]', // canh phải, tràn ở bên trái
      "[data-predicted]", // canh trái, tràn ở bên phải
    ]) {
      await page.goto("about:blank");
      await openStep(page, 6, "linear-regression");
      await waitForLastFrame(page);
      expect(await clippedTexts(page)).toEqual([]);
      await page.locator(selector).first().evaluate((e, text) => (e.textContent = text), long);
      expect(await clippedTexts(page), selector).toEqual([long]);
    }
  }
});

test("UI-08: thanh bước ở 360 px, các ô không đè nhau", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const { lesson, step } of steps) {
    await openStep(page, step, lesson);
    await expectStep(page, step);
    const { dots, name } = await page.evaluate(() => ({
      dots: [...document.querySelectorAll(".step-dot")].map((e) => {
        const { left, right } = e.getBoundingClientRect();
        return { left, right };
      }),
      name: (() => {
        const { left, right } = document
          .querySelector('[data-state="current"] .step-name')!
          .getBoundingClientRect();
        return { left, right };
      })(),
    }));
    expect(dots).toHaveLength(STEP_COUNT);
    const where = `${lesson} bước ${step}`;
    for (let i = 1; i < dots.length; i++) {
      expect(dots[i].left, where).toBeGreaterThanOrEqual(dots[i - 1].right);
    }
    for (const { left, right } of [...dots, name]) {
      expect(left, where).toBeGreaterThanOrEqual(0);
      expect(right, where).toBeLessThanOrEqual(360);
    }
  }
});
