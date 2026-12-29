// Kiểm thử chấp nhận trên trình duyệt, theo phần 6 của SRS. AT-11 cần người thật nên không có ở đây.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

const STEP_COUNT = 9;
const stage = (page: Page) => page.locator(".stage");
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
const next = (page: Page) => button(page, /^(Tiếp:|Bài sau:|Về danh sách bài)/);
const centroid = (page: Page, number: number) => page.locator(`.scene [data-centroid="${number}"]`);
const metric = (page: Page, id: string) => page.locator(`[data-metric="${id}"] dd`);

async function openStep(page: Page, step: number | string) {
  await page.goto(`#/k-means/${step}`);
  await expect(stage(page)).toBeVisible();
}

const expectStep = (page: Page, step: number) =>
  expect(page.locator(".step-position")).toContainText(`Bước ${step}/${STEP_COUNT}`);

const expectFrame = (page: Page, frame: number) =>
  expect(stage(page)).toHaveAttribute("data-frame", String(frame));

/** Chờ hình đứng yên ở khung cuối của lần chạy. */
async function waitForLastFrame(page: Page) {
  await expect
    .poll(() => stage(page).evaluate((e: HTMLElement) => e.dataset.frame === e.dataset.lastFrame))
    .toBe(true);
}

/** Toàn bộ hình và ô chỉ số, để so hai lần xem có giống nhau không. */
const picture = (page: Page) =>
  page.evaluate(() =>
    [".metrics", ".scene"].map((s) => document.querySelector(s)!.innerHTML).join("\n"),
  );

