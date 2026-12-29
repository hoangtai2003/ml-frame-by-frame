/**
 * Cảnh mở đầu của K-means: ba khách trước cửa hàng lần lượt hóa thành điểm trên đồ thị, rồi
 * mọi khách còn lại hiện ra (KM-14, KM-15). Đồ thị dùng chung tỉ lệ với cảnh `scatter` (KM-09).
 *
 * Người và cửa hàng đứng nguyên ở mọi khung; vật chuyển động là bản sao của người.
 */
import { useMemo } from "react";
import { UNASSIGNED } from "../algorithms/kmeans";
import type { SceneModule } from "../types";
import {
  createLayout,
  CustomerAxes,
  CustomerMark,
  CustomerTitle,
  DATASET,
  POINTS_ONLY,
  pointsOnlyMetrics,
  SPEND,
  VISITS,
} from "./customerPlot";
import {
  Arrow,
  Card,
  Floor,
  GroundShade,
  PEOPLE,
  Person,
  PERSON_HEIGHT,
  Pill,
  pillSize,
  type PillStyle,
  Shop,
  SHOP_BOX,
} from "./illustration";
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
import { clamp01, INK, LegendItem, mix, place, type Spot } from "./plot";
import { useSceneSize } from "./useSceneSize";

export interface ShopConfig {
  dataset: "customers";
  people: Named[]; // đúng ba khách, theo thứ tự hóa thành điểm
}

// ----- Cấu hình và khung -----

function fail(message: string): never {
  throw new Error(`Cấu hình cảnh cửa hàng sai: ${message}`);
}

function parseConfig(raw: unknown): ShopConfig {
  if (typeof raw !== "object" || raw === null) fail("phải là một đối tượng.");
  const { dataset, people } = raw as Partial<ShopConfig>;
  if (dataset !== DATASET.id) fail(`dataset phải là "${DATASET.id}".`);
  checkNamed(people, {
    key: "people",
    noun: "khách",
    count: PEOPLE.length,
    total: DATASET.points.length,
    fail,
  });
  return raw as ShopConfig;
}

const number = new Intl.NumberFormat("vi-VN");

// ----- Bố cục, tính bằng px -----

const MIN_WIDTH_BESIDE = 620;
const CARD_TITLE = "Mỗi khách là một điểm";
const CARD_TITLE_SIZE = 14;
const ARROW_LENGTH = 50;

/**
 * Khi xếp dọc, cả cảnh phải thấp để hình tự phát trong tầm nhìn, không cần cuộn: 477 px ở cửa sổ
 * 390x844 và 587 px ở 1024x768. Vì vậy cửa hàng nhỏ lại và thẻ không có tên (trùng tên bước).
 */
