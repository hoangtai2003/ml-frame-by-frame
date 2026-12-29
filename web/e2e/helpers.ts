// Thao tác dùng chung của các kiểm thử trên trình duyệt.
import { expect, type Locator, type Page } from "@playwright/test";

export const LESSONS = ["linear-regression", "k-means"];
export const STEP_COUNT = 9;
export const stage = (page: Page) => page.locator(".stage");
export const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
export const next = (page: Page) => button(page, /^(Tiếp:|Bài sau:|Về danh sách bài)/);
export const metric = (page: Page, id: string) => page.locator(`[data-metric="${id}"] dd`);

export async function openStep(page: Page, step: number | string, lesson = "k-means") {
  await page.goto(`#/${lesson}/${step}`);
  await expect(stage(page)).toBeVisible();
}

export const expectStep = (page: Page, step: number) =>
  expect(page.locator(".step-position")).toContainText(`Bước ${step}/${STEP_COUNT}`);

export const expectFrame = (page: Page, frame: number) =>
  expect(stage(page)).toHaveAttribute("data-frame", String(frame));

/** Chờ hình đứng yên ở khung cuối của lần chạy. */
export async function waitForLastFrame(page: Page) {
  await expect
    .poll(() => stage(page).evaluate((e: HTMLElement) => e.dataset.frame === e.dataset.lastFrame))
    .toBe(true);
}

/** Toàn bộ hình và ô chỉ số, để so hai lần xem có giống nhau không. */
export const picture = (page: Page) =>
  page.evaluate(() =>
    [".metrics", ".scene"].map((s) => document.querySelector(s)!.innerHTML).join("\n"),
  );

/** Các chữ trong SVG của cảnh, kể cả chú giải, nằm lố ra ngoài khung SVG chứa nó nên bị cắt. */
export const clippedTexts = (page: Page) =>
  page.locator(".scene").evaluate((scene) =>
    [...scene.querySelectorAll<SVGTextElement>("svg text")]
      .filter((text) => {
        const box = text.getBoundingClientRect();
        // SVG lồng nhau thì mỗi lớp đều cắt.
        for (let svg = text.ownerSVGElement; svg; svg = svg.ownerSVGElement) {
          const frame = svg.getBoundingClientRect();
          if (
            box.left < frame.left - 0.5 ||
            box.right > frame.right + 0.5 ||
            box.top < frame.top - 0.5 ||
            box.bottom > frame.bottom + 0.5
          ) {
            return true;
          }
        }
        return false;
      })
      .map((text) => text.textContent),
  );

export async function centerOf(locator: Locator) {
  const box = (await locator.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

export async function drag(page: Page, from: Locator, to: { x: number; y: number }) {
  const start = await centerOf(from);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move((start.x + to.x) / 2, (start.y + to.y) / 2, { steps: 4 });
  await page.mouse.move(to.x, to.y, { steps: 4 });
  await page.mouse.up();
}

export async function tabTo(page: Page, target: Locator) {
  for (let i = 0; i < 60; i++) {
    if (await target.evaluate((e) => e === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error("Không tới được phần tử bằng phím Tab");
}