async function centerOf(locator: Locator) {
  const box = (await locator.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function drag(page: Page, from: Locator, to: { x: number; y: number }) {
  const start = await centerOf(from);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move((start.x + to.x) / 2, (start.y + to.y) / 2, { steps: 4 });
  await page.mouse.move(to.x, to.y, { steps: 4 });
  await page.mouse.up();
}

async function tabTo(page: Page, target: Locator) {
  for (let i = 0; i < 60; i++) {
    if (await target.evaluate((e) => e === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error("Không tới được phần tử bằng phím Tab");
}

test("AT-06: bước 4 luôn cho cùng trạng thái hình", async ({ page }) => {
  await openStep(page, 4);
  await expectFrame(page, 1);
  const first = await picture(page);
  await next(page).click();
  await next(page).click();
  await expectStep(page, 6);
  await button(page, "Lùi").click();
  await button(page, "Lùi").click();
  await expectStep(page, 4);
  await expectFrame(page, 1);
  expect(await picture(page)).toBe(first);
  await page.goto("about:blank");
  await openStep(page, 4);
  await expectFrame(page, 1);
  expect(await picture(page)).toBe(first);
});

test("AT-07: bấm Tiếp liên tục khi hình đang chạy", async ({ page }) => {
  await openStep(page, 4);
  await expectFrame(page, 1);
  const wanted = await picture(page);
  await openStep(page, 1);
  for (let i = 0; i < 3; i++) await next(page).click({ delay: 0 });
  await expectStep(page, 4);
  await expectFrame(page, 1);
  await page.waitForTimeout(800);
  expect(await picture(page)).toBe(wanted);
});

test("AT-08: thử ở bước 7 không đổi bước 6", async ({ page }) => {
  await openStep(page, 6);
  await expectFrame(page, 11);
  const before = await picture(page);
  await next(page).click();
  await button(page, "Tăng K").click();
  await drag(page, centroid(page, 1), await centerOf(centroid(page, 2)));
  await button(page, "Lùi").click();
  await expectFrame(page, 11);
  expect(await picture(page)).toBe(before);
});

test("AT-09: trình duyệt chặn lưu trữ, vẫn học hết bài", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get: () => {
        throw new DOMException("bị chặn", "SecurityError");
      },
    });
  });
  const errors: unknown[] = [];
  page.on("pageerror", (error) => errors.push(error));
  await openStep(page, 1);
  for (let step = 2; step <= STEP_COUNT; step++) {
    await next(page).click();
    await expectStep(page, step);
    await expect(stage(page)).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test("AT-10: đi hết bài chỉ bằng bàn phím", async ({ page }) => {
  await page.goto("#/");
  await tabTo(page, page.locator(".cards a"));
  await page.keyboard.press("Enter");
  await expectStep(page, 1);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expectStep(page, 3);
  await tabTo(page, button(page, "Tâm 3"));
  await page.keyboard.press("Enter");
  await expect(page.locator(".result")).toContainText("Đúng");
  await tabTo(page, next(page));
  for (let step = 4; step <= 7; step++) {
    await page.keyboard.press("Enter");
    await expectStep(page, step);
  }
  await page.reload(); // đưa tiêu điểm về đầu trang
  await tabTo(page, centroid(page, 1));
  const before = await centerOf(centroid(page, 1));
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowLeft");
  expect((await centerOf(centroid(page, 1))).x).toBeLessThan(before.x - 10);
  await expectFrame(page, 0);
  await page.keyboard.press("Enter");
  await expect(stage(page)).not.toHaveAttribute("data-frame", "0");
  await tabTo(page, button(page, "Tăng K"));
  await page.keyboard.press("Enter");
  await expect(metric(page, "k")).toHaveText("4");
  await tabTo(page, next(page));
  await page.keyboard.press("Enter");
  await expectStep(page, 8);
  await page.keyboard.press("Enter");
  await expectStep(page, 9);
  await page.keyboard.press("Enter");
  await expect(page.locator(".cards")).toContainText("Đã xong");
});

test("AT-12: trả lời đúng rồi chọn lại câu sai", async ({ page }) => {
  await openStep(page, 3);
  await button(page, "Tâm 3").click();
  await expect(page.locator(".result")).toContainText("✓ Đúng. Trong ba tâm, tâm 3 gần");
  await button(page, "Tâm 1").click();
  await expect(page.locator(".result")).toContainText("✗ Chưa đúng. Tâm 1 cũng ở gần");
  await next(page).click();
  await expectStep(page, 4);
});

test("AT-13: bỏ qua câu dự đoán vẫn xong bài, bước Tóm tắt nhắc lại", async ({ page }) => {
  await openStep(page, 1);
  for (let step = 2; step <= STEP_COUNT; step++) await next(page).click();
  await expectStep(page, STEP_COUNT);
  await expect(page.locator(".done-count")).toHaveText("Đã xong 1/1");
  await page.getByRole("link", { name: "Quay lại câu hỏi" }).click();
  await expectStep(page, 3);
  await button(page, "Tâm 2").click();
  await page.goto(`#/k-means/${STEP_COUNT}`);
  await expectStep(page, STEP_COUNT);
  await expect(page.locator(".skipped")).toHaveCount(0);
});

test("AT-14: mở thẳng bước cuối thì chưa xong bài", async ({ page }) => {
  await openStep(page, STEP_COUNT);
  await expect(page.locator(".done-count")).toHaveText("Đã xong 0/1");
});

test("AT-15: mở lại trang chủ thì được mời học tiếp đúng bước", async ({ page, context }) => {
  await openStep(page, 4);
  await next(page).click();
  await expectStep(page, 5);
  await page.close();
  const reopened = await context.newPage();
  await reopened.goto("#/");
  await reopened.getByRole("link", { name: /Học tiếp: K-means/ }).click();
  await expectStep(reopened, 5);
});

test("PROG-03: xóa tiến độ có bước xác nhận", async ({ page }) => {
  await openStep(page, 2);
  await page.goto("#/");
  await button(page, "Xóa tiến độ").click();
  await button(page, "Giữ lại").click();
  await expect(page.locator(".resume")).toBeVisible();
  await button(page, "Xóa tiến độ").click();
  await button(page, "Xóa hết").click();
  await expect(page.locator(".resume")).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".cards")).toBeVisible();
  await expect(page.locator(".resume")).toHaveCount(0);
});

test("AT-16: sai tên bài thì có thông báo và lối về", async ({ page }) => {
  await page.goto("#/bai-la/2");
  await expect(page.getByRole("heading")).toHaveText("Không tìm thấy bài “bai-la”");
  await page.getByRole("link", { name: "Về danh sách bài" }).click();
  await expect(page.locator(".cards")).toBeVisible();
});

for (const step of ["0", "99", "abc"]) {
  test(`AT-17: bước "${step}" thì vào bước 1`, async ({ page }) => {
    await openStep(page, step);
    await expectStep(page, 1);
    await expect(page).toHaveURL(/#\/k-means\/1$/);
  });
}

test("AT-19: ảnh rút màu có tối đa 4 màu, đặt cạnh ảnh gốc", async ({ page }) => {
  await openStep(page, 8);
  await waitForLastFrame(page);
  const colors = await page
    .locator('[data-image="reduced"]')
    .evaluate((canvas: HTMLCanvasElement) => {
      const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
      const seen = new Set<string>();
      for (let i = 0; i < data.length; i += 4) seen.add(data.slice(i, i + 3).join());
      return seen.size;
    });
  expect(colors).toBeGreaterThan(1);
  expect(colors).toBeLessThanOrEqual(4);
  const original = (await page.locator('[data-image="original"]').boundingBox())!;
  const reduced = (await page.locator('[data-image="reduced"]').boundingBox())!;
  expect(reduced.y).toBe(original.y);
  expect(reduced.x).toBeGreaterThanOrEqual(original.x + original.width);
  await expect(button(page, "Vòng sau")).toHaveCount(0); // UI-10
  await button(page, "Tăng K").click();
  await expect(metric(page, "k")).toHaveText("5");
});

test("AT-20: bấm Tiếp bằng chuột rồi bấm mũi tên phải", async ({ page }) => {
  await openStep(page, 1);
  await next(page).click();
  await expectStep(page, 2);
  await page.keyboard.press("ArrowRight");
  await expectStep(page, 3);
});

test("PLAY-02: nhấn mũi tên liền nhau thì không mất bước nào", async ({ page }) => {
  await openStep(page, 1);
  await page.evaluate(() => {
    for (let i = 0; i < 4; i++) {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
    }
  });
  await expectStep(page, 5);
  await expect(page.locator('[data-state="visited"]')).toHaveCount(4);
});

test("KM-12: kéo tâm bằng ngón tay", async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  await openStep(page, 7);
  await button(page, "Vòng trước").click();
  const start = await centerOf(centroid(page, 1));
  const scrolled = await page.evaluate(() => window.scrollY);
  const touch = await context.newCDPSession(page);
  const send = (type: "touchStart" | "touchMove" | "touchEnd", y?: number) =>
    touch.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: y === undefined ? [] : [{ x: start.x, y }],
    });
  await send("touchStart", start.y);
  for (let i = 1; i <= 5; i++) await send("touchMove", start.y - i * 20);
  await expectFrame(page, 0);
  // Tâm theo sát ngón tay; nếu trang bị cuộn thì vị trí trên màn hình sẽ lệch.
  await expect.poll(async () => Math.round((await centerOf(centroid(page, 1))).y - start.y)).toBe(-100);
  expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);
  await send("touchEnd");
  await expect(stage(page)).not.toHaveAttribute("data-frame", "0");
  await context.close();
});

