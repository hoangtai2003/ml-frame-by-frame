// Kiểm thử chấp nhận của bài linear regression, theo phần 10 của SRS: AT-42 đến AT-46 và AT-48.
// Bố cục, chú giải, lỗi tiếp cận và biểu tượng của bài này kiểm chung trong lesson.spec.ts.
import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  button, centerOf, drag, expectFrame, expectStep, metric, next, openStep, picture, STEP_COUNT,
  tabTo, waitForLastFrame,
} from "./helpers";

const open = (page: Page, step: number) => openStep(page, step, "linear-regression");
const leftEnd = (page: Page) => page.locator('[data-handle^="Đầu trái"]');
const rightEnd = (page: Page) => page.locator('[data-handle^="Đầu phải"]');
const apartment = (page: Page) => page.locator('[data-handle^="Căn hộ"]');
const slopeOf = async (page: Page) =>
  parseFloat((await metric(page, "slope").innerText()).replace(",", "."));

/** Vị trí dọc trên màn hình của một mức giá, tính từ hai mốc số trên trục. */
async function heightOf(page: Page, price: number) {
  const tick = (text: string) =>
    page
      .locator('[data-tick="y"]', { hasText: new RegExp(`^${text}$`) })
      .evaluate((e) => e.parentElement!.querySelector("line")!.getBoundingClientRect().y);
  const [zero, top] = [await tick("0"), await tick("4.000")];
  return zero + ((top - zero) * price) / 4000;
}

async function dragTo(page: Page, handle: Locator, price: number) {
  await drag(page, handle, { x: (await centerOf(handle)).x, y: await heightOf(page, price) });
}

test("AT-42: kéo hai đầu đường, đường cuối không đổi", async ({ page }) => {
  await open(page, 7);
  await waitForLastFrame(page);
  const before = await page.locator(".metrics").innerText();

  const start = await centerOf(leftEnd(page));
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x, start.y - 60, { steps: 4 });
  await expectFrame(page, 0);
  await page.waitForTimeout(500);
  await expectFrame(page, 0); // chưa tính lại khi còn đang kéo
  expect((await centerOf(leftEnd(page))).y).toBeCloseTo(start.y - 60, 0);
  await page.mouse.up();
  await waitForLastFrame(page);
  expect(await page.locator(".metrics").innerText()).toBe(before);

  await dragTo(page, leftEnd(page), 6500);
  await waitForLastFrame(page);
  await dragTo(page, rightEnd(page), 300); // đường ban đầu dốc ngược
  await waitForLastFrame(page);
  expect(await page.locator(".metrics").innerText()).toBe(before);
  await button(page, "Phát lại").click();
  await button(page, "Dừng").click();
  expect(await slopeOf(page)).toBeLessThan(0);
});

test("AT-43: kéo căn được đánh dấu xuống 1.000 triệu rồi Đặt lại", async ({ page }) => {
  await open(page, 7);
  await waitForLastFrame(page);
  const before = await picture(page);
  const slope = await slopeOf(page);
  await dragTo(page, apartment(page), 1000);
  await waitForLastFrame(page);
  expect(await slopeOf(page)).toBeLessThanOrEqual(0.85 * slope);
  await expect(apartment(page)).toHaveAttribute("aria-label", /đang ở (9[89]\d|1\.0[01]\d) triệu đồng/);
  await button(page, "Hiện ô vuông").click();
  await button(page, "Đặt lại").click();
  await expectFrame(page, 0);
  await waitForLastFrame(page);
  expect(await picture(page)).toBe(before);
});

test("AT-44: làm lại chỉ bằng bàn phím", async ({ page }) => {
  await open(page, 7);
  await waitForLastFrame(page);
  const before = await page.locator(".metrics").innerText();
  const slope = await slopeOf(page);

  await tabTo(page, leftEnd(page));
  const still = await picture(page);
  await page.keyboard.press("ArrowRight"); // chỉ dời lên xuống, và không sang bước khác
  expect(await picture(page)).toBe(still);
  await expectStep(page, 7);
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowUp");
  await expectFrame(page, 0);
  await expect(leftEnd(page)).toHaveAttribute("aria-label", /đang ở 1\.600 triệu đồng/); // 1.100 + 5 × 100
  await page.keyboard.press("Enter");
  await waitForLastFrame(page);
  expect(await page.locator(".metrics").innerText()).toBe(before);

  await tabTo(page, apartment(page));
  for (let i = 0; i < 60; i++) await page.keyboard.press("ArrowDown");
  await expect(apartment(page)).toHaveAttribute("aria-label", /đang ở 0 triệu đồng/); // dừng ở mép
  await page.keyboard.press("Tab"); // rời đi thì tính lại
  await waitForLastFrame(page);
  expect(await slopeOf(page)).toBeLessThanOrEqual(0.85 * slope);
  await tabTo(page, button(page, "Đặt lại"));
  await page.keyboard.press("Enter");
  await waitForLastFrame(page);
  expect(await page.locator(".metrics").innerText()).toBe(before);
});