function createStage(config: ShopConfig, width: number, narrow: boolean) {
  const beside = width >= MIN_WIDTH_BESIDE;
  const roomy = clamp01((width - 332) / (410 - 332)); // khi xếp dọc: 0 trên điện thoại, 1 từ 410 px
  const cardWidth = beside
    ? Math.min(380, Math.max(284, Math.round(width * 0.4))) // hẹp hơn thì tên trục dọc chạm tên thẻ
    : Math.round(mix(290, 325, roomy)); // hẹp hơn thì tên trục dọc dài hơn thẻ
  const cardHead = beside ? 28 : 8; // từ mép thẻ tới hình đồ thị
  const chart = createLayout(POINTS_ONLY, cardWidth - 5, narrow ? 4 : 5);
  const cardHeight = chart.height + cardHead + (beside ? 6 : 2);

  // Hình minh họa: cửa hàng ở sau, A bên trái, C bên phải, B ở giữa và gần mắt nhất.
  const area = beside ? Math.min(width - cardWidth - 8, 580) : Math.min(width, 460);
  const areaLeft = beside ? (width - area - cardWidth - 8) / 2 : (width - area) / 2;
  const fontSize = area < 400 ? 12 : 13;
  const oneLine = area >= 470; // đủ chỗ để ghi cả hai số trên một dòng
  const shopScale = beside ? Math.min(0.84, Math.max(0.56, area / 610)) : mix(0.45, 0.62, roomy);
  const personScale = beside
    ? Math.min(0.88, 0.72 + Math.max(0, area - 302) / 1200)
    : mix(0.6, 0.74, roomy);

  // Người đang bay cao 33 đến 36 px: còn nhận ra tóc, áo và túi mà vẫn lọt giữa các chữ của đồ thị.
  const flyingScale = beside && cardWidth < 300 ? 0.32 : 0.35;

  const labels = config.people.map(({ index, name }): [string, string] => {
    const [count, amount] = DATASET.points[index].map((value) => number.format(value));
    const visits = `${count} ${VISITS.unit}`;
    const spend = `${amount} nghìn/${VISITS.unit}`;
    return oneLine ? [`Khách ${name}`, `${visits} · ${spend}`] : [`Khách ${name}: ${visits}`, spend];
  });
  const pillStyle: PillStyle = { fontSize, tight: !beside };
  const pills = labels.map((label) => pillSize(label, pillStyle));
  const pillHeight = pills[0].height;
  const pillGap = beside ? 12 : 8; // từ chân người tới nhãn
  const edge = beside ? 4 : 2;

  const middle = areaLeft + area / 2;
  const shop: Spot = [
    middle - ((SHOP_BOX.left + SHOP_BOX.right) / 2) * shopScale,
    2 * edge - SHOP_BOX.top * shopScale,
  ];
  // Nhãn của B nằm dưới hai nhãn kia một bậc, vì ba nhãn không đủ chỗ trên một hàng. Khi xếp dọc
  // thì A và C đứng ngang hai bên cửa hàng, B đứng trước cửa.
  const feetB = beside
    ? shop[1] + (SHOP_BOX.corner + 6) * shopScale + PERSON_HEIGHT * personScale
    : shop[1] + 92 * shopScale + pillHeight + 4;
  const feetA = feetB - pillHeight - (beside ? 10 : 4);
  const feet: Spot[] = [
    [areaLeft + edge + pills[0].width / 2, feetA],
    [middle, feetB],
    [areaLeft + area - edge - pills[2].width / 2, feetA - (beside ? 24 : 0)],
  ];
  const sceneHeight = feetB + pillGap + pillHeight + (beside ? 8 : 4);

  const card: Spot = beside
    ? [areaLeft + area + 4, Math.max(8, (sceneHeight - cardHeight) / 2)]
    : [(width - cardWidth) / 2, sceneHeight];
  const chartAt: Spot = [card[0] + 3, card[1] + cardHead];
  const height = beside
    ? Math.max(sceneHeight, cardHeight + 16)
    : card[1] + cardHeight + 3;

  const titleX = (chart.left + chart.right) / 2 + 3;
  const arrowUnderC = feet[2][1] + pillGap + pillHeight + 7;

  /**
   * Đường bay của từng người, đi vòng qua chữ của đồ thị. Thẻ nằm cạnh thì vào từ mép trên, giữa
   * tên trục và tên thẻ. Thẻ nằm dưới thì đi thẳng xuống, sau nhãn của chính người đó.
   */
  const flights = config.people.map(({ index }, order) => {
    const [px, py] = chart.points[index];
    const end: Spot = [chartAt[0] + chart.x(px), chartAt[1] + chart.y(py)];
    const start: Spot = [feet[order][0], feet[order][1] - (PERSON_HEIGHT / 2) * personScale];
    if (beside) {
      const lane = card[1] + 45;
      const above = Math.max(20, card[1] - 8);
      return createFlight([
        start,
        // A và B đi ngang mặt tiền, dưới biển hiệu và trên nhãn của C.
        ...(order < 2 ? [[middle, feet[2][1] - 46] as Spot] : []),
        [card[0] - 40, above],
        [card[0] + 57, above],
        [card[0] + 57, lane],
        [end[0], lane],
        end,
      ]);
    }
    const lane = card[1] + 24;
    // A vào thẻ ở khe giữa tên trục và mốc số trên cùng.
    return start[0] < chartAt[0] + chart.left
      ? createFlight([
          start,
          [start[0], card[1] - 18],
          [card[0] + 48, card[1] - 14],
          [card[0] + 48, lane],
          [end[0], lane],
          end,
        ])
      : createFlight([start, [start[0], lane], [end[0], lane], end]);
  });

  const arrow = beside
    ? { at: [card[0] - ARROW_LENGTH - 6, shop[1] + 30 * shopScale] as Spot, length: ARROW_LENGTH, down: false }
    : { at: [feet[2][0], arrowUnderC] as Spot, length: card[1] - arrowUnderC - 3, down: true };

  return {
    beside, height, shop, shopScale, personScale, flyingScale, feet, labels, pillStyle, pillGap,
    card, cardWidth, cardHeight, titleX, chart, chartAt, flights, arrow,
  };
}

