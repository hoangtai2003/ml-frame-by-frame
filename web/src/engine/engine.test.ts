// Kiểm router, progress và phép nhảy theo vòng: NAV-03, NAV-04, PROG-01 đến 04, UI-10.
import { describe, expect, it } from "vitest";
import { createProgressStore, isComplete, parseProgress } from "./progress";
import { parseHash, parseStep, stepHref } from "./router";
import { roundTarget } from "./timeline";

describe("router", () => {
  it.each([
    ["", { page: "home" }],
    ["#/", { page: "home" }],
    ["#/k-means", { page: "lesson", lessonId: "k-means", step: undefined }],
    [stepHref("k-means", 5), { page: "lesson", lessonId: "k-means", step: "5" }],
  ])("đọc %j", (hash, route) => expect(parseHash(hash)).toEqual(route));

  it.each([
    ["1", 1], ["9", 9], ["0", 1], ["99", 1], ["abc", 1], ["-2", 1], ["2.5", 1], ["", 1], [undefined, 1],
  ])("bước %j thành %i", (step, number) => expect(parseStep(step, 9)).toBe(number));
});

describe("progress", () => {
  function memory(initial?: string) {
    const items = new Map(initial === undefined ? [] : [["ml-frame-by-frame:progress", initial]]);
    return {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    };
  }

  it("nhớ bước đang học và câu trả lời sang lần mở sau", () => {
    const storage = memory();
    const store = createProgressStore(() => storage);
    store.visit("a", "1");
    store.visit("a", "2");
    store.visit("a", "1");
    store.answer("a", "2", "x");
    expect(createProgressStore(() => storage).get()).toEqual({
      version: 1,
      last: { lessonId: "a", stepId: "1" },
      lessons: { a: { visitedStepIds: ["1", "2"], answers: { "2": "x" } } },
    });
    store.reset();
    expect(createProgressStore(() => storage).get().last).toBeNull();
  });

  it("chỉ xong khi đã mở mọi bước", () => {
    const store = createProgressStore(() => memory());
    store.visit("a", "2");
    expect(isComplete(store.get(), "a", ["1", "2"])).toBe(false);
    store.visit("a", "1");
    expect(isComplete(store.get(), "a", ["1", "2"])).toBe(true);
  });

  it("không lưu được thì vẫn chạy trong bộ nhớ", () => {
    const store = createProgressStore(() => {
      throw new Error("bị chặn");
    });
    store.visit("a", "1");
    expect(store.get().last).toEqual({ lessonId: "a", stepId: "1" });
    store.reset();
    expect(store.get().last).toBeNull();
  });

  it.each([
    "không phải json",
    "null",
    "[]",
    '{"version":2,"last":null,"lessons":{}}',
    '{"version":1,"last":{"lessonId":1},"lessons":{}}',
    '{"version":1,"last":null,"lessons":{"a":{"visitedStepIds":"1","answers":{}}}}',
    '{"version":1,"last":null,"lessons":{"a":null}}',
  ])("bỏ qua dữ liệu hỏng: %s", (text) => {
    expect(parseProgress(text)).toEqual({ version: 1, last: null, lessons: {} });
  });
});

describe("roundTarget", () => {
  const rounds = [0, 1, 1, 2, 2, 3]; // như ví dụ ở phần 3 của SRS

  function walk(from: number, direction: -1 | 1) {
    const stops = [];
    for (let at = roundTarget(rounds, from, direction); at !== null; at = roundTarget(rounds, at, direction)) {
      stops.push(at);
    }
    return stops;
  }

  it("tới khung cuối của từng vòng rồi khóa ở hai đầu", () => {
    expect(walk(0, 1)).toEqual([2, 4, 5]);
    expect(walk(5, -1)).toEqual([4, 2, 0]);
  });

  it("đang ở giữa một vòng", () => {
    expect(roundTarget(rounds, 1, -1)).toBe(0);
    expect(roundTarget(rounds, 1, 1)).toBe(4);
    expect(roundTarget([0, 1, 1], 1, 1)).toBe(2); // không còn vòng sau thì tới khung cuối
  });
});
