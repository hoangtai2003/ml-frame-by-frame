/**
 * Cảnh đường thẳng của linear regression (LR-09 đến LR-18, UI-09, UI-13). Mọi số trên hình
 * dùng đơn vị gốc.
 */
import { useMemo } from "react";
import apartments from "../../../shared/data/apartments.json";
import hotTea from "../../../shared/data/hot-tea.json";
import {
  meanPoint,
  runLinearRegression,
  valueAt,
  type Line,
  type LineConfig,
  type LineFrame,
  type XY,
} from "../algorithms/linearRegression";
import { Button } from "../components/Button";
import type { SceneModule } from "../types";
import {
  Axes,
  axisTitle,
  CHAR_WIDTH,
  FONT_SIZE,
  INK,
  LegendItem,
  LINE_HEIGHT,
  mix,
  splitWidth,
  SURFACE,
  ticks,
} from "./plot";
import { useSceneDrag, type Draggable } from "./useSceneDrag";
import { useSceneSize } from "./useSceneSize";

// Phạm vi trục cố định, rộng hơn dữ liệu một chút, để trục không đổi khi kéo (LR-12).
const DATASETS = {
  apartments: {
    ...apartments,
    xRange: [30, 115],
    yRange: [0, 7000],
    arrowStep: 100, // mỗi lần nhấn mũi tên: 100 triệu đồng
    member: "Căn hộ",
    asked: (x: string) => `Căn ${x} cần đoán giá`,
    summary: "căn hộ theo diện tích và giá",
  },
  "hot-tea": {
    ...hotTea,
    xRange: [10, 36],
    yRange: [0, 130],
    arrowStep: 5,
    member: "Một ngày",
    asked: (x: string) => `Ngày ${x} cần đoán số cốc`,
    summary: "ngày theo nhiệt độ và số cốc trà nóng bán được",
  },
};
const datasetOf = (config: LineConfig) => DATASETS[config.dataset as keyof typeof DATASETS];

const MARGIN = { top: 10, right: 16, bottom: 48, left: 82 };
const MIN_PLOT_HEIGHT = 230;

const COLORS = {
  point: "#257de0",
  residual: "#f47230",
  marked: "#a8327e",
  asked: "#006b3c",
  line: "#1d2b4f",
};

