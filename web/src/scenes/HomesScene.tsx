/**
 * Cảnh mở đầu của linear regression: ba căn hộ to nhỏ khác nhau, có bảng giá, lần lượt hóa thành
 * điểm trên đồ thị, rồi mọi căn còn lại hiện ra (LR-19, LR-20). Đồ thị dùng chung tỉ lệ với cảnh `line`.
 *
 * Căn hộ và bảng giá đứng nguyên ở mọi khung; vật chuyển động là bản sao thu nhỏ của căn hộ.
 */
import { useMemo } from "react";
import type { LineConfig } from "../algorithms/linearRegression";
import type { SceneModule } from "../types";
import {
  Apartment,
  apartmentBox,
  ApartmentShade,
  boardSize,
  floorSize,
  METER,
  planFor,
  PriceBoard,
  WALL,
  type BoardLines,
  type BoardStyle,
} from "./apartment";
import { Arrow, Card, Floor, OUTLINE, project } from "./illustration";
import {
  buildLandingFrames,
  checkNamed,
  createFlight,
  FlyingCopy,
  LandingPoints,
  letterSpots,
  NamedMark,
  type LandingFrame,
  type Named,
} from "./landing";
import {
  buildFrames as buildLineFrames,
  createLayout,
  DATASETS,
  LineAxes,
  lineMetrics,
  MARGIN,
  PointMark,
  PointTitle,
  whole,
} from "./linePlot";
import { INK, LegendItem, place, type Spot } from "./plot";
import { useSceneSize } from "./useSceneSize";

export interface HomesConfig {
  dataset: "apartments";
  homes: Named[]; // đúng ba căn, theo thứ tự hóa thành điểm
}

const { points: POINTS, attributes } = DATASETS.apartments;
const [AREA, PRICE] = attributes;
const HOME_COUNT = 3;
/** Đồ thị ở các bước đầu: chưa nói tới đường. */
const CHART: LineConfig = { dataset: "apartments", initialLine: "dataset", hideLine: true };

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

const MIN_WIDTH_BESIDE = 620;
const CARD_TITLE = "Mỗi căn hộ là một điểm";
const CARD_TITLE_SIZE = 14;
const ARROW_LENGTH = 44;
const GAP = 2.9; // m giữa hai căn, đủ để tường căn trước không che sàn căn sau
const BOARD_GAP = 5; // giữa hai bảng giá
const SHRINK_WITHIN = 30; // bản sao thu nhỏ ngay trên căn của nó, để không trùm lên căn bên cạnh

