// Kiểm bộ phát bằng đồng hồ giả: PLAY-03, PLAY-05, PLAY-07, PLAY-08 và NFR-07.
import { describe, expect, it } from "vitest";
import {
  MAX_PAIR_MS,
  MAX_STEP_MS,
  MAX_TICK_MS,
  pairDuration,
  resolveFrame,
  shownFrame,
  Timeline,
  type Clock,
} from "./timeline";

class FakeClock implements Clock {
  time = 0;
  private nextHandle = 1;
  private callbacks = new Map<number, () => void>();

  now = () => this.time;
  request = (callback: () => void) => {
    this.callbacks.set(this.nextHandle, callback);
    return this.nextHandle++;
  };
  cancel = (handle: number) => void this.callbacks.delete(handle);

  get pending() {
    return this.callbacks.size;
  }

  tick(ms: number) {
    this.time += ms;
    const due = [...this.callbacks.values()];
    this.callbacks.clear();
    due.forEach((callback) => callback());
  }
}

function create(start: number, end: number, reducedMotion = false) {
  const clock = new FakeClock();
  const timeline = new Timeline(start, end, clock, () => reducedMotion);
  return { clock, timeline };
}

/** Phát tới hết, trả về các khung đã hiện theo thứ tự và thời gian đã dùng. */
function runToEnd(timeline: Timeline, clock: FakeClock, tickMs: number) {
  const shown = [shownFrame(timeline.getState())];
  const startedAt = clock.time;
  while (timeline.getState().playing) {
    clock.tick(tickMs);
    const frame = shownFrame(timeline.getState());
    if (frame !== shown.at(-1)) shown.push(frame);
  }
  return { shown, elapsed: clock.time - startedAt };
}

const range = (start: number, end: number) =>
  Array.from({ length: end - start + 1 }, (_, i) => start + i);

describe("PLAY-08: thứ tự và thời lượng", () => {
  it.each([
    { start: 0, end: 11, tick: 16 },
    { start: 2, end: 5, tick: 16 },
    { start: 0, end: 100, tick: 16 }, // số khung nhiều nhất của một lần chạy K-means
    { start: 0, end: 100, tick: 500 }, // máy rất chậm
  ])("hiện đủ khung $start đến $end, mỗi nhịp $tick ms", ({ start, end, tick }) => {
    const { clock, timeline } = create(start, end);
    timeline.play();
    expect(runToEnd(timeline, clock, tick).shown).toEqual(range(start, end));
  });

  it("mỗi cặp tối đa 0,7 giây, cả bước tối đa 8 giây", () => {
    expect(pairDuration(1)).toBe(MAX_PAIR_MS);
    expect(pairDuration(100)).toBe(MAX_STEP_MS / 100);
    for (const pairs of [1, 11, 12, 100]) {
      const { clock, timeline } = create(0, pairs);
      timeline.play();
      const { elapsed } = runToEnd(timeline, clock, 10);
      const wanted = Math.min(pairs * MAX_PAIR_MS, MAX_STEP_MS);
      // Dung sai là nhịp vẽ cuối cùng, cộng một nhịp cho sai số làm tròn.
      expect(elapsed).toBeGreaterThanOrEqual(wanted);
      expect(elapsed).toBeLessThanOrEqual(wanted + 20);
    }
  });

  it("t đi từ 0 đến 1 giữa hai khung liền nhau", () => {
    const { clock, timeline } = create(3, 5);
    expect(timeline.getState()).toEqual({ from: 3, to: 4, t: 0, playing: false });
    timeline.play();
    for (let i = 0; i < 7; i++) clock.tick(50);
    const { from, to, t } = timeline.getState();
    expect([from, to]).toEqual([3, 4]);
    expect(t).toBeCloseTo(0.5);
    runToEnd(timeline, clock, 50);
    expect(timeline.getState()).toEqual({ from: 4, to: 5, t: 1, playing: false });
  });

  it("from bằng to thì hình đứng yên", () => {
    const { clock, timeline } = create(4, 4);
    timeline.play();
    expect(clock.pending).toBe(0);
    expect(timeline.getState()).toEqual({ from: 4, to: 4, t: 1, playing: false });
  });
});