const whole = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 });
const oneDigit = new Intl.NumberFormat("vi-VN", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

// ----- Cấu hình và khung -----

function fail(message: string): never {
  throw new Error(`Cấu hình cảnh đường thẳng sai: ${message}`);
}

function parseConfig(raw: unknown): LineConfig {
  if (typeof raw !== "object" || raw === null) fail("phải là một đối tượng.");
  const config = raw as LineConfig;
  const { initialLine, movedPoint, predictAt, xMax, controls } = config;
  if (!Object.hasOwn(DATASETS, config.dataset)) fail(`không có dữ liệu "${config.dataset}".`);
  const { points, xRange } = datasetOf(config);

  if (
    initialLine !== "dataset" &&
    !(Number.isFinite(initialLine?.slope) && Number.isFinite(initialLine?.intercept))
  ) {
    fail('initialLine phải là "dataset" hoặc một đường có slope và intercept.');
  }
  if (movedPoint && !(movedPoint.index in points && Number.isFinite(movedPoint.y))) {
    fail("movedPoint phải có số thứ tự của một điểm và y hữu hạn.");
  }
  if (xMax !== undefined && !(xMax >= xRange[1])) {
    fail(`xMax phải từ ${xRange[1]} trở lên.`);
  }
  if (predictAt !== undefined && !(predictAt >= xRange[0] && predictAt <= (xMax ?? xRange[1]))) {
    fail("predictAt phải nằm trong trục ngang.");
  }
  if (controls?.dragPoint !== undefined && !(controls.dragPoint in points)) {
    fail("controls.dragPoint phải là số thứ tự của một điểm.");
  }
  return config;
}

const initialLineOf = (config: LineConfig): Line =>
  config.initialLine === "dataset" ? datasetOf(config).initialLine : config.initialLine;

function pointsOf(config: LineConfig): XY[] {
  const { points } = datasetOf(config);
  const { movedPoint } = config;
  return movedPoint
    ? points.map((p, i) => (i === movedPoint.index ? [p[0], movedPoint.y] : p))
    : points;
}

/**
 * Khung của từng cấu hình. Bật tắt ô vuông tạo ra cấu hình mới nhưng dùng lại đúng mảng khung
 * cũ, nên trình phát giữ nguyên khung đang xem (LR-17).
 */
const framesOf = new WeakMap<LineConfig, LineFrame[]>();

function buildFrames(config: LineConfig): LineFrame[] {
  let frames = framesOf.get(config);
  if (!frames) {
    frames = runLinearRegression(pointsOf(config), initialLineOf(config));
    framesOf.set(config, frames);
  }
  return frames;
}

function toggleSquares(config: LineConfig): LineConfig {
  const next = { ...config, showSquares: !config.showSquares };
  framesOf.set(next, buildFrames(config));
  return next;
}

// ----- Đổi tọa độ -----

const clamp = (value: number, [low, high]: number[]) => Math.min(high, Math.max(low, value));

function createLayout(config: LineConfig, width: number, maxTicks: number) {
  const { points, xRange, yRange } = datasetOf(config);
  const xs = points.map(([x]) => x);
  const xBounds = [xRange[0], config.xMax ?? xRange[1]];
  // Khi kéo dài trục ngang, chừa chỗ để thấy trọn đường ở đầu xa.
  const far = config.xMax ? 1.5 * valueAt(buildFrames(config)[2].line, xBounds[1]) : 0;
  const yBounds = [Math.min(yRange[0], far), yRange[1]];

  const heightFrom = (left: number) =>
    Math.max(MIN_PLOT_HEIGHT, Math.round((width - left - MARGIN.right) * 0.72));
  const yAttribute = datasetOf(config).attributes[1];
  const yTitle = axisTitle(yAttribute.label, yAttribute.unit, heightFrom(MARGIN.left));
  const left = MARGIN.left + (yTitle.length - 1) * LINE_HEIGHT;
  const plotWidth = width - left - MARGIN.right;
  const bottom = MARGIN.top + heightFrom(left);
  const xUnit = plotWidth / (xBounds[1] - xBounds[0]); // px mỗi đơn vị
  const yUnit = (bottom - MARGIN.top) / (yBounds[1] - yBounds[0]);
  const x = (value: number) => left + (value - xBounds[0]) * xUnit;
  const y = (value: number) => bottom - (value - yBounds[0]) * yUnit;
  const axis = (bounds: number[], position: (value: number) => number) =>
    ticks(bounds[0], bounds[1], maxTicks).map((value) => ({ value, position: position(value) }));

  return {
    x,
    y,
    yUnit,
    xBounds,
    yBounds,
    dataRange: [Math.min(...xs), Math.max(...xs)],
    yTitle,
    left,
    bottom,
    right: width - MARGIN.right,
    height: bottom + MARGIN.bottom,
    xTicks: axis(xBounds, x),
    yTicks: axis(yBounds, y),
    yFromPixels: (py: number) => clamp((bottom - py) / yUnit + yBounds[0], yBounds),
  };
}

// ----- Hình của từng loại vật, dùng cho cả cảnh lẫn chú giải -----

const PointMark = () => (
  <circle data-mark="point" r={5} fill={COLORS.point} stroke={SURFACE} strokeWidth={1} />
);
const MarkedPointMark = () => (
  <path
    data-mark="marked"
    d="M0 -10L10 0L0 10L-10 0Z"
    fill={COLORS.marked}
    stroke={SURFACE}
    strokeWidth={1.5}
  />
);
const LineEndMark = () => (
  <circle data-mark="line-end" r={8} fill={SURFACE} stroke={COLORS.line} strokeWidth={3.5} />
);
const MeanMark = () => (
  <g data-mark="mean" strokeLinecap="round">
    <path d="M-8 0H8M0 -8V8" stroke={SURFACE} strokeWidth={7} />
    <path d="M-8 0H8M0 -8V8" stroke={INK} strokeWidth={3} />
  </g>
);

type Segment = { x1: number; x2: number; y1: number; y2: number };
const LinePart = ({ outside, ...segment }: Segment & { outside?: boolean }) => (
  <line
    data-mark={outside ? "line-outside" : "line"}
    {...segment}
    stroke={COLORS.line}
    strokeWidth={3}
    strokeDasharray={outside ? "6 5" : undefined}
  />
);
const Residual = (segment: Segment) => (
  <line data-mark="residual" {...segment} stroke={COLORS.residual} strokeWidth={2} />
);
const Square = (box: { x: number; y: number; width: number; height: number }) => (
  <rect
    data-mark="square"
    {...box}
    fill={COLORS.residual}
    fillOpacity={0.14}
    stroke={COLORS.residual}
    strokeOpacity={0.6}
  />
);
const Guide = ({ d }: { d: string }) => (
  <path data-mark="asked" d={d} fill="none" stroke={COLORS.asked} strokeWidth={2} strokeDasharray="3 4" />
);

// ----- Cảnh -----

const Scene: SceneModule<LineConfig, LineFrame>["Scene"] = ({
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
  const { x, y, xBounds, dataRange, left, bottom, right, height } = layout;
  const dataset = datasetOf(config);
  const [xAttribute, yAttribute] = dataset.attributes;
  const { hideLine, showSquares, predictAt, controls } = config;

  // ----- Kéo hai đầu đường và điểm được đánh dấu (LR-16 đến LR-18) -----
  const { draft, handlersFor } = useSceneDrag(config, onEditStart, onConfigChange);
  const editing = draft ?? config; // đường ban đầu và các điểm mà người học đang sửa
  const canDragLine = Boolean(onConfigChange && controls?.dragLine);
  const draggedPoint = onConfigChange && controls?.dragPoint;

  const vertical = (
    read: (current: LineConfig) => number,
    write: (current: LineConfig, value: number) => LineConfig,
  ): Draggable<LineConfig> => ({
    toPointer: (current, _, py) => write(current, layout.yFromPixels(py)),
    byArrow: (current, _, up) =>
      up === 0
        ? null
        : write(current, clamp(read(current) + up * dataset.arrowStep, layout.yBounds)),
  });
  const lineEnd = (end: 0 | 1) =>
    vertical(
      (current) => valueAt(initialLineOf(current), xBounds[end]),
      (current, value) => {
        const [leftEnd, rightEnd] = xBounds.map((bound, i) =>
          i === end ? value : valueAt(initialLineOf(current), bound),
        );
        const slope = (rightEnd - leftEnd) / (xBounds[1] - xBounds[0]);
        return { ...current, initialLine: { slope, intercept: leftEnd - slope * xBounds[0] } };
      },
    );
  const movablePoint = (index: number) =>
    vertical(
      (current) => pointsOf(current)[index][1],
      (current, value) => ({ ...current, movedPoint: { index, y: value } }),
    );

  // ----- Những gì đang hiện -----
  const points = pointsOf(editing);
  const line = draft
    ? initialLineOf(draft)
    : {
        slope: mix(from.line.slope, to.line.slope, t),
        intercept: mix(from.line.intercept, to.line.intercept, t),
      };
  const at = (value: number) => y(valueAt(line, value));
  const part = (x1: number, x2: number) => ({ x1: x(x1), x2: x(x2), y1: at(x1), y2: at(x2) });
  const mean = meanPoint(points);
  const showMean = !hideLine && (canDragLine || to.phase !== "start");

  const withUnit = (value: number, unit: string) => `${whole.format(value)} ${unit}`;
  const askedText = predictAt === undefined ? "" : dataset.asked(withUnit(predictAt, xAttribute.unit));
  const predicted = predictAt === undefined ? 0 : valueAt(line, predictAt);
  const predictedText = withUnit(predicted, yAttribute.unit);
  // Nhãn dài hơn đường gióng ngang sẽ che các điểm bên phải, nên đơn vị xuống dòng.
  const stackPredicted =
    predictAt !== undefined && predictedText.length * CHAR_WIDTH + 16 > x(predictAt) - left;

  const handle = (name: string, value: number, target: Draggable<LineConfig>) => ({
    "data-handle": name,
    "data-owns-keys": "",
    className: "drag-handle",
    tabIndex: 0,
    role: "button",
    "aria-roledescription": "vật dời được",
    "aria-label":
      `${name}, đang ở ${withUnit(value, yAttribute.unit)}. ` +
      "Dùng phím mũi tên lên xuống để dời, Enter để tính lại",
    ...handlersFor(target),
  });

  return (
    <figure ref={ref} className={beside ? "scene scene-beside" : "scene"}>
      <svg
        width={plotWidth}
        height={height}
        role={canDragLine || draggedPoint !== undefined ? "group" : "img"}
        aria-label={`${points.length} ${dataset.summary}${hideLine ? "" : ", cùng một đường thẳng"}`}
      >
        <Axes
          left={left}
          right={right}
          top={MARGIN.top}
          bottom={bottom}
          xTicks={layout.xTicks}
          yTicks={layout.yTicks}
          xLabel={`${xAttribute.label} (${xAttribute.unit})`}
          yTitle={layout.yTitle}
          format={whole.format}
          tickGap={14} // chừa chỗ cho tay kéo ở đầu trái của đường
        />

        {/* SVG lồng bên trong để cắt mọi thứ ở mép vùng vẽ (LR-12). */}
        <svg
          x={left}
          y={MARGIN.top}
          width={right - left}
          height={bottom - MARGIN.top}
          viewBox={`${left} ${MARGIN.top} ${right - left} ${bottom - MARGIN.top}`}
        >
          {!hideLine &&
            points.map(([px, py], i) => {
              const [pointY, lineY] = [y(py), at(px)];
              const side = Math.abs(pointY - lineY);
              // Đặt ô vuông về phía đường đi ra xa điểm, để đường không cắt ngang ô.
              const onLeft = pointY < lineY === line.slope >= 0;
              return (
                <g key={i}>
                  {showSquares && (
                    <Square
                      x={onLeft ? x(px) - side : x(px)}
                      y={Math.min(pointY, lineY)}
                      width={side}
                      height={side}
                    />
                  )}
                  <Residual x1={x(px)} x2={x(px)} y1={pointY} y2={lineY} />
                </g>
              );
            })}
          {!hideLine && (
            <>
              <LinePart outside {...part(xBounds[0], dataRange[0])} />
              <LinePart {...part(dataRange[0], dataRange[1])} />
              <LinePart outside {...part(dataRange[1], xBounds[1])} />
            </>
          )}
          {predictAt !== undefined && (
            <Guide
              d={
                hideLine
                  ? `M${x(predictAt)} ${bottom}V${MARGIN.top}`
                  : `M${x(predictAt)} ${bottom}V${y(predicted)}H${left}`
              }
            />
          )}
        </svg>

        {points.map(([px, py], i) => {
          if (i === draggedPoint) return null; // vẽ sau cùng để nằm trên các vật khác
          return (
            <g key={i} data-point="" transform={`translate(${x(px)} ${y(py)})`}>
              <title>{`${withUnit(px, xAttribute.unit)}, ${withUnit(py, yAttribute.unit)}`}</title>
              <PointMark />
            </g>
          );
        })}

        {showMean && (
          <g transform={`translate(${x(mean[0])} ${y(mean[1])})`}>
            <title>Điểm trung bình</title>
            <MeanMark />
          </g>
        )}
        {predictAt !== undefined && (
          <text
            data-predicted=""
            x={hideLine ? x(predictAt) + 8 : left + 8}
            y={hideLine ? MARGIN.top + 16 : y(predicted) - 8}
            fontSize={FONT_SIZE}
            fontWeight={700}
            fill={COLORS.asked}
            stroke={SURFACE}
            strokeWidth={4}
            paintOrder="stroke"
          >
            {hideLine ? (
              "?"
            ) : stackPredicted ? (
              <>
                <tspan x={left + 8} dy={-LINE_HEIGHT}>{`${whole.format(predicted)} `}</tspan>
                <tspan x={left + 8} dy={LINE_HEIGHT}>
                  {yAttribute.unit}
                </tspan>
              </>
            ) : (
              predictedText
            )}
          </text>
        )}

        {canDragLine &&
          ([0, 1] as const).map((end) => {
            const position = clamp(valueAt(line, xBounds[end]), layout.yBounds);
            const start = valueAt(initialLineOf(editing), xBounds[end]);
            const name = end === 0 ? "Đầu trái của đường ban đầu" : "Đầu phải của đường ban đầu";
            return (
              <g
                key={end}
                transform={`translate(${x(xBounds[end])} ${y(position)})`}
                {...handle(name, start, lineEnd(end))}
              >
                <circle className="drag-focus" r={22} />
                <LineEndMark />
              </g>
            );
          })}
        {draggedPoint !== undefined && (
          <g
            transform={`translate(${x(points[draggedPoint][0])} ${y(points[draggedPoint][1])})`}
            {...handle(
              `${dataset.member} ${withUnit(points[draggedPoint][0], xAttribute.unit)}`,
              points[draggedPoint][1],
              movablePoint(draggedPoint),
            )}
          >
            <circle className="drag-focus" r={22} />
            <MarkedPointMark />
          </g>
        )}
      </svg>

      <figcaption>
        <ul className="legend" aria-label="Chú giải">
          <LegendItem text={dataset.member}>
            <PointMark />
          </LegendItem>
          {draggedPoint !== undefined && (
            <LegendItem text={`${dataset.member} kéo được`}>
              <MarkedPointMark />
            </LegendItem>
          )}
          {!hideLine && (
            <>
              <LegendItem text="Đường thẳng">
                <LinePart x1={-15} x2={15} y1={0} y2={0} />
              </LegendItem>
              <LegendItem text="Phần ngoài vùng dữ liệu">
                <LinePart outside x1={-14} x2={14} y1={0} y2={0} />
              </LegendItem>
            </>
          )}
          {canDragLine && (
            <LegendItem text="Đầu đường kéo được">
              <LineEndMark />
            </LegendItem>
          )}
          {!hideLine && (
            <LegendItem text="Sai số">
              <Residual x1={0} x2={0} y1={-12} y2={12} />
            </LegendItem>
          )}
          {!hideLine && showSquares && (
            <LegendItem text="Bình phương của sai số">
              <Square x={-11} y={-11} width={22} height={22} />
            </LegendItem>
          )}
          {showMean && (
            <LegendItem text="Điểm trung bình">
              <MeanMark />
            </LegendItem>
          )}
          {predictAt !== undefined && (
            <LegendItem text={askedText}>
              <Guide d="M-15 0H15" />
            </LegendItem>
          )}
        </ul>
        <p className="scene-status" role="status">
          {from.sameX && "Mọi điểm có cùng giá trị ngang nên không tính được độ dốc."}
        </p>
      </figcaption>
    </figure>
  );
};

export const lineScene: SceneModule<LineConfig, LineFrame> = {
  parseConfig,
  buildFrames,
  roundOf: () => 0,
  metrics(config, { line, sse }) {
    const [xAttribute, yAttribute] = datasetOf(config).attributes;
    const { unit } = yAttribute;
    const value = (text: string) => (config.hideLine ? "chưa có" : text);
    return [
      {
        id: "slope",
        label: "Độ dốc",
        value: value(`${oneDigit.format(line.slope)} ${yAttribute.unit}/${xAttribute.unit}`),
      },
      {
        id: "intercept",
        label: `Giá trị tại 0 ${xAttribute.unit}`,
        value: value(`${whole.format(line.intercept)} ${yAttribute.unit}`),
      },
      {
        id: "sse",
        label: "Tổng bình phương sai số",
        value: value(`${whole.format(sse)} ${unit.includes(" ") ? `(${unit})` : unit}²`),
      },
    ];
  },
  Scene,
  Controls: ({ config, onConfigChange }) =>
    config.controls?.toggleSquares ? (
      <Button
        aria-pressed={Boolean(config.showSquares)}
        onClick={() => onConfigChange(toggleSquares(config))}
      >
        Hiện ô vuông
      </Button>
    ) : null,
};
