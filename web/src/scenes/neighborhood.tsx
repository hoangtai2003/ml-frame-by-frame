/**
 * Khu nhà cạnh đồ thị, dùng chung cho hai cảnh `homes` và `asked-home`: các căn hộ có bảng giá ở
 * một bên, thẻ đồ thị ở bên kia, và lối bay của bản sao căn hộ từ khu nhà vào đồ thị.
 *
 * Mỗi cảnh tự xếp các căn (tính bằng mét trên hình) và tự đặt bảng giá; phần còn lại nằm ở đây.
 */
import type { ReactNode, Ref } from "react";
import type { LineConfig } from "../algorithms/linearRegression";
import {
  Apartment,
  apartmentBox,
  ApartmentShade,
  METER,
  PriceBoard,
  WALL,
  type BoardLines,
  type BoardStyle,
  type Plan,
} from "./apartment";
import { Arrow, Card, Floor, project } from "./illustration";
import { createFlight } from "./landing";
import { createLayout, DATASETS, LineAxes, whole } from "./linePlot";
import { INK, place, type Spot } from "./plot";

export const POINTS = DATASETS.apartments.points;
export const [AREA, PRICE] = DATASETS.apartments.attributes;
/** Đồ thị ở các bước đầu: chưa nói tới đường. */
export const CHART: LineConfig = { dataset: "apartments", initialLine: "dataset", hideLine: true };

/** m giữa hai căn, đủ để tường căn trước không che sàn căn sau. */
export const HOME_GAP = 2.9;
/** px: bản sao thu nhỏ ngay trên căn của nó, để không trùm lên căn bên cạnh. */
export const SHRINK_WITHIN = 30;

const MIN_WIDTH_BESIDE = 620;
const CARD_TITLE_SIZE = 14;
const ARROW_LENGTH = 44;

export const areaText = (area: number) => `${whole.format(area)} ${AREA.unit}`;
export const priceText = (price: number) => `${whole.format(price)} ${PRICE.unit}`;

/** Chữ trên bảng giá của một căn đã bán. */
export const soldBoard = (name: string, index: number): BoardLines => [
  `Căn ${name} · ${areaText(POINTS[index][0])}`,
  whole.format(POINTS[index][1]),
  PRICE.unit,
];

// ----- Bố cục, tính bằng px -----

export type View = ReturnType<typeof createView>;

/**
 * Chia cảnh cho khu nhà và thẻ đồ thị. Cửa sổ từ khoảng 1240 px thì thẻ nằm cạnh khu nhà. Hẹp hơn
 * thì nằm dưới, và cả cảnh phải thấp để thấy trọn hình lẫn nút phát ở 1024x768; khi đó thẻ không có
 * tên (trùng tên bước). `maxCardBelow` là bề rộng lớn nhất của thẻ khi nằm dưới; thẻ hẹp hơn thì thấp hơn.
 */
export function createView(width: number, narrow: boolean, maxCardBelow = 350) {
  const beside = width >= MIN_WIDTH_BESIDE;
  const cardWidth = beside
    ? Math.min(450, Math.max(284, Math.round(width * 0.4)))
    : Math.min(width - 4, maxCardBelow);
  const cardHead = beside ? 28 : 6; // từ mép thẻ tới hình đồ thị
  const chart = beside
    ? createLayout(CHART, cardWidth - 5, 5)
    : createLayout(CHART, cardWidth - 5, 4, narrow ? 180 : 142);
  const boardStyle: BoardStyle = beside
    ? { fontSize: width < 760 ? 12 : 13, tight: width < 760 }
    : { fontSize: 12, tight: true };
  return {
    width,
    beside,
    cardWidth,
    cardHead,
    cardHeight: chart.height + cardHead + (beside ? 6 : 2),
    chart,
    dots: POINTS.map(([x, y]): Spot => [chart.x(x), chart.y(y)]),
    boardStyle,
    head: beside ? 46 : 4, // phía trên khu nhà chừa một lối cho bản sao bay sang thẻ nằm cạnh
    edge: beside ? 6 : 2,
    area: beside ? Math.min(width - cardWidth - 14, 800) : width, // bề rộng dành cho khu nhà
  };
}