test("AT-21: Space trên nút Tiếp chỉ sang một bước, hình không dừng", async ({ page }) => {
  await openStep(page, 3);
  await tabTo(page, next(page));
  await page.keyboard.press("Space");
  await expectStep(page, 4);
  await expectFrame(page, 1);
});

test("PLAY-06: Space dừng và chạy, R phát lại", async ({ page }) => {
  await openStep(page, 6);
  await expectFrame(page, 3);
  await page.keyboard.press("Space");
  await expect(button(page, "Chạy tiếp")).toBeVisible();
  await page.keyboard.press("Space");
  await expect(button(page, "Dừng")).toBeVisible();
  await expectFrame(page, 5);
  await page.keyboard.press("r");
  await expectFrame(page, 2);
});

test("AT-22: chỉ số, nút Tiếp và khối thay đổi đúng từng bước", async ({ page }) => {
  await openStep(page, 3);
  const steps = [
    { frame: 0, metrics: ["0", "3", "chưa có"], label: "Tiếp: Gán nhóm", change: "Có thêm ba tâm cụm" },
    { frame: 1, metrics: ["1", "3", "120,0"], label: "Tiếp: Dời tâm", change: "màu và hình của nhóm" },
    { frame: 2, metrics: ["1", "3", "53,7"], label: "Tiếp: Lặp lại", change: "xuống 53,7" },
    { frame: 11, metrics: ["6", "3", "12,5"], label: "Tiếp: Tự thử", change: "còn 12,5" },
  ];
  for (const { frame, metrics, label, change } of steps) {
    await expectFrame(page, frame);
    await expect(page.locator(".metrics dd")).toHaveText(metrics);
    await expect(next(page)).toHaveText(label);
    await expect(page.locator(".changes")).toContainText(change);
    await next(page).click();
  }
  await openStep(page, 1);
  await expect(page.locator(".changes")).toHaveCount(0);
});

