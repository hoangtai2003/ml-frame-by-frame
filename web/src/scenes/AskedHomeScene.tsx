/**
 * Căn hộ chưa có giá, đứng trước hai căn hàng xóm đã bán rộng bằng nhau mà giá khác nhau (LR-21).
 * Khi phát, bản sao của nó đáp xuống trục ngang ở đúng diện tích rồi nằm lại đó, vì chưa có giá thì
 * chưa thành điểm được; từ đó vạch nét đứt đi lên tới dấu "?", rồi hai căn hàng xóm được đánh dấu
 * trên đồ thị (LR-22). Cùng khu nhà và cùng đồ thị với cảnh `homes`.
 */
import { useMemo } from "react";
import type { SceneModule } from "../types";
import {
  Apartment,
  boardSize,
  floorSize,
  Lot,
  LOT_MARGIN,
  METER,
  planFor,
  type BoardStyle,
  type Plan,
} from "./apartment";
import { OUTLINE, project } from "./illustration";
import { checkNamed, FlyingCopy, letterSpots, NamedMark, type Named } from "./landing";
import {
  buildFrames as buildLineFrames,
  COLORS,
  DATASETS,
  Guide,
  lineMetrics,
  MARGIN,
  PointMark,
  PointTitle,
  whole,
} from "./linePlot";
import {
  areaText,
  arrowBeside,
  CHART,
  createView,
  fitHomes,
  flyToChart,
  HOME_GAP,
  Neighborhood,
  placeCard,
  POINTS,
  priceText,
  SHRINK_WITHIN,
  soldBoard,
  type HomesFit,
  type View,
} from "./neighborhood";
import { clamp01, FONT_SIZE, LegendItem, mix, place, smooth, SURFACE, type Spot } from "./plot";
import { useSceneSize } from "./useSceneSize";

export interface AskedHomeConfig {
  dataset: "apartments";
  area: number; // không trùng diện tích của căn nào trong dữ liệu
  neighbors: Named[]; // đúng hai căn, cùng diện tích, khác giá
}

/** Số việc đã xong: 1 là đã đáp xuống trục, 2 là vạch đã đi lên, 3 là hai căn đã được đánh dấu. */
export interface AskedHomeFrame {
  done: number;
}

const ASKED = "asked"; // data-home của căn chưa có giá
const PLAN: Plan = "two-room-mint";
const NEIGHBOR_PLANS: Plan[] = ["two-room-blue", "two-room-lilac"];

// ----- Cấu hình -----

function fail(message: string): never {
  throw new Error(`Cấu hình cảnh căn chưa có giá sai: ${message}`);
}

function parseConfig(raw: unknown): AskedHomeConfig {
  if (typeof raw !== "object" || raw === null) fail("phải là một đối tượng.");
  const { dataset, area, neighbors } = raw as Partial<AskedHomeConfig>;
  if (dataset !== CHART.dataset) fail(`dataset phải là "${CHART.dataset}".`);
  if (!Number.isFinite(area)) fail("area phải là một số.");
  if (POINTS.some(([other]) => other === area)) {
    fail(`area trùng một căn đã bán rộng ${areaText(area!)}, nên không còn là căn chưa có trong dữ liệu.`);
  }
  checkNamed(neighbors, { key: "neighbors", noun: "căn", count: 2, total: POINTS.length, fail });
  const [[area1, price1], [area2, price2]] = neighbors.map(({ index }) => POINTS[index]);
  if (area1 !== area2) fail("hai căn trong neighbors phải rộng bằng nhau.");
  if (price1 === price2) fail("hai căn trong neighbors phải khác giá.");
  // Cảnh chỉ có đồ đạc cho căn hai phòng.
  if ([area!, area1].some((value) => planFor(value) !== "two-room")) {
    fail("area và diện tích của hai căn trong neighbors phải từ 45 đến dưới 85.");
  }
  return raw as AskedHomeConfig;
}

// ----- Bố cục, tính bằng px -----

