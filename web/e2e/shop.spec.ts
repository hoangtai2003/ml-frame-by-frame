// Kiểm thử cảnh cửa hàng ở bước 1 của K-means: AT-49, KM-09, KM-14, KM-15, PLAY-04, PLAY-05, NFR-07.
import { expect, test } from "@playwright/test";
import customers from "../../shared/data/customers.json" with { type: "json" };
import {
  button, clippedTexts, expectFrame, expectStep, measure, next, openStep, picture, ruler, spread,
  stablePicture, stage, textProblems, waitForLastFrame,
} from "./helpers";

/** Ba khách theo hợp đồng, ghi tay để không lấy lại cấu hình trong mã nguồn. */
const PEOPLE = { A: [4, 720], B: [18, 205], C: [31, 65] };
const NAMES = Object.keys(PEOPLE) as (keyof typeof PEOPLE)[];

for (const width of [360, 1440]) {
  test(`AT-49: ba khách hóa thành điểm rồi đủ 60 điểm, ở ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1600 }); // đủ cao để thấy trọn cảnh
    await openStep(page, 1);
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator("[data-shop]")).toHaveCount(1);
    await waitForLastFrame(page);
    const end = await picture(page);

    // Nhãn đúng với dữ liệu.
    for (const name of NAMES) {
      const [count, amount] = PEOPLE[name];
      expect(customers.points).toContainEqual(PEOPLE[name]);
      await expect(page.locator(`[data-person="${name}"]`)).toHaveCount(1);
      const label = (await page.locator(`[data-label="${name}"] text`).allTextContents()).join(" ");
      expect(label).toMatch(new RegExp(`^Khách ${name}\\b`));
      expect(label.match(/\d+(?= lần)/g)).toEqual([String(count)]);
      expect(label.match(/\d+(?= nghìn\/lần)/g)).toEqual([String(amount)]);
    }

    // Vị trí đúng theo mốc số trên trục, cho ba khách và cho cả 60 điểm.
    const { ticks, points } = await measure(page.locator(".scene"));
    const [x, y] = [ruler(ticks.x), ruler(ticks.y)];
    const near = (point: { x: number; y: number }, [count, amount]: number[]) =>
      Math.abs(point.x - x.at(count)) <= 1.5 && Math.abs(point.y - y.at(amount)) <= 1.5;
    for (const name of NAMES) {
      const drawn = points.filter((point) => point.name === name);
      expect(drawn).toHaveLength(1);
      expect(near(drawn[0], PEOPLE[name]), name).toBe(true);
    }
    expect(points).toHaveLength(60);
    const left = [...points];
    for (const customer of customers.points) {
      const index = left.findIndex((point) => near(point, customer));
      expect(index, `khách ${customer}`).toBeGreaterThanOrEqual(0);
      left.splice(index, 1);
    }
    // KM-09: một độ lệch chuẩn dài bằng nhau trên hai trục.
    expect((x.perUnit * spread(0)) / (-y.perUnit * spread(1))).toBeCloseTo(1, 1);

    // Chữ ở khung cuối.
    expect(await clippedTexts(page)).toEqual([]);
    expect(await textProblems(page)).toEqual([]);

    // Phát lại và ghi mọi hình đã hiện: A, B, C lần lượt, sau đó mới tới các khách khác.
    await page.evaluate(() => {
      const seen: string[] = [];
      Object.assign(window, { seen });
      new MutationObserver(() => {
        const list = (s: string, key: string) =>
          [...document.querySelectorAll<SVGElement>(`.scene ${s}`)].map((e) => e.dataset[key]).join("");
        const others = document.querySelectorAll('.scene [data-point=""]').length;
        const state = `${list("[data-point]", "point")}|${list("[data-flying]", "flying")}|${others > 0 ? "+" : ""}`;
        if (seen.at(-1) !== state) seen.push(state);
      }).observe(document.querySelector(".scene")!, { subtree: true, childList: true, attributes: true });
    });
    await button(page, "Phát lại").click();
    await waitForLastFrame(page);
    const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen);
    // Trạng thái nghỉ giữa hai người chỉ hiện khi một nhịp rơi đúng vào khung, nên bỏ qua.
    const moving = seen.filter((state) => !state.endsWith("||"));
    expect(moving).toEqual(["|A|", "A|B|", "AB|C|", "ABC||+"]);
    expect(await picture(page)).toBe(end);
  });

  test(`AT-49: dừng khi từng người đang bay rồi chạy tiếp, ở ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1600 });
    await openStep(page, 1);
    await waitForLastFrame(page);
    const end = await picture(page);
    for (const name of NAMES) {
      // Bấm Dừng ngay trong trang khi người này vừa rời chỗ, để không lệ thuộc máy nhanh hay chậm.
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
      const paused = await picture(page);
      await page.waitForTimeout(400);
      expect(await picture(page)).toBe(paused);
      await button(page, "Chạy tiếp").click();
      await waitForLastFrame(page);
      expect(await picture(page)).toBe(end);
    }
  });
}

