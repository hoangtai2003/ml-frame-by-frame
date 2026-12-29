/**
 * Chủ cửa hàng phân vân giữa hai cách khoanh tay trên cùng 60 khách (KM-16). Hai thẻ đồ thị nằm
 * trong một đám mây ý nghĩ; khi phát, vòng khoanh của cách 1 được vẽ trước, rồi tới cách 2.
 *
 * Các vòng do bài học đặt sẵn, không phải kết quả của thuật toán, nên không mang màu nhóm.
 */
import { useMemo } from "react";
import { fitScaling, toScaled, UNASSIGNED } from "../algorithms/kmeans";
import type { SceneModule } from "../types";
import {
  createLayout,
  CustomerAxes,
  CustomerMark,
  CustomerTitle,
  DATASET,
  POINTS_ONLY,
  pointsOnlyMetrics,
  smooth,
  VISITS,
  type CustomerLayout,
} from "./customerPlot";
import {
  Card,
  CLOUD_BULGE,
  Floor,
  GroundShade,
  OWNER,
  Person,
  type PersonLook,
  QuestionMark,
  Shop,
  SHOP_BOX,
  ThoughtCloud,
  ThoughtDot,
} from "./illustration";
import { clamp01, INK, LegendItem, mix, place, type Spot } from "./plot";
import { useSceneSize } from "./useSceneSize";

/** Vòng khoanh hình bầu dục, tính theo đơn vị gốc: số lần mua và nghìn đồng. */
export interface Loop {
  center: [number, number];
  radius: [number, number];
  tilt?: number; // độ, xoay theo chiều kim đồng hồ trên hình
}

export interface OwnerConfig {
  dataset: "customers";
  ways: { name: string; loops: Loop[] }[]; // đúng hai cách: cách 1 hai vòng, cách 2 ba vòng
}

export interface OwnerFrame {
  drawn: number; // số cách đã khoanh xong
}

// ----- Vòng khoanh, tính theo đơn vị tính toán -----

const SCALING = fitScaling(DATASET.points);
const POINTS = DATASET.points.map((point) => toScaled(point, SCALING));

const TURN = 2 * Math.PI;
const OVERLAP = 0.4; // nét bút đi quá chỗ bắt đầu một đoạn, tính bằng radian
const STEPS = 90;

/** Các điểm trên nét bút, từ đầu nét tới phần `u`. Nét hơi lệch khỏi bầu dục cho giống vẽ tay. */
function penStroke({ center, radius, tilt = 0 }: Loop, u = 1): number[][] {
  const [cx, cy] = toScaled(center, SCALING);
  const [a, b] = radius.map((r, d) => r / SCALING.std[d]);
  const [cos, sin] = [Math.cos((tilt * Math.PI) / 180), Math.sin((tilt * Math.PI) / 180)];
  const count = Math.max(1, Math.ceil(u * STEPS));
  return Array.from({ length: count + 1 }, (_, i) => {
    const turned = (TURN + OVERLAP) * u * (i / count);
    const angle = -1.1 - turned; // từ phía trên bên phải, ngược chiều kim đồng hồ
    const wobble = 1.02 - 0.03 * (turned / TURN) + 0.01 * Math.sin(3 * angle);
    const [x, y] = [a * wobble * Math.cos(angle), b * wobble * Math.sin(angle)];
    return [cx + x * cos - y * sin, cy - (x * sin + y * cos)];
  });
}

/** Số thứ tự các khách nằm trong vòng, xét trên chính nét được vẽ. */
function membersOf(loop: Loop): number[] {
  const outline = penStroke(loop, TURN / (TURN + OVERLAP));
  const inside = ([px, py]: number[]) =>
    outline.reduce((odd, [x1, y1], i) => {
      const [x2, y2] = outline[(i + 1) % outline.length];
      const crosses = y1 > py !== y2 > py && px < x1 + ((py - y1) / (y2 - y1)) * (x2 - x1);
      return crosses ? !odd : odd;
    }, false);
  return POINTS.flatMap((point, index) => (inside(point) ? [index] : []));
}