describe("PLAY-03: dừng, chạy tiếp, phát lại", () => {
  it("chạy tiếp từ chỗ dừng, không tính thời gian đã dừng", () => {
    const { clock, timeline } = create(0, 11);
    timeline.play();
    for (let i = 0; i < 20; i++) clock.tick(50);
    timeline.pause();
    const paused = timeline.getState();
    expect(paused.playing).toBe(false);
    expect(clock.pending).toBe(0);

    clock.tick(60_000);
    expect(timeline.getState()).toEqual(paused);
    timeline.play();
    expect(timeline.getState()).toEqual({ ...paused, playing: true });
    expect(runToEnd(timeline, clock, 16).shown).toEqual(range(paused.from, 11));
  });

  it("phát lại từ khung đầu, cả khi đang chạy lẫn khi đã xong", () => {
    const { clock, timeline } = create(2, 4);
    timeline.play();
    clock.tick(50);
    timeline.replay();
    expect(timeline.getState()).toEqual({ from: 2, to: 3, t: 0, playing: true });
    expect(clock.pending).toBe(1);
    runToEnd(timeline, clock, 16);
    timeline.replay();
    expect(timeline.getState()).toMatchObject({ from: 2, playing: true });
  });

  it("bấm chạy hai lần chỉ có một vòng lặp", () => {
    const { clock, timeline } = create(0, 3);
    timeline.play();
    timeline.play();
    expect(clock.pending).toBe(1);
  });

  it("seek dừng hình và tới đúng khung", () => {
    const { clock, timeline } = create(0, 5);
    timeline.play();
    clock.tick(50);
    timeline.seek(3);
    expect(clock.pending).toBe(0);
    expect(shownFrame(timeline.getState())).toBe(3);
    timeline.seek(5);
    expect(shownFrame(timeline.getState())).toBe(5);
    expect(() => timeline.seek(6)).toThrow(RangeError);
  });
});

it("PLAY-05: hủy đoạn cũ thì không còn nhịp nào của nó", () => {
  const { clock, timeline: old } = create(0, 5);
  old.play();
  clock.tick(50);
  old.pause(); // useTimeline gọi khi chuyển bước
  const frozen = old.getState();
  const next = new Timeline(5, 8, clock, () => false);
  next.play();
  expect(clock.pending).toBe(1);
  expect(runToEnd(next, clock, 16).shown).toEqual([5, 6, 7, 8]);
  expect(old.getState()).toBe(frozen);
});

it("PLAY-07: ẩn tab một phút rồi quay lại thì không nhảy xa", () => {
  const { clock, timeline } = create(0, 11);
  timeline.play();
  clock.tick(50);
  const before = timeline.getState();
  clock.tick(60_000);
  const after = timeline.getState();
  expect(after.from).toBe(before.from);
  expect(after.t - before.t).toBeCloseTo(MAX_TICK_MS / MAX_PAIR_MS);
});

it("NFR-07: giảm chuyển động thì tới thẳng khung cuối", () => {
  const { clock, timeline } = create(0, 11, true);
  timeline.play();
  expect(clock.pending).toBe(0);
  expect(timeline.getState()).toMatchObject({ to: 11, t: 1, playing: false });
  timeline.replay();
  expect(shownFrame(timeline.getState())).toBe(11);
});

it("khung đang hiện là from khi đang chuyển, to khi đã xong", () => {
  expect(shownFrame({ from: 2, to: 3, t: 0.99, playing: true })).toBe(2);
  expect(shownFrame({ from: 2, to: 3, t: 1, playing: false })).toBe(3);
});

it("đổi FrameRef thành số khung và từ chối giá trị sai", () => {
  expect(resolveFrame("last", 12)).toBe(11);
  expect(resolveFrame(0, 12)).toBe(0);
  for (const bad of [-1, 12, 1.5]) expect(() => resolveFrame(bad, 12)).toThrow(RangeError);
  expect(() => create(3, 2)).toThrow(RangeError);
});