// ----- Vẽ -----

const Scene: SceneModule<ShopConfig, LandingFrame>["Scene"] = ({ config, from, to, t }) => {
  const { ref, width, narrow } = useSceneSize<HTMLElement>();
  const stage = useMemo(() => createStage(config, width, narrow), [config, width, narrow]);
  const { chart, chartAt, feet, labels, personScale, shopScale, card, cardWidth, arrow } = stage;
  const { people } = config;
  const dots = useMemo(
    () => chart.points.map(([px, py]): Spot => [chart.x(px), chart.y(py)]),
    [chart],
  );
  const letters = useMemo(() => letterSpots(dots, people, chart), [dots, people, chart]);

  const described = people
    .map(({ index, name }) => {
      const [count, amount] = DATASET.points[index].map((value) => number.format(value));
      return `khách ${name} mua ${count} ${VISITS.unit}, trung bình ${amount} ${SPEND.unit} mỗi ${VISITS.unit}`;
    })
    .join("; ");

  return (
    <figure ref={ref} className="scene">
      <svg
        width={width}
        height={stage.height}
        role="img"
        aria-label={
          `Trước cửa hàng có ba khách: ${described}. Bên ${stage.beside ? "cạnh" : "dưới"} là đồ thị ` +
          `theo số lần mua và số tiền trung bình mỗi lần, mỗi khách thành một điểm.`
        }
      >
        <Floor width={width} height={stage.height} scale={shopScale} />

        <g data-shop="" transform={place(stage.shop, shopScale)}>
          <Shop sign="CỬA HÀNG" signSize={Math.max(21, 12.4 / shopScale)} />
        </g>
        <g transform={place(arrow.at)}>
          <Arrow length={arrow.length} down={arrow.down} />
        </g>
        {people.map(({ name }, order) => (
          <g key={name} data-person={name} transform={place(feet[order], personScale)}>
            <GroundShade />
            <Person look={PEOPLE[order]} />
          </g>
        ))}

        <g transform={place(card)}>
          <Card width={cardWidth} height={stage.cardHeight} />
        </g>

        {people.map(({ name }, order) => (
          <FlyingCopy
            key={name}
            name={name}
            order={order}
            from={from}
            to={to}
            t={t}
            flight={stage.flights[order]}
            scale={[personScale, stage.flyingScale]}
            center={[0, PERSON_HEIGHT / 2]}
            draw={() => <Person look={PEOPLE[order]} />}
            mark={(opacity) => <CustomerMark label={UNASSIGNED} opacity={opacity} />}
          />
        ))}

        {stage.beside && (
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
        <g data-chart-width={cardWidth - 5} transform={place(chartAt)}>
          <CustomerAxes layout={chart} />
          <LandingPoints
            from={from}
            to={to}
            t={t}
            dots={dots}
            named={people}
            letters={letters}
            left={chart.left}
            right={chart.right}
            point={(index) => (
              <>
                <CustomerTitle index={index} />
                <CustomerMark label={UNASSIGNED} opacity={1} />
              </>
            )}
          />
        </g>

        {people.map(({ name }, order) => (
          <g
            key={name}
            data-label={name}
            transform={place([feet[order][0], feet[order][1] + stage.pillGap])}
          >
            <Pill lines={labels[order]} style={stage.pillStyle} />
          </g>
        ))}
      </svg>

      <figcaption>
        <ul className="legend" aria-label="Chú giải">
          <LegendItem text="Khách">
            <CustomerMark label={UNASSIGNED} opacity={1} />
          </LegendItem>
          <LegendItem text={`Khách ${people.map((p) => p.name).join(", ")} trong hình`}>
            <g transform="translate(-8 5)">
              <CustomerMark label={UNASSIGNED} opacity={1} />
              <NamedMark name={people[0].name} offset={[16, -8]} />
            </g>
          </LegendItem>
        </ul>
      </figcaption>
    </figure>
  );
};

export const shopScene: SceneModule<ShopConfig, LandingFrame> = {
  parseConfig,
  buildFrames: ({ people }) => buildLandingFrames(people.length),
  roundOf: () => 0,
  metrics: pointsOnlyMetrics,
  Scene,
};
