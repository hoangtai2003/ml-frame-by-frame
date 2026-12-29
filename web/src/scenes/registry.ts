/** Nối scene.type trong bài học với SceneModule. Mỗi loại cảnh chỉ tải khi có bài dùng tới. */
import type { Lesson, SceneModule } from "../types";

// Trình phát không biết Config và Frame của từng cảnh, chỉ chuyền chúng qua lại.
export type AnySceneModule = SceneModule<any, any>;

const loaders: Record<string, () => Promise<AnySceneModule>> = {
  scatter: () => import("./ScatterScene").then((module) => module.scatterScene),
  pixel: () => import("./PixelScene").then((module) => module.pixelScene),
  shop: () => import("./ShopScene").then((module) => module.shopScene),
  owner: () => import("./OwnerScene").then((module) => module.ownerScene),
  homes: () => import("./HomesScene").then((module) => module.homesScene),
  "asked-home": () => import("./AskedHomeScene").then((module) => module.askedHomeScene),
  line: () => import("./LineScene").then((module) => module.lineScene),
};

export async function loadScenes(lesson: Lesson): Promise<Record<string, AnySceneModule>> {
  const types = [...new Set(lesson.steps.map((step) => step.scene.type))];
  const entries = types.map(async (type) => {
    const load = loaders[type];
    if (!load) throw new Error(`Chưa có loại cảnh "${type}".`);
    return [type, await load()] as const;
  });
  return Object.fromEntries(await Promise.all(entries));
}
