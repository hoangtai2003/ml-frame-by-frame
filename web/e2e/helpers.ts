// Thao tác dùng chung của các kiểm thử trên trình duyệt.
import { expect, type Locator, type Page } from "@playwright/test";
import customers from "../../shared/data/customers.json" with { type: "json" };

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

/** Như `picture`, bỏ mã hoa văn nền: mã do React tự đặt mỗi lần mở, không phải nội dung hình. */
export const stablePicture = async (page: Page) => (await picture(page)).replace(/_r_\w+_/g, "id");

/** Tâm của các điểm và mốc số trong một đồ thị, đo trên màn hình. */
export const measure = (chart: Locator) =>
  chart.evaluate((root) => {
    const center = (e: Element) => {
      const { left, right, top, bottom } = e.getBoundingClientRect();
      return { x: (left + right) / 2, y: (top + bottom) / 2 };
    };
    // Mốc viết theo kiểu Việt Nam: "2.000" là hai nghìn, "0,5" là một nửa.
    const parse = (text: string) => Number(text.replaceAll(".", "").replace(",", "."));
    const ticks = (axis: "x" | "y") =>
      [...root.querySelectorAll(`[data-tick="${axis}"]`)].map((e) => ({
        value: parse(e.textContent!),
        at: center(e)[axis],
      }));
    return {
      ticks: { x: ticks("x"), y: ticks("y") },
      points: [...root.querySelectorAll<SVGElement>("[data-point]")].map((e) => ({
        name: e.dataset.point!,
        ...center(e.querySelector("[data-mark]")!),
      })),
    };
  });

type Tick = { value: number; at: number };
/** Thước đo dựng từ mốc đầu và mốc cuối; các mốc ở giữa phải nằm đúng trên thước đó. */
export function ruler(ticks: Tick[]) {
  expect(ticks.length).toBeGreaterThanOrEqual(3);
  const [first, last] = [ticks[0], ticks[ticks.length - 1]];
  const perUnit = (last.at - first.at) / (last.value - first.value);
  const at = (value: number) => first.at + (value - first.value) * perUnit;
  for (const tick of ticks) expect(Math.abs(at(tick.value) - tick.at)).toBeLessThanOrEqual(1);
  return { at, perUnit };
}

/** Độ lệch chuẩn của một thuộc tính, tính thẳng từ dữ liệu. */
export const spread = (axis: number) => {
  const values = customers.points.map((point) => point[axis]);
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  return Math.sqrt(values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length);
};

/** Các lỗi về chữ của cảnh và chú giải: đè nhau, bị hình khác che, nhỏ hơn 12 px, tràn khỏi nhãn. */
export const textProblems = (page: Page) =>
  page.locator(".scene").evaluate((scene) => {
    const problems: string[] = [];
    const texts = [...scene.querySelectorAll<SVGTextElement>("svg text")];
    const boxes = texts.map((e) => e.getBoundingClientRect());
    texts.forEach((text, i) => {
      const [a, name] = [boxes[i], text.textContent];
      boxes.slice(i + 1).forEach((b, j) => {
        if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) {
          problems.push(`${name} đè ${texts[i + 1 + j].textContent}`);
        }
      });
      const { a: scale, b: skew } = text.getScreenCTM()!;
      const parts = [text, ...text.querySelectorAll("tspan")]; // mỗi phần có thể có cỡ chữ riêng
      const size = Math.min(...parts.map((e) => parseFloat(getComputedStyle(e).fontSize))) * Math.hypot(scale, skew);
      if (size < 12) problems.push(`${name} chỉ ${size} px`);
      for (const part of [0.1, 0.5, 0.9]) {
        const top = document.elementFromPoint(a.left + a.width * part, a.top + a.height / 2);
        // `contains`: phần <tspan> của chính dòng chữ thì không phải vật che nó.
        if (top && !text.contains(top) && text.compareDocumentPosition(top) & Node.DOCUMENT_POSITION_FOLLOWING) {
          problems.push(`${name} bị che`);
        }
      }
      // Nhãn có hai lớp: bóng ở dưới, mặt nhãn vẽ sau.
      const card = [...(text.closest("[data-label]")?.querySelectorAll("rect") ?? [])].at(-1)?.getBoundingClientRect();
      if (card && (a.left < card.left || a.right > card.right || a.top < card.top || a.bottom > card.bottom)) {
        problems.push(`${name} tràn khỏi nhãn`);
      }
    });
    return problems;
  });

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
