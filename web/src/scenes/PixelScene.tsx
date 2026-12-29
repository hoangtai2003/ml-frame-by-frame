/**
 * Cảnh rút màu: K-means trên màu RGB của ảnh mẫu, ảnh gốc đặt cạnh ảnh kết quả (KM-13).
 *
 * Vẽ bằng canvas vì mỗi ảnh có 4096 điểm ảnh, quá nhiều phần tử nếu dùng SVG.
 */
import { useLayoutEffect, useRef } from "react";
import image from "../../../shared/data/sample-image.json";
import { UNASSIGNED, type KMeansConfig, type KMeansFrame } from "../algorithms/kmeans";
import type { SceneModule } from "../types";
import {
  buildKMeansFrames,
  kmeansMetrics,
  KPicker,
  parseKMeansConfig,
  SceneStatus,
  type KMeansDataset,
} from "./kmeansScene";

const DATASET: KMeansDataset = {
  id: "sample-image",
  points: image.points,
  initialCentroids: image.initialCentroids,
  minK: 2,
  maxK: 8,
};
const COLOR_COUNT = new Set(image.points.map(String)).size;

/**
 * Màu từng điểm ảnh của một khung. Chưa gán thì giữ màu gốc. Không trộn màu giữa hai
 * khung, vì khi trộn ảnh sẽ có nhiều hơn K màu.
 */
export function reducedPixels(frame: KMeansFrame): number[][] {
  return image.points.map((color, i) => {
    const label = frame.labels[i];
    return label === UNASSIGNED ? color : frame.centroids[label].map(Math.round);
  });
}

function PixelImage({ pixels, label, name }: { pixels: number[][]; label: string; name: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    const data = context.createImageData(image.width, image.height);
    pixels.forEach((color, i) => data.data.set([...color, 255], i * 4));
    context.putImageData(data, 0, 0);
  }, [pixels]);

  return (
    <canvas
      ref={canvas}
      data-image={name}
      width={image.width}
      height={image.height}
      role="img"
      aria-label={label}
    />
  );
}

const cache = new WeakMap<KMeansFrame, number[][]>();
function pixelsOf(frame: KMeansFrame): number[][] {
  let pixels = cache.get(frame);
  if (!pixels) cache.set(frame, (pixels = reducedPixels(frame)));
  return pixels;
}

const percent = new Intl.NumberFormat("vi-VN", { style: "percent", maximumFractionDigits: 0 });

const Scene: SceneModule<KMeansConfig, KMeansFrame>["Scene"] = ({ config, from, to, t }) => {
  const shown = t < 1 ? from : to;
  const assigned = shown.phase !== "start";
  const counts = new Array<number>(config.k).fill(0);
  if (assigned) for (const label of shown.labels) counts[label]++;

  return (
    <figure className="scene pixel-scene">
      <div className="pixel-pair">
        <div>
          <PixelImage pixels={image.points} name="original" label="Ảnh gốc: hoàng hôn trên biển" />
          <p>Ảnh gốc: {COLOR_COUNT} màu</p>
        </div>
        <div>
          <PixelImage
            pixels={pixelsOf(shown)}
            name="reduced"
            label={assigned ? `Ảnh chỉ còn tối đa ${config.k} màu` : "Ảnh chưa rút màu"}
          />
          <p>{assigned ? `Ảnh rút còn ${config.k} màu` : "Chưa gán màu"}</p>
        </div>
      </div>
      <figcaption>
        <ul className="legend" aria-label="Chú giải">
          {shown.centroids.map((color, index) => (
            <li key={index}>
              <span
                className="swatch"
                style={{ background: `rgb(${color.map(Math.round).join(" ")})` }}
              />
              Màu {index + 1}
              {assigned &&
                (counts[index] ? `: ${percent.format(counts[index] / image.points.length)} ảnh` : " (đang trống)")}
            </li>
          ))}
        </ul>
        <SceneStatus frame={shown} group="màu" member="điểm ảnh" />
      </figcaption>
    </figure>
  );
};

export const pixelScene: SceneModule<KMeansConfig, KMeansFrame> = {
  parseConfig: (raw) => parseKMeansConfig(raw, DATASET),
  buildFrames: (config) => buildKMeansFrames(config, DATASET),
  roundOf: (frame) => frame.iteration,
  metrics: (config, frame) => kmeansMetrics(config, frame, "Số màu K", 0),
  Scene,
  Controls: (props) => <KPicker label="Số màu K" {...props} />,
};