test("AT-44: kéo bằng ngón tay, trang không cuộn theo", async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  await open(page, 7);
  await waitForLastFrame(page);
  const slope = await slopeOf(page);
  const touch = await context.newCDPSession(page);
  const swipe = async (handle: Locator, distance: number) => {
    const start = await centerOf(handle);
    const send = (type: "touchStart" | "touchMove" | "touchEnd", y?: number) =>
      touch.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: y === undefined ? [] : [{ x: start.x, y }],
      });
    await send("touchStart", start.y);
    for (let i = 1; i <= 5; i++) await send("touchMove", start.y + (i * distance) / 5);
    await expectFrame(page, 0);
    await expect
      .poll(async () => Math.round((await centerOf(handle)).y - start.y))
      .toBe(distance);
    await send("touchEnd");
    await waitForLastFrame(page);
  };
  await swipe(rightEnd(page), 60);
  expect(await slopeOf(page)).toBe(slope);
  await swipe(apartment(page), 100);
  expect(await slopeOf(page)).toBeLessThan(slope);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await context.close();
});

test("LR-17: bật tắt ô vuông giữ nguyên khung đang xem", async ({ page }) => {
  await open(page, 7);
  await button(page, "Phát lại").click();
  await button(page, "Dừng").click();
  const line = () => page.locator('.scene > svg [data-mark="line"]').evaluate((e) => e.outerHTML);
  const paused = await line();
  const toggle = button(page, "Hiện ô vuông");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('.scene > svg [data-mark="square"]')).toHaveCount(30);
  await page.waitForTimeout(500);
  expect(await line()).toBe(paused);
  await toggle.click();
  await expect(page.locator('.scene > svg [data-mark="square"]')).toHaveCount(0);
  expect(await line()).toBe(paused);
});

test("AT-45: cạnh ô vuông bằng đoạn sai số trên màn hình", async ({ page }) => {
  await open(page, 3);
  const sizes = await page.evaluate(() => {
    const boxes = (name: string) =>
      [...document.querySelectorAll<SVGGraphicsElement>(`.scene > svg [data-mark="${name}"]`)].map(
        (e) => {
          const { width, height } = e.getBBox();
          const scale = e.getScreenCTM()!;
          return { width: width * scale.a, height: height * scale.d };
        },
      );
    const residuals = boxes("residual");
    return boxes("square").map((square, i) => ({ ...square, residual: residuals[i].height }));
  });
  expect(sizes).toHaveLength(30);
  for (const { width, height, residual } of sizes) {
    expect(Math.abs(width - residual)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(height - residual)).toBeLessThanOrEqual(0.5);
  }
});

test("AT-46: giá đọc ở 70 m² đúng với đường và đúng chỗ trên trục", async ({ page }) => {
  await open(page, 6);
  await waitForLastFrame(page);
  await expect(page.locator("[data-predicted]")).toHaveText("3.557 triệu đồng");
  const top = await page
    .locator('.scene > svg [data-mark="asked"]')
    .evaluate((e) => e.getBoundingClientRect().y);
  expect(Math.abs(top - (await heightOf(page, 3557)))).toBeLessThanOrEqual(1.5); // nét vẽ dày 2 px
});

test("AT-48 (AT-06): bước 5 luôn cho cùng trạng thái hình", async ({ page }) => {
  await open(page, 5);
  await expectFrame(page, 1);
  const first = await picture(page);
  await next(page).click();
  await next(page).click();
  await expectStep(page, 7);
  await dragTo(page, apartment(page), 1000);
  await button(page, "Lùi").click();
  await button(page, "Lùi").click();
  await expectStep(page, 5);
  await expectFrame(page, 1);
  expect(await picture(page)).toBe(first);
  await page.goto("about:blank");
  await open(page, 5);
  await expectFrame(page, 1);
  expect(await picture(page)).toBe(first);
});

test("AT-48 (AT-10): đi hết bài chỉ bằng bàn phím", async ({ page }) => {
  await page.goto("#/");
  await tabTo(page, page.locator(".cards a", { hasText: "Linear regression" }));
  await page.keyboard.press("Enter");
  await expectStep(page, 1);
  for (let step = 2; step <= 4; step++) {
    await page.keyboard.press("ArrowRight");
    await expectStep(page, step);
  }
  await tabTo(page, button(page, "Dịch lên"));
  await page.keyboard.press("Enter");
  await expect(page.locator(".result")).toContainText("✓ Đúng.");
  await tabTo(page, next(page));
  for (let step = 5; step <= STEP_COUNT; step++) {
    await page.keyboard.press("Enter");
    await expectStep(page, step);
  }
  await expect(next(page)).toHaveText("Bài sau: K-means");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#\/k-means\/1$/);
  await expect(page.locator(".lesson-list li").first()).toContainText("✓ Đã xong");
});

test("AT-48 (AT-12): trả lời đúng rồi chọn lại câu sai", async ({ page }) => {
  await open(page, 4);
  await button(page, "Dịch lên").click();
  await expect(page.locator(".result")).toContainText("✓ Đúng. Cả 30 căn đều nằm phía trên");
  await button(page, "Dịch xuống").click();
  await expect(page.locator(".result")).toContainText("✗ Chưa đúng.");
  await next(page).click();
  await expectStep(page, 5);
});

test("AT-48 (AT-13): bỏ qua câu dự đoán vẫn xong bài, bước Tóm tắt nhắc lại", async ({ page }) => {
  await open(page, 1);
  for (let step = 2; step <= STEP_COUNT; step++) await next(page).click();
  await expectStep(page, STEP_COUNT);
  await expect(page.locator(".done-count")).toHaveText("Đã xong 1/2");
  await page.getByRole("link", { name: "Quay lại câu hỏi" }).click();
  await expectStep(page, 4);
});
