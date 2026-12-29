/**
 * Cảnh điểm của K-means trên dữ liệu khách hàng (KM-06, KM-09 đến KM-12, UI-09, UI-13).
 * Tỉ lệ, trục và hình của điểm nằm ở customerPlot.tsx.
 */
import { useMemo } from "react";
import { UNASSIGNED, type KMeansConfig, type KMeansFrame } from "../algorithms/kmeans";
import type { SceneModule } from "../types";
import {
  createLayout,
  CustomerAxes,
  CustomerMark,
  CustomerTitle,
  DATASET,
  GROUP_STYLES,
  smooth,
  SPEND,
  VISITS,
} from "./customerPlot";
import {
  buildKMeansFrames,
  initialCentroidsOf,
  kmeansMetrics,
  KPicker,
  parseKMeansConfig,
  SceneStatus,
} from "./kmeansScene";
import { FONT_SIZE, INK, LegendItem, mix, splitWidth, SURFACE } from "./plot";
import { useSceneDrag, type Draggable } from "./useSceneDrag";
import { useSceneSize } from "./useSceneSize";

const ARROW_STEP = [1, 25]; // mỗi lần nhấn mũi tên: 1 lần mua hoặc 25 nghìn đồng

function CentroidMark({ index }: { index: number }) {
  const { color, path } = GROUP_STYLES[index];
  return (
    <>
      <path
        data-mark="centroid"
        d={path}
        transform="scale(13)"
        fill={SURFACE}
        stroke={color}
        strokeWidth={3.5}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      <text
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={FONT_SIZE}
        fontWeight={700}
        fill={INK}
      >
        {index + 1}
      </text>
    </>
  );
}

const AskedMark = () => (
  <circle data-mark="asked" r={12} fill="none" stroke={INK} strokeWidth={2} strokeDasharray="4 3" />
);

const Scene: SceneModule<KMeansConfig, KMeansFrame>["Scene"] = ({
  config,
  from,
  to,
  t,
  onEditStart,
  onConfigChange,
}) => {
  const { ref, width, narrow } = useSceneSize<HTMLElement>();
  const { beside, plotWidth } = splitWidth(width);
  const layout = useMemo(
    () => createLayout(config, plotWidth, narrow ? 4 : 6),
    [config, plotWidth, narrow],
  );
  const { points, x, y, height } = layout;

  const progress = smooth(t);
  const shown = t < 1 ? from : to;
  const { highlight, hideCentroids } = config;
  const hasUnassigned = [from, to].some((frame) => frame.labels.includes(UNASSIGNED));

  // ----- Dời tâm (KM-11, KM-12) -----
  const editable = Boolean(onConfigChange && config.controls?.dragCentroids);
  const { draft, handlersFor } = useSceneDrag(config, onEditStart, onConfigChange);

  const draggable = (index: number): Draggable<KMeansConfig> => {
    const place = (current: KMeansConfig, move: (centroid: number[]) => number[]) => ({
      ...current,
      initialCentroids: initialCentroidsOf(current, DATASET).map((c, i) =>
        i === index ? move(c) : c,
      ),
    });
    return {
      toPointer: (current, px, py) => place(current, () => layout.fromPixels(px, py)),
      byArrow: (current, ...arrow) =>
        place(current, (c) => layout.inside(c.map((v, d) => v + arrow[d] * ARROW_STEP[d]))),
    };
  };

  const centroidAt = (index: number): number[] =>
    draft
      ? layout.toScaled(initialCentroidsOf(draft, DATASET)[index])
      : from.centroids[index].map((value, d) => mix(value, to.centroids[index][d], progress));

  return (
    <figure ref={ref} className={beside ? "scene scene-beside" : "scene"}>
      <svg
        width={plotWidth}
        height={height}
        role={editable ? "group" : "img"}
        aria-label={
          `${points.length} khách theo số lần mua và số tiền trung bình mỗi lần` +
          (hideCentroids ? "" : `, cùng ${config.k} tâm cụm`)
        }
      >
        <CustomerAxes layout={layout} />

        {points.map((point, i) => {
          const before = from.labels[i];
          const after = to.labels[i];
          return (
            <g key={i} data-point="" transform={`translate(${x(point[0])} ${y(point[1])})`}>
              <CustomerTitle index={i} />
              {before === after ? (
                <CustomerMark label={after} opacity={1} />
              ) : (
                <>
                  <CustomerMark label={before} opacity={1 - progress} />
                  <CustomerMark label={after} opacity={progress} />
                </>
              )}
              {i === highlight && <AskedMark />}
            </g>
          );
        })}

        {!hideCentroids &&
          from.centroids.map((_, index) => {
            const position = centroidAt(index);
            const place = { transform: `translate(${x(position[0])} ${y(position[1])})` };
            if (!editable) {
              return (
                <g key={index} data-centroid={index + 1} {...place}>
                  <title>{`Tâm nhóm ${index + 1}`}</title>
                  <CentroidMark index={index} />
                </g>
              );
            }
            const [count, amount] = initialCentroidsOf(draft ?? config, DATASET)[index];
            return (
              <g
                key={index}
                data-centroid={index + 1}
                data-owns-keys=""
                className="drag-handle"
                tabIndex={0}
                role="button"
                aria-roledescription="tâm dời được"
                aria-label={
                  `Tâm nhóm ${index + 1}, bắt đầu ở ${Math.round(count)} ${VISITS.unit}, ` +
                  `${Math.round(amount)} ${SPEND.unit}. Dùng phím mũi tên để dời, Enter để tính lại`
                }
                {...place}
                {...handlersFor(draggable(index))}
              >
                <circle className="drag-focus" r={22} />
                <CentroidMark index={index} />
              </g>
            );
          })}
      </svg>

      <figcaption>
        <ul className="legend" aria-label="Chú giải">
          {hasUnassigned && (
            <LegendItem text={hideCentroids ? "Khách" : "Khách chưa gán nhóm"}>
              <CustomerMark label={UNASSIGNED} opacity={1} />
            </LegendItem>
          )}
          {!hideCentroids &&
            from.centroids.map((_, index) => (
              <LegendItem
                key={index}
                text={`Khách nhóm ${index + 1}${shown.emptyClusters.includes(index) ? " (đang trống)" : ""}`}
              >
                <CustomerMark label={index} opacity={1} />
              </LegendItem>
            ))}
          {!hideCentroids && (
            // Dấu cách không ngắt, để khi thiếu chỗ thì xuống dòng ngay sau dấu hai chấm.
            <LegendItem text={"Hình lớn có số: tâm\u00a0của\u00a0nhóm\u00a0đó"}>
              <CentroidMark index={0} />
            </LegendItem>
          )}
          {highlight !== undefined && (
            <LegendItem text="Khách trong câu hỏi">
              <AskedMark />
            </LegendItem>
          )}
        </ul>
        <SceneStatus frame={shown} group="nhóm" member="khách" />
      </figcaption>
    </figure>
  );
};

export const scatterScene: SceneModule<KMeansConfig, KMeansFrame> = {
  parseConfig: (raw) => parseKMeansConfig(raw, DATASET),
  buildFrames: (config) => buildKMeansFrames(config, DATASET),
  roundOf: (frame) => frame.iteration,
  metrics: (config, frame) => kmeansMetrics(config, frame, "Số nhóm K", 1),
  Scene,
  Controls: (props) => <KPicker label="Số nhóm K" {...props} />,
};
