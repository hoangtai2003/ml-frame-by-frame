/**
 * Cảnh mở đầu của linear regression: ba căn hộ to nhỏ khác nhau, có bảng giá, lần lượt hóa thành
 * điểm trên đồ thị, rồi mọi căn còn lại hiện ra (LR-19, LR-20). Đồ thị dùng chung tỉ lệ với cảnh `line`.
 *
 * Căn hộ và bảng giá đứng nguyên ở mọi khung; vật chuyển động là bản sao thu nhỏ của căn hộ.
 */
import { useMemo } from "react";
import type { SceneModule } from "../types";
import { Apartment, boardSize, floorSize, planFor } from "./apartment";
import { OUTLINE, project } from "./illustration";
import {
  arrival,
  buildLandingFrames,
  checkNamed,
  FlyingCopy,
  LandingPoints,
  letterSpots,
  NamedMark,
  type LandingFrame,
  type Named,
} from "./landing";
import {
  buildFrames as buildLineFrames,
  DATASETS,
  lineMetrics,
  MARGIN,
  PointMark,
  PointTitle,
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
  type ArrowPlace,
} from "./neighborhood";
import { LegendItem, type Spot } from "./plot";
import { useSceneSize } from "./useSceneSize";

export interface HomesConfig {
  dataset: "apartments";
  homes: Named[]; // đúng ba căn, theo thứ tự hóa thành điểm
}

const HOME_COUNT = 3;
const CARD_TITLE = "Mỗi căn hộ là một điểm";

// ----- Cấu hình -----

function fail(message: string): never {
  throw new Error(`Cấu hình cảnh căn hộ sai: ${message}`);
}

function parseConfig(raw: unknown): HomesConfig {
  if (typeof raw !== "object" || raw === null) fail("phải là một đối tượng.");
  const { dataset, homes } = raw as Partial<HomesConfig>;
  if (dataset !== CHART.dataset) fail(`dataset phải là "${CHART.dataset}".`);
  checkNamed(homes, { key: "homes", noun: "căn", count: HOME_COUNT, total: POINTS.length, fail });
  return raw as HomesConfig;
}

// ----- Bố cục, tính bằng px -----

const BOARD_GAP = 5; // giữa hai bảng giá

/** Ba căn xếp thành dãy từ dưới trái lên trên phải. Vị trí tính bằng mét trên hình. */
function createRow(areas: number[]) {
  let back = 0; // căn cuối nằm trong cùng
  const spots: Spot[] = [];
  for (let i = areas.length - 1; i >= 0; i--) {
    spots[i] = project(0, back);
    back += floorSize(areas[i]).deep + HOME_GAP;
  }
  return spots;
}

/**
 * Chỗ của ba bảng giá: trước góc gần mắt nhất của từng căn, dời ngang vừa đủ để không đè nhau.
 * Khi hết chỗ ngang thì bảng nằm dưới bảng của căn kế tiếp.
 */
function placeBoards(corners: Spot[], sizes: { width: number; height: number }[], left: number, right: number) {
  const spots: Spot[] = [];
  for (let i = corners.length - 1; i >= 0; i--) {
    const { width } = sizes[i];
    const before = sizes.slice(0, i).reduce((sum, size) => sum + size.width + BOARD_GAP, 0);
    const least = left + before + width / 2; // chừa chỗ cho các bảng bên trái
    const next = spots[i + 1];
    const most = next ? next[0] - (sizes[i + 1].width + width) / 2 - BOARD_GAP : right - width / 2;
    const below = next !== undefined && least > most;
    spots[i] = [
      Math.min(below ? least : most, Math.max(least, corners[i][0])),
      below ? Math.max(corners[i][1], next[1] + sizes[i + 1].height + 2) : corners[i][1],
    ];
  }
  return spots;
}