/** Ba căn xếp thành dãy từ dưới trái lên trên phải. Vị trí tính bằng mét trên hình. */
function createRow(areas: number[]) {
  let back = 0; // căn cuối nằm trong cùng
  const spots: Spot[] = [];
  for (let i = areas.length - 1; i >= 0; i--) {
    spots[i] = project(0, back);
    back += floorSize(areas[i]).deep + GAP;
  }
  const boxes = areas.map(apartmentBox);
  return {
    spots,
    boxes,
    left: Math.min(...spots.map(([x], i) => x + boxes[i].left)),
    right: Math.max(...spots.map(([x], i) => x + boxes[i].right)),
    top: Math.min(...spots.map(([, y], i) => y + boxes[i].top)),
    bottom: Math.max(...spots.map(([, y], i) => y + boxes[i].bottom)),
  };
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

/**
 * Cửa sổ từ khoảng 1240 px thì đồ thị nằm cạnh các căn hộ. Hẹp hơn thì nằm dưới, và cả cảnh phải
 * thấp để thấy trọn hình lẫn nút phát ở 1024x768; khi đó thẻ không có tên (trùng tên bước).
 */
function createStage(config: HomesConfig, width: number, narrow: boolean) {
  const beside = width >= MIN_WIDTH_BESIDE;
  const cardWidth = beside
    ? Math.min(450, Math.max(284, Math.round(width * 0.4)))
    : Math.min(width - 4, 350);
  const cardHead = beside ? 28 : 6; // từ mép thẻ tới hình đồ thị
  const chart = beside
    ? createLayout(CHART, cardWidth - 5, 5)
    : createLayout(CHART, cardWidth - 5, 4, narrow ? 180 : 142);
  const cardHeight = chart.height + cardHead + (beside ? 6 : 2);

  const areas = config.homes.map(({ index }) => POINTS[index][0]);
  const row = createRow(areas);
  const boardStyle: BoardStyle = beside
    ? { fontSize: width < 760 ? 12 : 13, tight: width < 760 }
    : { fontSize: 12, tight: true };
  const boards = config.homes.map(({ index, name }): BoardLines => [
    `Căn ${name} · ${whole.format(POINTS[index][0])} ${AREA.unit}`,
    whole.format(POINTS[index][1]),
    PRICE.unit,
  ]);
  const boardSizes = boards.map((lines) => boardSize(lines, boardStyle));

  // Phía trên dãy căn hộ chừa một lối cho bản sao bay sang thẻ nằm cạnh.
  const head = beside ? 46 : 4;
  const edge = beside ? 6 : 2;
  const area = beside ? Math.min(width - cardWidth - 14, 800) : width;
  const [spanX, spanY] = [row.right - row.left, row.bottom - row.top];
  const scale = Math.min((area - 2 * edge) / spanX, (beside ? 420 : 182) / spanY); // px mỗi mét
  const areaLeft = beside ? (width - area - cardWidth - 14) / 2 : (width - spanX * scale) / 2 - edge;
  const origin: Spot = [areaLeft + edge - row.left * scale, head - row.top * scale];

  const homes = row.spots.map(([x, y]): Spot => [origin[0] + x * scale, origin[1] + y * scale]);
  const corners = homes.map(([x, y], i): Spot => [
    x + row.boxes[i].front[0] * scale,
    y + row.boxes[i].bottom * scale + (beside ? 7 : 3),
  ]);
  const boardSpots = placeBoards(
    corners,
    boardSizes,
    beside ? areaLeft + 2 : 2,
    beside ? areaLeft + area : width - 2,
  );
  const sceneHeight =
    Math.max(...boardSpots.map(([, y], i) => y + boardSizes[i].height)) + (beside ? 8 : 6);

  const card: Spot = beside
    ? [areaLeft + area + 10, Math.max(8, (sceneHeight - cardHeight) / 2)]
    : [(width - cardWidth) / 2, sceneHeight];
  const chartAt: Spot = [card[0] + 3, card[1] + cardHead];
  const height = beside ? Math.max(sceneHeight, cardHeight + 16) : card[1] + cardHeight + 3;
  const dots = POINTS.map(([x, y]): Spot => [chart.x(x), chart.y(y)]);

  const titleX = (chart.left + chart.right) / 2 + 3;
  const last = HOME_COUNT - 1;
  // Mép trên của tường sau, ngay dưới đầu mũi tên bên trái.
  const arrowX = card[0] - ARROW_LENGTH - 7;
  const wallTop = homes[last][1] - WALL * scale + ((arrowX - homes[last][0]) / project(1, 0)[0]) * 0.5;
  // Khi thẻ nằm dưới: mũi tên bắt đầu dưới mọi bảng giá nằm trên lối đi của nó.
  const underLast =
    4 +
    Math.max(
      ...boardSpots.map(([x, y], i) =>
        Math.abs(x - boardSpots[last][0]) < boardSizes[i].width / 2 + 10 ? y + boardSizes[i].height : 0,
      ),
    );
  const arrow = beside
    ? { at: [arrowX, Math.max(head + 34, wallTop - 24)] as Spot, length: ARROW_LENGTH, down: false }
    : { at: [boardSpots[last][0], underLast] as Spot, length: card[1] - underLast - 3, down: true };

  /** Bản sao rộng 36 đến 50 px: còn nhận ra tường, sàn và đồ đạc mà vẫn lọt giữa các chữ của đồ thị. */
  const flyingScales = row.boxes.map(({ left, right }) => {
    const wide = right - left; // m
    return ((beside && cardWidth < 300 ? 24 : 28) + wide * 1.1) / wide / METER;
  });

  /** Đường bay đi trên dãy căn hộ rồi vào thẻ từ mép trên, giữa tên trục và tên thẻ. */
  const flights = config.homes.map(({ index }, order) => {
    const start: Spot = [
      homes[order][0] + row.boxes[order].center[0] * scale,
      homes[order][1] + row.boxes[order].center[1] * scale,
    ];
    const end: Spot = [chartAt[0] + dots[index][0], chartAt[1] + dots[index][1]];
    // Điểm sát trục dọc thì bay xuống hơi lệch sang phải, để không đi qua các mốc số.
    const down = Math.max(end[0], chartAt[0] + chart.left + 24);
    if (beside) {
      const above = 25;
      const enter = card[0] + titleX - (CARD_TITLE.length * CARD_TITLE_SIZE * 0.6) / 2 - 28;
      const lane = card[1] + (cardWidth < 310 ? 47 : 55); // thẻ hẹp thì mốc số trên cùng nằm sát lối bay
      // Lên hẳn phía trên rồi mới rẽ, vì căn kế tiếp nằm ở phía trên bên phải.
      const up = start[0] - 1.6 * scale;
      return createFlight([
        start,
        [up, start[1] - 40],
        [up, above],
        [up + 70, above],
        [enter, above],
        [enter, card[1] + 20], // vào sâu qua mép thẻ rồi mới rẽ, để không chạm tên thẻ
        [enter, lane],
        [down, lane],
        end,
      ]);
    }
    const lane = card[1] + 30;
    return createFlight([start, [start[0], lane - 20], [down, lane], end]);
  });

  return {
    beside, height, scale, homes, areas, boards, boardStyle, boardSpots, card, cardWidth, cardHeight,
    titleX, chart, chartAt, dots, arrow, flights, flyingScales,
    centers: row.boxes.map(({ center }): Spot => [-center[0] * METER, -center[1] * METER]),
  };
}

// ----- Vẽ -----

const Scene: SceneModule<HomesConfig, LandingFrame>["Scene"] = ({ config, from, to, t }) => {
  const { ref, width, narrow } = useSceneSize<HTMLElement>();
  const stage = useMemo(() => createStage(config, width, narrow), [config, width, narrow]);
  const { beside, homes, areas, boards, card, cardWidth, chart, dots, arrow } = stage;
  const figure = stage.scale / METER;
  const letters = useMemo(
    () => letterSpots(dots, config.homes, { ...chart, top: MARGIN.top }),
    [dots, chart, config],
  );
  // Căn trong cùng vẽ trước.
  const backToFront = config.homes.map((_, order) => order).reverse();

  const described = config.homes
    .map(({ index, name }) => {
      const [area, price] = POINTS[index].map((value) => whole.format(value));
      return `căn ${name} rộng ${area} ${AREA.unit}, giá ${price} ${PRICE.unit}`;
    })
    .join("; ");

  return (
    <figure ref={ref} className="scene">
      <svg
        width={width}
        height={stage.height}
        role="img"
        aria-label={
          `Ba căn hộ to nhỏ khác nhau, mỗi căn có bảng giá: ${described}. Bên ` +
          `${beside ? "cạnh" : "dưới"} là đồ thị theo diện tích và giá, mỗi căn hộ thành một điểm.`
        }
      >
        <Floor width={width} height={stage.height} scale={Math.min(0.84, figure)} />
        {backToFront.map((order) => (
          <g key={order} transform={place(homes[order], figure)}>
            <ApartmentShade area={areas[order]} />
          </g>
        ))}
        {backToFront.map((order) => (
          <g
            key={order}
            data-home={config.homes[order].name}
            transform={place(homes[order], figure)}
          >
            <Apartment area={areas[order]} plan={planFor(areas[order])} />
          </g>
        ))}
        {arrow.length >= 30 && ( // hình hẹp quá thì không còn chỗ cho mũi tên
          <g transform={place(arrow.at)}>
            <Arrow length={arrow.length} down={arrow.down} />
          </g>
        )}

        <g transform={place(card)}>
          <Card width={cardWidth} height={stage.cardHeight} />
        </g>
        {config.homes.map(({ name }, order) => (
          <FlyingCopy
            key={name}
            name={name}
            order={order}
            from={from}
            to={to}
            t={t}
            flight={stage.flights[order]}
            scale={[figure, stage.flyingScales[order]]}
            center={stage.centers[order]}
            shrunkAt={SHRINK_WITHIN / stage.flights[order].length}
            draw={(size) => (
              <Apartment
                area={areas[order]}
                plan={planFor(areas[order])}
                outline={Math.max(OUTLINE.strokeWidth, 1.3 / size)}
                copy
              />
            )}
            mark={(opacity) => <PointMark opacity={opacity} />}
          />
        ))}

        {beside && (
          <text
            x={card[0] + stage.titleX}
            y={card[1] + 21}
            textAnchor="middle"
            fontSize={CARD_TITLE_SIZE}
            fontWeight={700}
            fill={INK}
          >
            {CARD_TITLE}
          </text>
        )}
        <g data-chart-width={cardWidth - 5} transform={place(stage.chartAt)}>
          <LineAxes config={CHART} layout={chart} />
          <LandingPoints
            from={from}
            to={to}
            t={t}
            dots={dots}
            named={config.homes}
            letters={letters}
            left={chart.left}
            right={chart.right}
            point={(index) => (
              <>
                <PointTitle config={CHART} point={POINTS[index]} />
                <PointMark />
              </>
            )}
          />
        </g>

        {config.homes.map(({ name }, order) => (
          <g key={name} data-label={name} transform={place(stage.boardSpots[order])}>
            <PriceBoard lines={boards[order]} style={stage.boardStyle} />
          </g>
        ))}
      </svg>

      <figcaption>
        <ul className="legend" aria-label="Chú giải">
          <LegendItem text={DATASETS.apartments.member}>
            <PointMark />
          </LegendItem>
          <LegendItem text={`Căn ${config.homes.map(({ name }) => name).join(", ")} trong hình`}>
            <g transform="translate(-8 5)">
              <PointMark />
              <NamedMark name={config.homes[0].name} offset={[16, -8]} />
            </g>
          </LegendItem>
        </ul>
      </figcaption>
    </figure>
  );
};

export const homesScene: SceneModule<HomesConfig, LandingFrame> = {
  parseConfig,
  buildFrames: ({ homes }) => buildLandingFrames(homes.length),
  roundOf: () => 0,
  metrics: () => lineMetrics(CHART, buildLineFrames(CHART)[0]),
  Scene,
};