const MAX_CARD_BELOW = 306; // thẻ nằm dưới thì hẹp lại, để nút phát còn cách đáy màn hình 1024x768
const LOT_HALF = project(2 * LOT_MARGIN, 0)[0]; // m trên hình, lô đất rộng ra mỗi bên bấy nhiêu
const SLOPE = project(1, 0)[1] / project(1, 0)[0]; // độ dốc của mép sàn trên hình
const BOARD_GAP = 8;

/** Bảng "?" to hơn hẳn bảng giá thường. */
function askedBoardStyle({ beside, width }: View): BoardStyle {
  if (!beside) return { fontSize: 13, tight: true, accent: { color: COLORS.asked, amountSize: 25, minWidth: 100 } };
  const [fontSize, amountSize, minWidth] =
    width >= 1100 ? [18, 52, 150] : width >= 760 ? [16, 42, 128] : [16, 36, 120];
  return { fontSize, accent: { color: COLORS.asked, amountSize, minWidth } };
}

/**
 * Chỗ của ba bảng, theo thứ tự hàng xóm trái, hàng xóm phải, căn chưa có giá. Hai bảng hàng xóm nằm
 * hai bên lô đất ở giữa, trước căn của mình; thiếu chỗ ngang thì lùi xuống dưới mép lô đất.
 */
function placeBoards({ boxes, scale, homes, corners, boardLeft, boardRight }: HomesFit, sizes: { width: number; height: number }[]) {
  const [front, box] = [homes[2], boxes[2]];
  const [left, right] = [
    front[0] + (box.left - LOT_HALF) * scale,
    front[0] + (box.right + LOT_HALF) * scale,
  ];
  const middle = front[0] + box.front[0] * scale;
  /** Mép dưới của lô đất ở giữa, tại hoành độ `x`. */
  const edge = (x: number) =>
    front[1] + (box.bottom + LOT_MARGIN) * scale - Math.abs(x - middle) * SLOPE;

  const sides = [-1, 1].map((side, i): Spot => {
    const half = sizes[i].width / 2;
    const clear = side < 0 ? Math.min(corners[i][0], left - BOARD_GAP - half) : Math.max(corners[i][0], right + BOARD_GAP + half);
    const x = side < 0 ? Math.max(clear, boardLeft + half) : Math.min(clear, boardRight - half);
    const inner = x - side * half; // mép bảng gần căn ở giữa
    const covers = side < 0 ? inner > left - BOARD_GAP : inner < right + BOARD_GAP;
    return [x, covers ? Math.max(corners[i][1], edge(inner) + BOARD_GAP) : corners[i][1]];
  });

  // Bảng của căn ở giữa: trước góc gần mắt nhất, dời ngang để lọt giữa hai bảng kia.
  const half = sizes[2].width / 2;
  const [low, high] = [
    sides[0][0] + sizes[0].width / 2 + BOARD_GAP + half,
    sides[1][0] - sizes[1].width / 2 - BOARD_GAP - half,
  ];
  if (low <= high) return [...sides, [Math.min(high, Math.max(low, corners[2][0])), corners[2][1]] as Spot];
  const under = Math.max(...sides.map(([, y], i) => y + sizes[i].height)) + 4;
  return [...sides, [corners[2][0], Math.max(corners[2][1], under)] as Spot];
}