test("AT-49: phép kiểm chữ bắt được chữ đè nhau, chữ nhỏ và chữ tràn nhãn", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 1600 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openStep(page, 1);
  await page.evaluate(() => document.fonts.ready);
  await waitForLastFrame(page);
  expect(await textProblems(page)).toEqual([]);
  const line = page.locator('[data-label="A"] text').first();
  await line.evaluate((e) => e.setAttribute("font-size", "11"));
  expect(await textProblems(page)).toEqual(["Khách A: 4 lần chỉ 11 px"]);
  await line.evaluate((e) => {
    e.setAttribute("font-size", "12");
    e.textContent = "Khách A: 4 lần trong 12 tháng";
  });
  expect((await textProblems(page)).join()).toContain("tràn khỏi nhãn");
  await line.evaluate((e) => {
    e.textContent = "Khách A";
    e.setAttribute("y", "30");
  });
  expect((await textProblems(page)).join()).toContain("Khách A đè 720 nghìn/lần");
});

for (const [width, height] of [[390, 844], [1024, 768]]) {
  test(`KM-15: xem trọn chuyển động mà không phải cuộn, ở ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openStep(page, 1);
    await page.evaluate(() => document.fonts.ready);
    await waitForLastFrame(page);
    const { scrolled, seen } = await page.evaluate(() => ({
      scrolled: window.scrollY,
      // Thấy được: nằm trọn trong cửa sổ, và phần nằm trên cùng ở mép dưới vẫn là cảnh, không phải thanh nút ghim.
      seen: ["[data-point]", "[data-person]", "[data-label]"].map(
        (selector) =>
          [...document.querySelectorAll(`.scene ${selector}`)].filter((e) => {
            const { left, right, top, bottom } = e.getBoundingClientRect();
            const inside = left >= 0 && right <= window.innerWidth && top >= 0 && bottom <= window.innerHeight;
            return inside && Boolean(document.elementFromPoint((left + right) / 2, bottom)?.closest(".scene"));
          }).length,
      ),
    }));
    expect(scrolled).toBe(0);
    expect(seen).toEqual([60, 3, 3]);
  });
}

for (const width of [360, 1440]) {
  test(`KM-15: vào đồ thị vẫn là hình người, không đi qua người khác, ở ${width} px`, async ({ page }) => {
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
    await page.setViewportSize({ width, height: 1600 });
    await openStep(page, 1);
    const samples = await page.evaluate(async () => {
      const list = [];
      const box = (e: Element) => e.getBoundingClientRect();
      for (let i = 0; i < 150; i++) {
        (window as unknown as { tick(): void }).tick();
        await new Promise((resolve) => setTimeout(resolve, 5)); // chờ React vẽ
        const copy = document.querySelector<SVGElement>("[data-flying]");
        if (!copy) continue;
        const at = box(copy);
        const lines = [...document.querySelectorAll("[data-chart-width] line")].map(box);
        list.push({
          name: copy.dataset.flying!,
          x: (at.left + at.right) / 2,
          y: (at.top + at.bottom) / 2,
          // Có mặt mũi, chưa có chấm nào, đủ lớn để nhận ra.
          human: copy.querySelector("circle") !== null && !copy.querySelector("[data-mark]") && at.height >= 25,
          inPlot:
            at.left >= Math.min(...lines.map((l) => l.left)) - 5 &&
            at.right <= Math.max(...lines.map((l) => l.right)) &&
            at.top >= Math.min(...lines.map((l) => l.top)) - 20 &&
            at.bottom <= Math.max(...lines.map((l) => l.bottom)),
          crossed: [...document.querySelectorAll<SVGElement>("[data-person]")]
            .filter((person) => person.dataset.person !== copy.dataset.flying)
            .filter((person) => {
              const b = box(person);
              return at.left < b.right && b.left < at.right && at.top < b.bottom && b.top < at.bottom;
            })
            .map((person) => person.dataset.person),
        });
      }
      return list;
    });
    await waitForLastFrame(page);
    const { points } = await measure(page.locator(".scene"));
    for (const name of NAMES) {
      const flight = samples.filter((sample) => sample.name === name);
      expect(flight.length, name).toBeGreaterThan(25);
      const human = flight.filter((sample) => sample.human && sample.inPlot);
      expect(human.length, `${name}: số nhịp là hình người trong đồ thị`).toBeGreaterThanOrEqual(3);
      const [last, dot] = [human[human.length - 1], points.find((point) => point.name === name)!];
      expect(Math.hypot(last.x - dot.x, last.y - dot.y), `${name}: cách chỗ đáp`).toBeLessThan(45);
      expect(flight.flatMap((sample) => sample.crossed), `${name}: đi qua người khác`).toEqual([]);
    }
  });
}

test("NFR-07: cảnh cửa hàng tới thẳng khung cuối khi giảm chuyển động, cả khi phát lại", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  // Ghi lại nếu có lúc nào bản sao của người hiện ra.
  await page.addInitScript(() => {
    Object.assign(window, { flew: false });
    new MutationObserver(() => {
      if (document.querySelector("[data-flying]")) Object.assign(window, { flew: true });
    }).observe(document, { subtree: true, childList: true });
  });
  const flew = () => page.evaluate(() => (window as unknown as { flew: boolean }).flew);
  await openStep(page, 1);
  await expect(stage(page)).toHaveAttribute("data-frame", "4", { timeout: 500 });
  await expect(page.locator("[data-point]")).toHaveCount(60);
  const end = await picture(page);
  await button(page, "Phát lại").click();
  await expect(stage(page)).toHaveAttribute("data-frame", "4", { timeout: 500 });
  expect(await picture(page)).toBe(end);
  expect(await flew()).toBe(false);
});

test("PLAY-05: sang bước 2 khi đang bay thì không sót chuyển động, quay lại thì phát từ đầu", async ({ page }) => {
  const errors: unknown[] = [];
  page.on("pageerror", (error) => errors.push(error));
  await openStep(page, 2);
  await expect(page.locator("[data-owner]")).toHaveCount(1);
  await waitForLastFrame(page);
  const wanted = await stablePicture(page);
  await openStep(page, 1);
  await expect(page.locator("[data-person]")).toHaveCount(3);
  await waitForLastFrame(page);
  const end = await stablePicture(page);
  await button(page, "Phát lại").click();
  await expect(page.locator('[data-flying="B"]')).toHaveCount(1);
  await next(page).click();
  await expectStep(page, 2);
  await expect(page.locator("[data-owner]")).toHaveCount(1);
  await expect(page.locator("[data-flying], [data-person], [data-label]")).toHaveCount(0);
  await waitForLastFrame(page);
  await page.waitForTimeout(800);
  expect(await stablePicture(page)).toBe(wanted);
  await button(page, "Lùi").click();
  await expectStep(page, 1);
  await expectFrame(page, 0);
  await expect(page.locator("[data-point]")).toHaveCount(0);
  await waitForLastFrame(page);
  expect(await stablePicture(page)).toBe(end);
  expect(errors).toEqual([]);
});

test("PLAY-04: mở lại bước 1 bằng địa chỉ thì cho cùng hình", async ({ page }) => {
  await openStep(page, 1);
  await waitForLastFrame(page);
  const first = await stablePicture(page);
  await page.goto("about:blank");
  await openStep(page, 1);
  await waitForLastFrame(page);
  expect(await stablePicture(page)).toBe(first);
});

test("KM-14: trình đọc màn hình nghe được số liệu ba khách, vị trí đồ thị và chú giải", async ({ page }) => {
  for (const [width, place] of [[360, "dưới"], [1440, "cạnh"]] as const) {
    await page.setViewportSize({ width, height: 900 });
    await openStep(page, 1);
    const image = page.locator(".scene").getByRole("img");
    await expect(image).toHaveCount(1);
    await expect(image).toHaveAccessibleName(new RegExp(`Bên ${place} là đồ thị`));
    for (const name of NAMES) {
      const [count, amount] = PEOPLE[name];
      await expect(image).toHaveAccessibleName(
        new RegExp(`khách ${name} mua ${count} lần, trung bình ${amount} nghìn đồng mỗi lần`),
      );
    }
    await expect(page.getByRole("list", { name: "Chú giải" }).getByRole("listitem")).toHaveText([
      "Khách",
      /Khách A, B, C trong hình$/,
    ]);
  }
});