/** Phóng các căn cho vừa chỗ. `spots` là gốc của từng căn, tính bằng mét trên hình. */
export function fitHomes(view: View, spots: Spot[], areas: number[], maxHeight: number) {
  const { width, beside, area, cardWidth, edge, head } = view;
  const boxes = areas.map(apartmentBox);
  const left = Math.min(...spots.map(([x], i) => x + boxes[i].left));
  const right = Math.max(...spots.map(([x], i) => x + boxes[i].right));
  const top = Math.min(...spots.map(([, y], i) => y + boxes[i].top));
  const bottom = Math.max(...spots.map(([, y], i) => y + boxes[i].bottom));

  const [spanX, spanY] = [right - left, bottom - top];
  const scale = Math.min((area - 2 * edge) / spanX, maxHeight / spanY); // px mỗi mét
  const areaLeft = beside ? (width - area - cardWidth - 14) / 2 : (width - spanX * scale) / 2 - edge;
  const origin: Spot = [areaLeft + edge - left * scale, head - top * scale];
  const homes = spots.map(([x, y]): Spot => [origin[0] + x * scale, origin[1] + y * scale]);

  return {
    boxes,
    scale,
    figure: scale / METER, // tỉ lệ phóng hình căn hộ
    homes,
    /** Ngay dưới góc gần mắt nhất của từng căn. */
    corners: homes.map(([x, y], i): Spot => [
      x + boxes[i].front[0] * scale,
      y + boxes[i].bottom * scale + (beside ? 7 : 3),
    ]),
    /** Giữa sàn của từng căn, nơi bản sao bắt đầu bay. */
    starts: homes.map(([x, y], i): Spot => [
      x + boxes[i].center[0] * scale,
      y + boxes[i].center[1] * scale,
    ]),
    centers: boxes.map(({ center }): Spot => [-center[0] * METER, -center[1] * METER]),
    /** Bản sao rộng 36 đến 50 px: còn nhận ra tường, sàn và đồ đạc mà vẫn lọt giữa các chữ của đồ thị. */
    flyingScales: boxes.map((box) => {
      const wide = box.right - box.left; // m
      return ((beside && cardWidth < 300 ? 24 : 28) + wide * 1.1) / wide / METER;
    }),
    /** Mép trái và mép phải của chỗ đặt bảng giá. */
    boardLeft: beside ? areaLeft + 2 : 2,
    boardRight: beside ? areaLeft + area : width - 2,
    areaRight: areaLeft + area,
  };
}
export type HomesFit = ReturnType<typeof fitHomes>;

/** Đặt thẻ đồ thị tên `title` cạnh hoặc dưới khu nhà cao `sceneHeight`. */
export function placeCard(view: View, { areaRight }: HomesFit, sceneHeight: number, title: string) {
  const { width, beside, cardWidth, cardHead, cardHeight, chart } = view;
  const card: Spot = beside
    ? [areaRight + 10, Math.max(8, (sceneHeight - cardHeight) / 2)]
    : [(width - cardWidth) / 2, sceneHeight];
  const titleHalf = (title.length * CARD_TITLE_SIZE * 0.6) / 2;
  return {
    card,
    chartAt: [card[0] + 3, card[1] + cardHead] as Spot,
    title,
    titleHalf,
    // Giữa vùng vẽ, trừ khi tên dài quá thì lùi vào để không sát mép thẻ.
    titleX: Math.min((chart.left + chart.right) / 2 + 3, cardWidth - titleHalf - 14),
    height: beside ? Math.max(sceneHeight, cardHeight + 16) : card[1] + cardHeight + 3,
  };
}
export type CardPlace = ReturnType<typeof placeCard>;

export type ArrowPlace = { at: Spot; length: number; down: boolean };

/** Mũi tên sang thẻ nằm cạnh, ngay trên mép tường sau của căn thứ `last`, căn gần thẻ nhất. */
export function arrowBeside({ head }: View, { homes, scale }: HomesFit, { card }: CardPlace, last: number): ArrowPlace {
  const x = card[0] - ARROW_LENGTH - 7;
  const wallTop = homes[last][1] - WALL * scale + ((x - homes[last][0]) / project(1, 0)[0]) * 0.5;
  return { at: [x, Math.max(head + 34, wallTop - 24)], length: ARROW_LENGTH, down: false };
}