// ----- Cấu hình và khung -----

function fail(message: string): never {
  throw new Error(`Cấu hình cảnh chủ cửa hàng sai: ${message}`);
}

const MAX_NAME = 20; // dài hơn thì tên không vừa thẻ hẹp nhất
const isPair = (value: unknown): value is [number, number] =>
  Array.isArray(value) && value.length === 2 && value.every(Number.isFinite);

function parseConfig(raw: unknown): OwnerConfig {
  if (typeof raw !== "object" || raw === null) fail("phải là một đối tượng.");
  const { dataset, ways } = raw as Partial<OwnerConfig>;
  if (dataset !== DATASET.id) fail(`dataset phải là "${DATASET.id}".`);
  if (!Array.isArray(ways) || ways.length !== 2) fail("ways phải có đúng hai cách.");

  ways.forEach((way, i) => {
    const which = `cách ${i + 1}`;
    if (typeof way?.name !== "string" || !way.name.trim() || way.name.length > MAX_NAME) {
      fail(`name của ${which} phải là chữ, dài tối đa ${MAX_NAME} ký tự.`);
    }
    if (!Array.isArray(way.loops) || way.loops.length !== i + 2) {
      fail(`${which} phải có đúng ${i + 2} vòng.`);
    }
    way.loops.forEach((loop, j) => {
      if (!isPair(loop?.center)) fail(`center của vòng ${j + 1}, ${which} phải là hai số.`);
      if (!isPair(loop.radius) || loop.radius.some((r) => r <= 0)) {
        fail(`radius của vòng ${j + 1}, ${which} phải là hai số dương.`);
      }
      if (loop.tilt !== undefined && !Number.isFinite(loop.tilt)) {
        fail(`tilt của vòng ${j + 1}, ${which} phải là một số.`);
      }
    });
    const members = way.loops.map(membersOf);
    DATASET.points.forEach((point, index) => {
      const count = members.filter((list) => list.includes(index)).length;
      if (count === 0) fail(`khách [${point.join(", ")}] nằm ngoài mọi vòng của ${which}.`);
      if (count > 1) fail(`khách [${point.join(", ")}] nằm trong ${count} vòng của ${which}.`);
    });
  });
  return raw as OwnerConfig;
}

const buildFrames = ({ ways }: OwnerConfig): OwnerFrame[] =>
  Array.from({ length: ways.length + 1 }, (_, drawn) => ({ drawn }));

// ----- Bố cục, tính bằng px -----

const MIN_WIDTH_BESIDE = 620; // từ bề rộng này chủ cửa hàng đứng bên trái đám mây
const MIN_WIDTH_PAIR = 380; // hẹp hơn nữa thì hai thẻ xếp dọc
const MAX_CARD = 480;
const CARD_HEAD = 28; // từ mép thẻ tới hình đồ thị
const CARD_GAP = 8;
const THINKING: PersonLook = { ...OWNER, arms: "chin", mood: "unsure" };

