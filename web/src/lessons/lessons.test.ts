// Kiểm nội dung bài: cấu hình hợp lệ, và các con số trong lời giảng đúng với thuật toán.
import { describe, expect, it } from "vitest";
import { resolveFrame } from "../engine/timeline";
import { loadScenes } from "../scenes/registry";
import { lessons } from "./index";
import { kmeansLesson } from "./kmeans";

describe.each(lessons)("bài $id", (entry) => {
  it("tóm tắt trong danh sách khớp nội dung bài", async () => {
    const lesson = await entry.load();
    const { id, title, question, domain } = lesson;
    expect({ id, title, question, domain }).toEqual({
      id: entry.id,
      title: entry.title,
      question: entry.question,
      domain: entry.domain,
    });
    expect(lesson.steps.map((s) => ({ id: s.id, shortTitle: s.shortTitle }))).toEqual(entry.steps);
    expect(new Set(entry.steps.map((s) => s.id)).size).toBe(entry.steps.length);
  });

  it("mọi bước dựng được cảnh và đoạn khung hợp lệ", async () => {
    const lesson = await entry.load();
    const scenes = await loadScenes(lesson);
    for (const { scene } of lesson.steps) {
      const module = scenes[scene.type];
      const frames = module.buildFrames(module.parseConfig(scene.config));
      const from = resolveFrame(scene.from, frames.length);
      expect(from).toBeLessThanOrEqual(resolveFrame(scene.to, frames.length));
      expect(module.metrics(module.parseConfig(scene.config), frames[from])).toHaveLength(3);
    }
  });

  it("có đủ phần bắt buộc: dự đoán, tự thử, bài toán khác, mục tiêu", async () => {
    const { steps, objectives } = await entry.load();
    expect(steps.some((s) => s.prediction)).toBe(true); // TRY-04
    expect(steps.some((s) => s.role === "tu-thu" && s.tryIt)).toBe(true); // TRY-01
    expect(steps.some((s) => s.role === "bai-toan-khac")).toBe(true); // TRY-06
    expect(objectives.length).toBeGreaterThanOrEqual(3); // UI-06
    expect(objectives.length).toBeLessThanOrEqual(5);
    for (const { stepId } of objectives) expect(steps.map((s) => s.id)).toContain(stepId);
    for (const { changes, prediction } of steps) {
      if (changes) expect([1, 2]).toContain(changes.length); // UI-07
      if (prediction) expect(prediction.options.map((o) => o.id)).toContain(prediction.correctId);
    }
  });
});

describe("số liệu trong lời giảng K-means", async () => {
  const scenes = await loadScenes(kmeansLesson);
  const step = (id: string) => kmeansLesson.steps.find((s) => s.id === id)!;
  const framesOf = (id: string) => {
    const { type, config } = step(id).scene;
    return scenes[type].buildFrames(scenes[type].parseConfig(config));
  };
  const totalOf = (id: string, index: number) => {
    const { type, config } = step(id).scene;
    return scenes[type].metrics(config, framesOf(id).at(index)!)[2].value;
  };
  const sizes = (labels: number[]) => [0, 1, 2].map((c) => labels.filter((l) => l === c).length);
  const text = (id: string) => [...step(id).body, ...(step(id).changes ?? [])].join(" ");

  it("câu dự đoán có đáp án đúng", () => {
    const { prediction, scene } = step("doan-nhom");
    const { highlight } = scene.config as { highlight: number };
    expect(String(framesOf("doan-nhom")[1].labels[highlight] + 1)).toBe(prediction!.correctId);
  });

  it("cỡ nhóm và tổng ở từng bước", () => {
    const frames = framesOf("gan-nhom");
    expect(text("gan-nhom")).toContain(`nhóm 2 có tới ${sizes(frames[1].labels)[1]} khách`);
    expect(text("gan-nhom")).toContain(totalOf("gan-nhom", 1));
    expect(text("doi-tam")).toContain(`từ ${totalOf("doi-tam", 1)} xuống ${totalOf("doi-tam", 2)}`);
    const [a, b, c] = sizes(frames.at(-1)!.labels);
    expect(text("lap-lai")).toContain(`${a}, ${b} và ${c} khách`);
    expect(text("lap-lai")).toContain(`còn ${totalOf("lap-lai", -1)}`);
    expect(text("lap-lai")).toContain(`Ở vòng ${frames.at(-1)!.iteration},`);
  });

  it("tâm đặt không khéo cho kết quả kém như bước Tóm tắt nói", () => {
    expect(framesOf("tom-tat").at(-1)!.status).toBe("converged");
    expect(text("tom-tat")).toContain(
      `tổng là ${totalOf("tom-tat", -1)} thay vì ${totalOf("lap-lai", -1)}`,
    );
  });
});