for (const width of [360, 768, 1440]) {
  test(`AT-23, AT-35: bố cục và cỡ chữ ở ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (let step = 1; step <= STEP_COUNT; step++) {
      await openStep(page, step);
      await expectStep(page, step);
      const report = await page.evaluate(() => {
        const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
        const texts = [...document.querySelectorAll(".scene svg text, .scene li, .scene p")];
        const sizes = texts.map((e) => {
          const matrix = e instanceof SVGGraphicsElement ? e.getScreenCTM()! : null;
          const scale = matrix ? Math.hypot(matrix.a, matrix.b) : 1;
          return parseFloat(getComputedStyle(e).fontSize) * scale;
        });
        const ticks = (axis: string) =>
          [...document.querySelectorAll(`[data-tick="${axis}"]`)].map((e) => e.getBoundingClientRect());
        const overlap = (rects: DOMRect[]) =>
          rects.some((a, i) =>
            rects.some(
              (b, j) =>
                i < j && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom,
            ),
          );
        return {
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          smallest: Math.min(...sizes),
          tickCounts: [ticks("x").length, ticks("y").length],
          overlap: overlap([...ticks("x"), ...ticks("y")]),
          main: box(".lesson-main"),
          side: box(".lesson-side"),
          order: [".metrics", ".stage", ".step-nav", ".notes", ".objectives"].map((s) => box(s).top),
        };
      });
      expect(report.overflow).toBeLessThanOrEqual(0);
      expect(report.smallest).toBeGreaterThanOrEqual(12);
      expect(report.overlap).toBe(false);
      if (width < 640) expect(Math.max(...report.tickCounts)).toBeLessThanOrEqual(4);
      if (width >= 1024) {
        expect(report.main.left).toBe(220);
        expect(report.side.width).toBe(320);
      } else {
        expect(report.order).toEqual([...report.order].sort((a, b) => a - b));
        // Hai nút ghim ở đáy không che phần cuối trang.
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        const end = (await page.locator(".objectives").boundingBox())!;
        const pinned = (await page.locator(".step-buttons").boundingBox())!;
        expect(pinned.y + pinned.height).toBe(800);
        expect(end.y + end.height).toBeLessThanOrEqual(pinned.y);
      }
    }
  });
}

test("AT-23: dưới 1024 px danh sách bài nằm trong nút menu", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await openStep(page, 2);
  await expect(page.locator(".lesson-list")).toBeHidden();
  await button(page, "Các bài").click();
  await expect(page.locator(".lesson-list")).toBeVisible();
});

test("AT-24: nút Back đi lùi từng bước", async ({ page }) => {
  await openStep(page, 4);
  await next(page).click();
  await next(page).click();
  await expectStep(page, 6);
  await page.goBack();
  await expectStep(page, 5);
  await page.goBack();
  await expectStep(page, 4);
});

test("AT-25: Đặt lại đưa về như lúc mới mở bước", async ({ page }) => {
  await openStep(page, 7);
  await waitForLastFrame(page);
  const before = await picture(page);
  await button(page, "Tăng K").click();
  await drag(page, centroid(page, 1), await centerOf(centroid(page, 2)));
  await expect(metric(page, "k")).toHaveText("4");
  await button(page, "Đặt lại").click();
  await expectFrame(page, 0);
  await expect(metric(page, "k")).toHaveText("3");
  await waitForLastFrame(page);
  expect(await picture(page)).toBe(before);
});

test("AT-26: danh sách bài khi có bài thứ hai", async ({ page }) => {
  // Thêm một bài giả vào module danh sách, chỉ trong kiểm thử này.
  await page.route("**/src/lessons/index.ts*", async (route) => {
    const response = await route.fetch();
    const fake = `
      lessons.push({
        id: "bai-gia", title: "Bài giả", question: "?", domain: "Thử",
        steps: [{ id: "a", shortTitle: "Một" }, { id: "b", shortTitle: "Hai" }],
        load: async () => ({
          id: "bai-gia", title: "Bài giả", question: "?", domain: "Thử", notebookUrl: "#", objectives: [],
          steps: ["a", "b"].map((id) => ({
            id, role: "mo-dau", shortTitle: id, title: id, body: [id],
            scene: { type: "scatter", from: 0, to: 0,
              config: { dataset: "customers", k: 2, initialCentroids: "dataset", standardize: true } },
          })),
        }),
      });`;
    await route.fulfill({ response, body: (await response.text()) + fake });
  });
  await openStep(page, 1);
  await expect(page.locator(".done-count")).toHaveText("Đã xong 0/2");
  for (let step = 2; step <= STEP_COUNT; step++) await next(page).click();
  await expect(page.locator(".done-count")).toHaveText("Đã xong 1/2");
  await expect(next(page)).toHaveText("Bài sau: Bài giả");
  await next(page).click();
  const items = page.locator(".lesson-list li");
  await expect(items.nth(0)).toContainText("✓ Đã xong");
  await expect(items.nth(1)).not.toContainText("Đã xong");
  await expect(page.locator('.lesson-list [aria-current="page"]')).toHaveText("Bài giả");
});

test("AT-27: ba trạng thái bước khác nhau cả khi không có màu", async ({ page }) => {
  await openStep(page, 1);
  await next(page).click();
  await expectStep(page, 2);
  const look = (state: string) =>
    page.locator(`[data-state="${state}"] .step-dot`).first().evaluate((e) => {
      const { borderRadius, width } = getComputedStyle(e);
      return { borderRadius, width, tick: e.textContent === "✓" };
    });
  expect(await look("visited")).toEqual({ borderRadius: "50%", width: "28px", tick: true });
  expect(await look("current")).toEqual({ borderRadius: "8px", width: "34px", tick: false });
  expect(await look("unseen")).toEqual({ borderRadius: "50%", width: "28px", tick: false });
  await page.setViewportSize({ width: 360, height: 800 });
  const shownNames = await page
    .locator(".step-name")
    .evaluateAll((names) => names.filter((e) => e.clientWidth > 1 || e.getBoundingClientRect().width > 1).map((e) => e.textContent));
  expect(shownNames).toEqual(["Vấn đề"]);
});

test("AT-28: mọi màu và hình trên cảnh có trong chú giải", async ({ page }) => {
  for (let step = 1; step <= STEP_COUNT; step++) {
    await openStep(page, step);
    await expectStep(page, step);
    if (step === 8) {
      await expect(page.locator(".swatch")).toHaveCount(4);
      continue;
    }
    const missing = await page.evaluate(() => {
      const marks = (selector: string) =>
        new Set([...document.querySelectorAll<SVGElement>(selector)].map((e) => e.dataset.mark));
      const legend = marks(".legend [data-mark]");
      return [...marks(".scene > svg [data-mark]")].filter((mark) => !legend.has(mark));
    });
    expect(missing).toEqual([]);
  }
});

test("AT-30: dừng giữa chừng rồi chạy tiếp, không bỏ khung nào", async ({ page }) => {
  await openStep(page, 5);
  await page.evaluate(() => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    new MutationObserver(() => {
      const frame = document.querySelector<HTMLElement>(".stage")?.dataset.frame;
      if (frame && seen.at(-1) !== frame) seen.push(frame);
    }).observe(document.body, { subtree: true, childList: true, attributes: true });
  });
  await next(page).click();
  await expectFrame(page, 4);
  await button(page, "Dừng").click();
  const paused = await picture(page);
  await page.waitForTimeout(1000);
  expect(await picture(page)).toBe(paused);
  await button(page, "Chạy tiếp").click();
  await expectFrame(page, 11);
  const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen);
  expect(seen.slice(seen.lastIndexOf("2")).map(Number)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
});

test("AT-32: trang chủ chỉ có bài K-means, liên kết đúng", async ({ page }) => {
  await page.goto("#/");
  await expect(page.locator(".cards li")).toHaveCount(1);
  await expect(page.locator(".cards li")).toContainText("Khách hàng của cửa hàng chia thành những nhóm nào?");
  await expect(page.locator(".cards li")).toContainText("Bán lẻ");
  await expect(page.locator(".cards li")).toContainText("9 bước");
  await page.locator(".cards a").click();
  const repository = "https://github.com/hoangtai2003/ml-frame-by-frame";
  await expect(page.getByRole("link", { name: "Mã nguồn" })).toHaveAttribute("href", repository);
  await expect(page.getByRole("link", { name: "Notebook" })).toHaveAttribute(
    "href",
    `${repository}/blob/main/python/notebooks/kmeans.ipynb`,
  );
});

test("AT-33: lướt Tab không đổi khung, mũi tên thì về khung 0", async ({ page }) => {
  await openStep(page, 7);
  await waitForLastFrame(page);
  const start = await page.evaluate(() => document.querySelectorAll(".scene [data-centroid]").length);
  expect(start).toBe(3);
  await button(page, "Phát lại").click();
  await expectFrame(page, 4);
  await button(page, "Dừng").click();
  const paused = await picture(page);
  for (const number of [1, 2, 3]) await tabTo(page, centroid(page, number));
  expect(await picture(page)).toBe(paused);
  await page.keyboard.press("Shift+Tab");
  await centroid(page, 2).click(); // bấm mà không kéo cũng giữ nguyên
  expect(await picture(page)).toBe(paused);

  await page.keyboard.press("ArrowUp");
  await expectFrame(page, 0);
  const moved = await Promise.all([1, 2, 3].map((n) => centerOf(centroid(page, n))));
  await page.keyboard.press("ArrowUp");
  const again = await Promise.all([1, 2, 3].map((n) => centerOf(centroid(page, n))));
  expect(again[1].y).toBeLessThan(moved[1].y);
  expect([again[0], again[2]]).toEqual([moved[0], moved[2]]);
  await page.waitForTimeout(500);
  await expectFrame(page, 0); // chưa tính lại khi còn đang dời
  await page.keyboard.press("Tab"); // rời khỏi tâm đã dời thì tính lại
  await expect(stage(page)).not.toHaveAttribute("data-frame", "0");
});

test("AT-34: Vòng sau và Vòng trước tới khung cuối từng vòng, khóa ở hai đầu", async ({ page }) => {
  await openStep(page, 7);
  const [previous, following] = [button(page, "Vòng trước"), button(page, "Vòng sau")];
  while (await previous.isEnabled()) await previous.click();
  await expectFrame(page, 0);
  await expect(previous).toBeDisabled();
  for (const frame of [2, 4, 6, 8, 10, 11]) {
    await following.click();
    await expectFrame(page, frame);
  }
  await expect(following).toBeDisabled();
  for (const frame of [10, 8, 6, 4, 2, 0]) {
    await previous.click();
    await expectFrame(page, frame);
  }
  await expect(previous).toBeDisabled();
});

test("AT-36: kéo tâm ra xa thì báo nhóm trống, Đặt lại thì hết", async ({ page }) => {
  await openStep(page, 7);
  const box = (await page.locator(".scene > svg").boundingBox())!;
  await drag(page, centroid(page, 1), { x: box.x + box.width - 2, y: box.y + 2 });
  await waitForLastFrame(page);
  await expect(page.locator(".legend")).toContainText("Khách nhóm 1 (đang trống)");
  await expect(page.locator(".scene-status")).toHaveText("Nhóm 1 chưa có khách nào nên tâm đứng yên.");
  await button(page, "Đặt lại").click();
  await waitForLastFrame(page);
  await expect(page.locator(".legend")).not.toContainText("đang trống");
  await expect(page.locator(".scene-status")).toBeEmpty();
});

test("lời gợi ý ở bước 7 đúng: kéo tâm 1 và 3 lên trên thì kết quả kém hơn", async ({ page }) => {
  await openStep(page, 7);
  await button(page, "Vòng trước").click();
  const box = (await page.locator(".scene > svg").boundingBox())!;
  const at = (x: number, y: number) => ({ x: box.x + box.width * x, y: box.y + box.height * y });
  await drag(page, centroid(page, 1), at(0.2, 0.4));
  await drag(page, centroid(page, 3), at(0.27, 0.2));
  await waitForLastFrame(page);
  await expect(metric(page, "inertia")).toHaveText("23,1");
});

test("AT-37: có biểu tượng trang, không lỗi thiếu file", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (["error", "warning"].includes(message.type())) problems.push(message.text());
  });
  page.on("response", (response) => {
    if (response.status() >= 400) problems.push(`${response.status()} ${response.url()}`);
  });
  for (let step = 1; step <= STEP_COUNT; step++) await openStep(page, step);
  const icon = await page.locator('link[rel="icon"]').getAttribute("href");
  expect((await page.request.get(icon!)).headers()["content-type"]).toContain("svg");
  expect(problems).toEqual([]);
});

test("NFR-07: giảm chuyển động thì tới thẳng khung cuối", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openStep(page, 6);
  await expect(stage(page)).toHaveAttribute("data-frame", "11", { timeout: 500 });
});

test("NFR-04: đổi K có kết quả trong 100 ms", async ({ page }) => {
  await openStep(page, 7);
  const elapsed = await button(page, "Tăng K").evaluate(async (element: HTMLElement) => {
    const startedAt = performance.now();
    element.click();
    while (document.querySelector('[data-metric="k"] dd')!.textContent !== "4") {
      await new Promise((resolve) => setTimeout(resolve));
    }
    return performance.now() - startedAt;
  });
  expect(elapsed).toBeLessThan(100);
});

test("NFR-11: không gửi yêu cầu ra ngoài", async ({ page }) => {
  const outside: string[] = [];
  page.on("request", (request) => {
    const { protocol, hostname } = new URL(request.url());
    if (protocol.startsWith("http") && hostname !== "localhost") outside.push(request.url());
  });
  await page.goto("#/");
  await openStep(page, 8);
  expect(outside).toEqual([]);
});

for (const width of [360, 1440]) {
  test(`NFR-06, NFR-08: không có lỗi tiếp cận ở ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const check = async (name: string) => {
      const { violations } = await new AxeBuilder({ page }).analyze();
      const found = violations.map((v) => `${name} ${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`);
      expect.soft(found).toEqual([]);
    };
    await page.goto("#/");
    await expect(page.locator(".cards")).toBeVisible();
    await check("trang chủ");
    for (let step = 1; step <= STEP_COUNT; step++) {
      await openStep(page, step);
      await expectStep(page, step);
      if (step === 3) await button(page, "Tâm 1").click();
      await check(`bước ${step}`);
    }
  });
}