function createStage(width: number, narrow: boolean) {
  const beside = width >= MIN_WIDTH_BESIDE;
  const columns = width >= MIN_WIDTH_PAIR ? 2 : 1;
  const edge = beside ? 6 : 2;
  const pad = CLOUD_BULGE + (beside ? 6 : 2); // từ mép đám mây tới thẻ
  const frame = 2 * pad + (columns - 1) * CARD_GAP;

  // Đồ thị là phần học, nên chủ cửa hàng chỉ lấy vừa đủ chỗ.
  const aside = beside ? Math.min(262, Math.max(150, width * 0.222)) : 0;
  const cardWidth = Math.min(MAX_CARD, Math.floor((width - aside - 2 * edge - frame) / columns));
  const chart = createLayout(POINTS_ONLY, cardWidth - 5, narrow ? 4 : 5, true);
  const cardHeight = chart.height + CARD_HEAD;
  const cloudWidth = columns * cardWidth + frame;
  const rows = 2 / columns;
  const cloudHeight = rows * cardHeight + (rows - 1) * CARD_GAP + 2 * pad + 4;

  const left = (width - aside - cloudWidth) / 2;
  const shopScale = beside ? aside / 300 : columns === 2 ? 0.58 : 0.46;
  const ownerScale = beside ? aside / 158 : 1.1;
  const sceneHeight = beside
    ? Math.max(cloudHeight + 2 * edge, aside * 2.06)
    : cloudHeight + edge + 188;

  const cloud: Spot = beside
    ? [left + aside, (sceneHeight - cloudHeight) / 2]
    : [left, edge];
  const cards = [0, 1].map((i): Spot => [
    cloud[0] + pad + (columns === 2 ? i * (cardWidth + CARD_GAP) : 0),
    cloud[1] + pad + (columns === 2 ? 0 : i * (cardHeight + CARD_GAP)),
  ]);

  const shop: Spot = beside
    ? [left + 4 - SHOP_BOX.left * shopScale, 8 - SHOP_BOX.top * shopScale]
    : [width * 0.68, sceneHeight - 6 - SHOP_BOX.corner * shopScale];
  const owner: Spot = beside
    ? [left + aside * 0.44, sceneHeight - 16 * ownerScale]
    : [width * (columns === 2 ? 0.36 : 0.26), sceneHeight - 14 * ownerScale];

  return {
    beside, height: sceneHeight, chart, cards, cardWidth, cardHeight,
    cloud, cloudWidth, cloudHeight, shop, shopScale, owner, ownerScale,
    markScale: Math.min(1.2, Math.max(0.66, (chart.right - chart.left) / 240)),
    trail: createTrail(owner, ownerScale, cloud, cloudHeight, beside),
  };
}

/** Ba bong bóng lớn dần từ đầu chủ cửa hàng tới đám mây. */
function createTrail([x, y]: Spot, scale: number, cloud: Spot, cloudHeight: number, beside: boolean) {
  const head: Spot = [x + 24 * scale, y - 92 * scale];
  const end: Spot = beside ? [cloud[0] - 6, y - 128 * scale] : [x + 62, cloud[1] + cloudHeight + 6];
  return [0.12, 0.45, 0.88].map((u, i) => ({
    at: [mix(head[0], end[0], u), mix(head[1], end[1], u ** 1.3)] as Spot,
    radius: [3.5, 5.5, 8.5][i] * scale,
  }));
}

// ----- Vẽ -----