function createStage(config: AskedHomeConfig, width: number, narrow: boolean) {
  const view = createView(width, narrow, MAX_CARD_BELOW);
  const { beside, chart, dots } = view;
  const areas = [...config.neighbors.map(({ index }) => POINTS[index][0]), config.area];
  const [first, second] = areas.map(floorSize);
  // Căn chưa có giá đứng trước; hai hàng xóm ở sau, một bên trái, một bên phải.
  const spots = [project(-(first.wide + HOME_GAP), 0), project(0, -(second.deep + HOME_GAP)), project(0, 0)];
  const fit = fitHomes(view, spots, areas, beside ? 420 : 136);

  const style = askedBoardStyle(view);
  const boards = [
    ...config.neighbors.map(({ index, name }) => ({ lines: soldBoard(name, index), style: view.boardStyle })),
    { lines: [`Căn ${areaText(config.area)}`, "?", ""] as [string, string, string], style },
  ];
  const sizes = boards.map((board) => boardSize(board.lines, board.style));
  const boardSpots = placeBoards(fit, sizes);
  const sceneHeight =
    Math.max(...boardSpots.map(([, y], i) => y + sizes[i].height)) + (beside ? 8 : 6);
  const placed = placeCard(view, fit, sceneHeight, `Căn ${areaText(config.area)} giá bao nhiêu?`);
  const { chartAt } = placed;

  // Bản sao đứng trên trục ngang, góc gần mắt nhất của nó chạm đúng chỗ ghi diện tích.
  const box = fit.boxes[2];
  const small = fit.flyingScales[2] * METER; // px mỗi mét
  const askedX = chart.x(config.area);
  const flight = flyToChart(view, placed, {
    start: fit.starts[2],
    up: fit.homes[2][0], // khe giữa hai căn hàng xóm
    end: [
      chartAt[0] + askedX - (box.front[0] - box.center[0]) * small,
      chartAt[1] + chart.bottom - (box.bottom - box.center[1]) * small - 1,
    ],
  });

  // Chữ cái tránh cả vạch nét đứt, nên coi vạch như một dãy điểm.
  const guideTop = MARGIN.top + 2 * BADGE_RADIUS;
  const guideBottom = chart.bottom - (box.bottom - box.top) * small;
  const guide: Spot[] = [];
  for (let y = MARGIN.top; y < chart.bottom; y += 6) guide.push([askedX, y]);

  return {
    view,
    fit,
    placed,
    flight,
    askedX,
    guideTop,
    guideBottom,
    arrow: beside ? arrowBeside(view, fit, placed, 1) : undefined,
    homes: [...config.neighbors.map(({ name }) => name), ASKED].map((id, i) => ({
      id,
      area: areas[i],
      plan: [...NEIGHBOR_PLANS, PLAN][i],
      at: fit.homes[i],
      board: { ...boards[i], at: boardSpots[i] },
    })),
    letters: letterSpots([...dots, ...guide], config.neighbors, { ...chart, top: MARGIN.top }),
  };
}

// ----- Vẽ -----

const BADGE_RADIUS = 12;
/** Dấu "?" trong vòng tròn, ở đầu trên của vạch nét đứt. */
const AskedBadge = ({ radius = BADGE_RADIUS }: { radius?: number }) => (
  <>
    <circle r={radius - 1.25} fill={SURFACE} stroke={COLORS.asked} strokeWidth={2.5} />
    <text
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={16}
      fontWeight={800}
      fill={COLORS.asked}
    >
      ?
    </text>
  </>
);

