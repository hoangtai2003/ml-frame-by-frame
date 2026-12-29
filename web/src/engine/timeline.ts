/**
 * Phát lần lượt từng cặp khung liền nhau của một bước (PLAY-03, 05, 07, 08 và NFR-07).
 *
 * Chỉ biết số thứ tự khung, không biết khung chứa gì. Mỗi đoạn khung là một Timeline
 * riêng: chuyển bước thì bỏ cái cũ và tạo cái mới, nên không còn chuyển động cũ sót lại.
 */
import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { FrameRef } from "../types";

export const MAX_PAIR_MS = 700;
export const MAX_STEP_MS = 8000;
/**
 * Một nhịp vẽ không được tính dài hơn mức này. Nhờ vậy, khi tab bị ẩn rồi mở lại, hình
 * chạy tiếp từ chỗ cũ thay vì nhảy qua cả khoảng thời gian đã ẩn.
 */
export const MAX_TICK_MS = 100;

export interface TimelineState {
  from: number;
  to: number;
  t: number; // 0 đến 1; chỉ bằng 1 khi đã tới khung cuối của đoạn
  playing: boolean;
}

export interface Clock {
  now(): number;
  request(callback: () => void): number;
  cancel(handle: number): void;
}

const browserClock: Clock = {
  now: () => performance.now(),
  request: (callback) => requestAnimationFrame(callback),
  cancel: (handle) => cancelAnimationFrame(handle),
};

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Khung đang hiện: khung `from` khi đang chuyển, khung `to` khi đã chuyển xong. */
export function shownFrame({ from, to, t }: TimelineState): number {
  return t < 1 ? from : to;
}

export function resolveFrame(ref: FrameRef, frameCount: number): number {
  const index = ref === "last" ? frameCount - 1 : ref;
  if (!Number.isInteger(index) || index < 0 || index >= frameCount) {
    throw new RangeError(`Khung ${ref} không có trong ${frameCount} khung.`);
  }
  return index;
}

export function pairDuration(pairs: number): number {
  return pairs === 0 ? 0 : Math.min(MAX_PAIR_MS, MAX_STEP_MS / pairs);
}

/**
 * Khung cuối của vòng trước hoặc vòng sau; null khi đã ở đầu hoặc cuối (UI-10).
 * `rounds[i]` là vòng của khung i, không giảm.
 */
export function roundTarget(
  rounds: readonly number[],
  shown: number,
  direction: -1 | 1,
): number | null {
  const last = rounds.length - 1;
  if (shown === (direction === 1 ? last : 0)) return null;
  const current = rounds[shown];
  if (direction === -1) {
    for (let i = shown; i >= 0; i--) if (rounds[i] < current) return i;
    return 0;
  }
  const next = rounds.find((round) => round > current);
  return next === undefined ? last : rounds.lastIndexOf(next);
}

export class Timeline {
  private position: number; // 2.4 là đang đi 40% từ khung 2 tới khung 3
  private state: TimelineState;
  private handle: number | null = null;
  private lastTick = 0;
  private readonly pairMs: number;
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly start: number,
    private readonly end: number,
    private readonly clock: Clock = browserClock,
    private readonly reducedMotion: () => boolean = prefersReducedMotion,
  ) {
    if (start > end) throw new RangeError("Khung đầu phải đứng trước khung cuối.");
    this.pairMs = pairDuration(end - start);
    this.position = start;
    this.state = this.computeState();
  }

  getState = (): TimelineState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Chạy tiếp từ chỗ đang dừng. Đang ở cuối thì không làm gì, muốn xem lại thì replay. */
  play(): void {
    if (this.handle !== null || this.position >= this.end) return;
    if (this.reducedMotion()) {
      this.seek(this.end);
      return;
    }
    this.lastTick = this.clock.now();
    this.handle = this.clock.request(this.tick);
    this.publish();
  }

  pause(): void {
    if (this.handle === null) return;
    this.stop();
    this.publish();
  }

  replay(): void {
    this.rewind();
    this.play();
  }

  /** Dừng và về khung đầu của đoạn. */
  rewind(): void {
    this.seek(this.start);
  }

  /** Dừng và nhảy tới đúng một khung trong đoạn. */
  seek(frame: number): void {
    if (!Number.isInteger(frame) || frame < this.start || frame > this.end) {
      throw new RangeError(`Khung ${frame} nằm ngoài đoạn ${this.start} đến ${this.end}.`);
    }
    this.stop();
    this.position = frame;
    this.publish();
  }

  private tick = (): void => {
    const now = this.clock.now();
    // Mỗi nhịp đi tối đa một cặp khung, để máy chậm cũng không bỏ qua khung nào.
    const elapsed = Math.min(Math.max(0, now - this.lastTick), MAX_TICK_MS, this.pairMs);
    this.lastTick = now;
    this.position = Math.min(this.end, this.position + elapsed / this.pairMs);
    this.handle = this.position < this.end ? this.clock.request(this.tick) : null;
    this.publish();
  };

  private stop(): void {
    if (this.handle !== null) this.clock.cancel(this.handle);
    this.handle = null;
  }

  private publish(): void {
    this.state = this.computeState();
    for (const listener of this.listeners) listener();
  }

  private computeState(): TimelineState {
    const playing = this.handle !== null;
    if (this.position >= this.end) {
      return { from: Math.max(this.start, this.end - 1), to: this.end, t: 1, playing };
    }
    const from = Math.floor(this.position);
    return { from, to: from + 1, t: this.position - from, playing };
  }
}

/** Tạo Timeline cho một đoạn khung và phát ngay. Đổi `frames` hoặc đoạn thì phát lại từ đầu. */
export function useTimeline(frames: readonly unknown[], from: FrameRef, to: FrameRef) {
  const timeline = useMemo(
    () => new Timeline(resolveFrame(from, frames.length), resolveFrame(to, frames.length)),
    [frames, from, to],
  );
  const state = useSyncExternalStore(timeline.subscribe, timeline.getState);

  useEffect(() => {
    timeline.play();
    return () => timeline.pause();
  }, [timeline]);

  return { timeline, state };
}