function LoopStroke({ loop, u, chart }: { loop: Loop; u: number; chart: CustomerLayout }) {
  const path = penStroke(loop, u)
    .map(([x, y]) => `${chart.x(x).toFixed(1)} ${chart.y(y).toFixed(1)}`)
    .join("L");
  return (
    <path
      data-loop=""
      data-mark="loop"
      d={`M${path}`}
      fill="none"
      stroke={INK}
      strokeWidth={Math.min(3.6, Math.max(2.3, (chart.right - chart.left) / 80))}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

const Scene: SceneModule<OwnerConfig, OwnerFrame>["Scene"] = ({ config, from, to, t }) => {
  const { ref, width, narrow } = useSceneSize<HTMLElement>();
  const stage = useMemo(() => createStage(width, narrow), [width, narrow]);
  const { chart, cards, cardWidth, shopScale } = stage;
  const { ways } = config;

  /** Phần đã vẽ của một vòng. Các vòng của một cách được vẽ lần lượt trong cùng một cặp khung. */
  const drawnPart = (way: number, loop: number) => {
    const progress = mix(from.drawn > way ? 1 : 0, to.drawn > way ? 1 : 0, t);
    return smooth(clamp01(progress * ways[way].loops.length - loop));
  };

  const described = useMemo(
    () =>
      ways
        .map(({ name, loops }) => {
          const counts = loops.map((loop) => `${membersOf(loop).length} khách`);
          const last = counts.pop();
          return `${name}, khoanh ${loops.length} vòng, có ${counts.join(", ")} và ${last}`;
        })
        .join(". "),
    [ways],
  );

  return (
    <figure ref={ref} className="scene">
      <svg
        width={width}
        height={stage.height}
        role="img"
        aria-label={
          `Chủ cửa hàng đang phân vân giữa hai cách chia cùng ${POINTS.length} khách, trên đồ thị theo ` +
          `số lần mua và số tiền trung bình mỗi ${VISITS.unit}. ${described}.`
        }
      >
        <Floor width={width} height={stage.height} scale={shopScale} />
        <g data-shop="" transform={place(stage.shop, shopScale)}>
          <Shop sign="CỬA HÀNG" signSize={Math.max(21, 12.4 / shopScale)} />
        </g>

        <g transform={place(stage.cloud)}>
          <ThoughtCloud width={stage.cloudWidth} height={stage.cloudHeight} />
        </g>
        {stage.trail.map(({ at, radius }) => (
          <g key={radius} transform={place(at)}>
            <ThoughtDot radius={radius} />
          </g>
        ))}

        <g data-owner="" transform={place(stage.owner, stage.ownerScale)}>
          <GroundShade />
          <Person look={THINKING} />
          <g transform="translate(-26 -108) rotate(-12)">
            <QuestionMark />
          </g>
        </g>

        {ways.map(({ name, loops }, way) => (
          <g key={way} data-way={way + 1} transform={place(cards[way])}>
            <Card width={cardWidth} height={stage.cardHeight} />
            <text
              x={cardWidth / 2}
              y={21}
              textAnchor="middle"
              fontSize={14}
              fontWeight={700}
              fill={INK}
            >
              {name}
            </text>
            <g data-chart-width={cardWidth - 5} transform={place([3, CARD_HEAD - 4])}>
              <CustomerAxes layout={chart} />
              {/* Vòng nằm dưới điểm, nên không bao giờ che khách nào. */}
              {loops.map((loop, i) => {
                const u = drawnPart(way, i);
                // Bỏ qua phần quá ngắn, vì nó chỉ hiện thành một chấm lạ trên đồ thị.
                return u > 0.002 && <LoopStroke key={i} loop={loop} u={u} chart={chart} />;
              })}
              {chart.points.map(([px, py], index) => (
                <g key={index} data-point="" transform={place([chart.x(px), chart.y(py)], stage.markScale)}>
                  <CustomerTitle index={index} />
                  <CustomerMark label={UNASSIGNED} opacity={1} />
                </g>
              ))}
            </g>
          </g>
        ))}
      </svg>

      <figcaption>
        <ul className="legend" aria-label="Chú giải">
          <LegendItem text="Khách">
            <CustomerMark label={UNASSIGNED} opacity={1} />
          </LegendItem>
          <LegendItem text="Nhóm khoanh bằng tay">
            <path
              data-mark="loop"
              d="M6 -9C-6 -13 -15 -6 -14 1C-13 9 -2 11 6 9C14 7 16 -1 12 -6C10 -9 5 -11 -1 -10"
              fill="none"
              stroke={INK}
              strokeWidth={2.6}
              strokeLinecap="round"
            />
          </LegendItem>
          <LegendItem text="Chủ đang phân vân">
            <g transform="translate(-1 11) scale(.68)">
              <QuestionMark />
            </g>
          </LegendItem>
        </ul>
      </figcaption>
    </figure>
  );
};

export const ownerScene: SceneModule<OwnerConfig, OwnerFrame> = {
  parseConfig,
  buildFrames,
  roundOf: () => 0,
  metrics: pointsOnlyMetrics,
  Scene,
};