const Scene: SceneModule<AskedHomeConfig, AskedHomeFrame>["Scene"] = ({ config, from, to, t }) => {
  const { ref, width, narrow } = useSceneSize<HTMLElement>();
  const stage = useMemo(() => createStage(config, width, narrow), [config, width, narrow]);
  const { view, fit, askedX } = stage;
  const { chart, dots } = view;
  const { area, neighbors } = config;
  const names = neighbors.map(({ name }) => name);

  const done = mix(from.done, to.done, t);
  const landing = clamp01(done);
  const rising = smooth(clamp01((done - 1) / 0.75)); // vạch đi lên trước, dấu "?" hiện sau
  const badge = smooth(clamp01((done - 1.7) / 0.3));
  const marked = (order: number) => smooth(clamp01((done - 2 - order * 0.4) / 0.5));

  const [sold] = POINTS[neighbors[0].index];
  const described = neighbors
    .map(({ index, name }) => `căn ${name} giá ${priceText(POINTS[index][1])}`)
    .join("; ");

  const point = (index: number) => (
    <>
      <PointTitle config={CHART} point={POINTS[index]} />
      <PointMark />
    </>
  );

  return (
    <Neighborhood
      sceneRef={ref}
      view={view}
      fit={fit}
      place={stage.placed}
      label={
        `Căn ${areaText(area)} chưa có giá, bảng giá ghi dấu hỏi. Phía sau là hai căn đã bán, cùng rộng ` +
        `${areaText(sold)}: ${described}. Bên ${view.beside ? "cạnh" : "dưới"} là đồ thị ` +
        `${POINTS.length} căn đã bán theo diện tích và giá; vạch nét đứt ở ${areaText(area)} có dấu hỏi vì chưa biết giá.`
      }
      homes={stage.homes}
      arrow={stage.arrow}
      ground={
        <g transform={place(fit.homes[2], fit.figure)}>
          <Lot area={area} color={COLORS.asked} />
        </g>
      }
      flying={
        <FlyingCopy
          name={ASKED}
          progress={landing}
          flight={stage.flight}
          scale={[fit.figure, fit.flyingScales[2]]}
          center={fit.centers[2]}
          shrunkAt={SHRINK_WITHIN / stage.flight.length}
          draw={(size) => (
            <Apartment area={area} plan={PLAN} outline={Math.max(OUTLINE.strokeWidth, 1.3 / size)} copy />
          )}
        />
      }
      legend={
        <>
          <LegendItem text={DATASETS.apartments.member}>
            <PointMark />
          </LegendItem>
          <LegendItem text={`Căn ${names.join(", ")}`}>
            <g transform="translate(-8 5)">
              <PointMark />
              <NamedMark name={names[0]} offset={[16, -8]} />
            </g>
          </LegendItem>
          {/* Ngắn để cả ba mục vừa một hàng ở 1024 px, kể cả khi trình duyệt có thanh cuộn. */}
          <LegendItem text={`Căn ${areaText(area)}, giá ?`}>
            <Guide d="M0 17V4" />
            <g transform="translate(0 -6)">
              <AskedBadge radius={10.5} />
            </g>
          </LegendItem>
        </>
      }
    >
      {/* Diện tích thì đã biết, nên có một mốc riêng trên trục ngang. */}
      {landing > 0.9 && (
        <g opacity={(landing - 0.9) / 0.1}>
          <path d={`M${askedX} ${chart.bottom}v6`} stroke={COLORS.asked} strokeWidth={2.5} />
          <text
            data-asked-tick=""
            x={askedX}
            y={chart.bottom + 18}
            textAnchor="middle"
            fontSize={FONT_SIZE}
            fontWeight={800}
            fill={COLORS.asked}
          >
            {whole.format(area)}
          </text>
        </g>
      )}
      {rising > 0 && (
        <Guide d={`M${askedX} ${stage.guideBottom}V${mix(stage.guideBottom, stage.guideTop, rising)}`} />
      )}
      {badge > 0 && (
        <g
          data-predicted=""
          transform={place([askedX, MARGIN.top + BADGE_RADIUS], mix(0.75, 1, badge))} // chữ từ 12 px
          opacity={badge}
        >
          <AskedBadge />
        </g>
      )}

      {POINTS.map((_, index) =>
        neighbors.some((item) => item.index === index) ? null : (
          <g key={index} data-point="" transform={place(dots[index])}>
            {point(index)}
          </g>
        ),
      )}
      {neighbors.map(({ index, name }, order) => {
        const [dot, letter, shown] = [dots[index], stage.letters[order], marked(order)];
        return (
          <g key={name}>
            <g data-point={name} transform={place(dot)}>
              {point(index)}
            </g>
            {shown > 0 && (
              <g transform={place(dot, mix(1.8, 1, shown))} opacity={shown}>
                <NamedMark name={name} offset={[letter[0] - dot[0], letter[1] - dot[1]]} />
              </g>
            )}
          </g>
        );
      })}
    </Neighborhood>
  );
};

export const askedHomeScene: SceneModule<AskedHomeConfig, AskedHomeFrame> = {
  parseConfig,
  buildFrames: () => [0, 1, 2, 3].map((done) => ({ done })),
  roundOf: () => 0,
  metrics: () => lineMetrics(CHART, buildLineFrames(CHART)[0]),
  Scene,
};