function createStage(config: HomesConfig, width: number, narrow: boolean) {
  const view = createView(width, narrow);
  const { beside, chart, dots } = view;
  const areas = config.homes.map(({ index }) => POINTS[index][0]);
  const fit = fitHomes(view, createRow(areas), areas, beside ? 420 : 182);

  const boards = config.homes.map(({ index, name }) => soldBoard(name, index));
  const sizes = boards.map((lines) => boardSize(lines, view.boardStyle));
  const boardSpots = placeBoards(fit.corners, sizes, fit.boardLeft, fit.boardRight);
  const sceneHeight =
    Math.max(...boardSpots.map(([, y], i) => y + sizes[i].height)) + (beside ? 8 : 6);
  const placed = placeCard(view, fit, sceneHeight, CARD_TITLE);
  const { card, chartAt } = placed;

  const last = HOME_COUNT - 1;
  // Khi thẻ nằm dưới: mũi tên bắt đầu dưới mọi bảng giá nằm trên lối đi của nó.
  const underLast =
    4 +
    Math.max(
      ...boardSpots.map(([x, y], i) =>
        Math.abs(x - boardSpots[last][0]) < sizes[i].width / 2 + 10 ? y + sizes[i].height : 0,
      ),
    );
  const arrow: ArrowPlace = beside
    ? arrowBeside(view, fit, placed, last)
    : { at: [boardSpots[last][0], underLast], length: card[1] - underLast - 3, down: true };

  return {
    view,
    fit,
    placed,
    arrow: arrow.length >= 30 ? arrow : undefined, // hình hẹp quá thì không còn chỗ cho mũi tên
    // Căn trong cùng vẽ trước.
    homes: config.homes
      .map(({ name }, i) => ({
        id: name,
        area: areas[i],
        plan: planFor(areas[i]),
        at: fit.homes[i],
        board: { lines: boards[i], style: view.boardStyle, at: boardSpots[i] },
      }))
      .reverse(),
    flights: config.homes.map(({ index }, i) =>
      flyToChart(view, placed, {
        start: fit.starts[i],
        // Lên hẳn phía trên rồi mới rẽ, vì căn kế tiếp nằm ở phía trên bên phải.
        up: fit.starts[i][0] - 1.6 * fit.scale,
        end: [chartAt[0] + dots[index][0], chartAt[1] + dots[index][1]],
      }),
    ),
    letters: letterSpots(dots, config.homes, { ...chart, top: MARGIN.top }),
  };
}

// ----- Vẽ -----

const Scene: SceneModule<HomesConfig, LandingFrame>["Scene"] = ({ config, from, to, t }) => {
  const { ref, width, narrow } = useSceneSize<HTMLElement>();
  const stage = useMemo(() => createStage(config, width, narrow), [config, width, narrow]);
  const { view, fit } = stage;

  const described = config.homes
    .map(({ index, name }) => {
      const [area, price] = POINTS[index];
      return `căn ${name} rộng ${areaText(area)}, giá ${priceText(price)}`;
    })
    .join("; ");

  return (
    <Neighborhood
      sceneRef={ref}
      view={view}
      fit={fit}
      place={stage.placed}
      label={
        `Ba căn hộ to nhỏ khác nhau, mỗi căn có bảng giá: ${described}. Bên ` +
        `${view.beside ? "cạnh" : "dưới"} là đồ thị theo diện tích và giá, mỗi căn hộ thành một điểm.`
      }
      homes={stage.homes}
      arrow={stage.arrow}
      flying={config.homes.map(({ name, index }, order) => {
        const [area] = POINTS[index];
        return (
          <FlyingCopy
            key={name}
            name={name}
            progress={arrival({ from, to, t }, order)}
            flight={stage.flights[order]}
            scale={[fit.figure, fit.flyingScales[order]]}
            center={fit.centers[order]}
            shrunkAt={SHRINK_WITHIN / stage.flights[order].length}
            draw={(size) => (
              <Apartment
                area={area}
                plan={planFor(area)}
                outline={Math.max(OUTLINE.strokeWidth, 1.3 / size)}
                copy
              />
            )}
            mark={(opacity) => <PointMark opacity={opacity} />}
          />
        );
      })}
      legend={
        <>
          <LegendItem text={DATASETS.apartments.member}>
            <PointMark />
          </LegendItem>
          <LegendItem text={`Căn ${config.homes.map(({ name }) => name).join(", ")} trong hình`}>
            <g transform="translate(-8 5)">
              <PointMark />
              <NamedMark name={config.homes[0].name} offset={[16, -8]} />
            </g>
          </LegendItem>
        </>
      }
    >
      <LandingPoints
        from={from}
        to={to}
        t={t}
        dots={view.dots}
        named={config.homes}
        letters={stage.letters}
        left={view.chart.left}
        right={view.chart.right}
        point={(index) => (
          <>
            <PointTitle config={CHART} point={POINTS[index]} />
            <PointMark />
          </>
        )}
      />
    </Neighborhood>
  );
};

export const homesScene: SceneModule<HomesConfig, LandingFrame> = {
  parseConfig,
  buildFrames: ({ homes }) => buildLandingFrames(homes.length),
  roundOf: () => 0,
  metrics: () => lineMetrics(CHART, buildLineFrames(CHART)[0]),
  Scene,
};