/**
 * Đường bay từ `start` tới `end`. Thẻ nằm cạnh thì đi lên theo cột `up`, qua phía trên khu nhà rồi
 * vào thẻ từ mép trên, giữa tên trục và tên thẻ. Thẻ nằm dưới thì đi thẳng xuống.
 */
export function flyToChart(
  { beside, cardWidth, chart }: View,
  { card, chartAt, titleX, titleHalf }: CardPlace,
  { start, up, end }: { start: Spot; up: number; end: Spot },
) {
  // Điểm sát trục dọc thì bay xuống hơi lệch sang phải, để không đi qua các mốc số.
  const down = Math.max(end[0], chartAt[0] + chart.left + 24);
  if (!beside) {
    const lane = card[1] + 30;
    return createFlight([start, [start[0], lane - 20], [down, lane], end]);
  }
  const above = 25;
  const enter = card[0] + titleX - titleHalf - 28;
  const lane = card[1] + (cardWidth < 310 ? 47 : 55); // thẻ hẹp thì mốc số trên cùng nằm sát lối bay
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

// ----- Vẽ -----

export interface Home {
  id: string; // data-home và data-label
  area: number;
  plan: Plan;
  at: Spot;
  board: { lines: BoardLines; style: BoardStyle; at: Spot };
}

/** Toàn cảnh: khu nhà, thẻ đồ thị và chú giải. `homes` xếp từ căn vẽ trước tới căn vẽ sau. */
export function Neighborhood({
  sceneRef,
  view,
  fit,
  place: { card, chartAt, title, titleX, height },
  label,
  homes,
  arrow,
  ground,
  flying,
  legend,
  children,
}: {
  sceneRef: Ref<HTMLElement>;
  view: View;
  fit: HomesFit;
  place: CardPlace;
  label: string;
  homes: Home[];
  arrow?: ArrowPlace;
  ground?: ReactNode; // vẽ trên nền và bóng đổ, dưới mọi căn hộ
  flying: ReactNode; // vẽ trên thẻ, dưới mọi chữ của đồ thị
  legend: ReactNode;
  children: ReactNode; // vẽ trên đồ thị, theo tọa độ của đồ thị
}) {
  const { width, beside, cardWidth, cardHeight, chart } = view;
  return (
    <figure ref={sceneRef} className="scene">
      <svg width={width} height={height} role="img" aria-label={label}>
        <Floor width={width} height={height} scale={Math.min(0.84, fit.figure)} />
        {homes.map(({ id, area, at }) => (
          <g key={id} transform={place(at, fit.figure)}>
            <ApartmentShade area={area} />
          </g>
        ))}
        {ground}
        {homes.map(({ id, area, plan, at }) => (
          <g key={id} data-home={id} transform={place(at, fit.figure)}>
            <Apartment area={area} plan={plan} />
          </g>
        ))}
        {arrow && (
          <g transform={place(arrow.at)}>
            <Arrow length={arrow.length} down={arrow.down} />
          </g>
        )}

        <g transform={place(card)}>
          <Card width={cardWidth} height={cardHeight} />
        </g>
        {flying}
        {beside && (
          <text
            x={card[0] + titleX}
            y={card[1] + 21}
            textAnchor="middle"
            fontSize={CARD_TITLE_SIZE}
            fontWeight={700}
            fill={INK}
          >
            {title}
          </text>
        )}
        <g data-chart-width={cardWidth - 5} transform={place(chartAt)}>
          <LineAxes config={CHART} layout={chart} />
          {children}
        </g>

        {[...homes].reverse().map(({ id, board }) => (
          <g key={id} data-label={id} transform={place(board.at)}>
            <PriceBoard lines={board.lines} style={board.style} />
          </g>
        ))}
      </svg>

      <figcaption>
        <ul className="legend" aria-label="Chú giải">
          {legend}
        </ul>
      </figcaption>
    </figure>
  );
}
