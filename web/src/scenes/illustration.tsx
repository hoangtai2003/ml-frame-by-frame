/**
 * Bộ hình minh họa dùng lại được: phép chiếu nghiêng, khối hộp, cửa hàng, người, túi, nhãn.
 *
 * Mỗi hình vẽ quanh gốc tọa độ của nó, ở kích thước gốc; nơi dùng tự đặt chỗ và thu phóng.
 * Hình co theo cảnh, còn chữ trên nhãn giữ nguyên cỡ (UI-13). Màu ở đây chỉ để trang trí,
 * nên tránh các màu nhóm trong customerPlot.tsx.
 */
import { useId, type ReactNode } from "react";
import { INK, MUTED, SURFACE } from "./plot";

export const OUTLINE = {
  stroke: INK,
  strokeWidth: 2.2,
  strokeLinejoin: "round",
  strokeLinecap: "round",
} as const;

// ----- Phép chiếu nghiêng: x đi xuống bên phải, y đi xuống bên trái, z đi lên -----

const COS = 0.866;
export const project = (x: number, y: number, z = 0): [number, number] => [
  (x - y) * COS,
  (x + y) * 0.5 - z,
];

export type Corner = [x: number, y: number, z: number];

type Paint = { fill: string; outline?: number }; // outline: độ dày nét viền

export function Face({ corners, fill, outline = OUTLINE.strokeWidth }: Paint & { corners: Corner[] }) {
  const points = corners.map((corner) => project(...corner).map((v) => v.toFixed(1)).join()).join(" ");
  return <polygon points={points} fill={fill} {...OUTLINE} strokeWidth={outline} />;
}

export type Range = [from: number, to: number];

/** Mặt trước: nằm trên y cố định, chạy theo x. */
export const Front = ({ y, x, z, ...paint }: Paint & { y: number; x: Range; z: Range }) => (
  <Face
    {...paint}
    corners={[[x[0], y, z[0]], [x[1], y, z[0]], [x[1], y, z[1]], [x[0], y, z[1]]]}
  />
);

/** Mặt bên: nằm trên x cố định, chạy theo y. */
export const Side = ({ x, y, z, ...paint }: Paint & { x: number; y: Range; z: Range }) => (
  <Face
    {...paint}
    corners={[[x, y[0], z[0]], [x, y[1], z[0]], [x, y[1], z[1]], [x, y[0], z[1]]]}
  />
);

/** Khối hộp, thấy ba mặt: trước, bên, trên. */
export function Box({
  x,
  y,
  z,
  fills,
  outline,
}: {
  x: Range;
  y: Range;
  z: Range;
  fills: [string, string, string];
  outline?: number;
}) {
  return (
    <>
      <Front y={y[1]} x={x} z={z} fill={fills[0]} outline={outline} />
      <Side x={x[1]} y={y} z={z} fill={fills[1]} outline={outline} />
      <Face
        fill={fills[2]}
        outline={outline}
        corners={[[x[0], y[0], z[1]], [x[1], y[0], z[1]], [x[1], y[1], z[1]], [x[0], y[1], z[1]]]}
      />
    </>
  );
}

/** Sàn lưới nghiêng, phủ kín hình. */
export function Floor({ width, height, scale }: { width: number; height: number; scale: number }) {
  const id = useId();
  const [w, h] = [100 * COS * scale, 50 * scale];
  return (
    <>
      <pattern id={id} width={w} height={h} patternUnits="userSpaceOnUse">
        <path d={`M0 0L${w} ${h}M${w} 0L0 ${h}`} stroke="#e9dcc9" strokeWidth={1.2} />
      </pattern>
      <rect width={width} height={height} rx={8} fill="#f8f0e4" />
      <rect width={width} height={height} rx={8} fill={`url(#${id})`} />
    </>
  );
}

// ----- Cửa hàng -----

const WIDE = 190;
const DEEP = 130;
const TALL = 112;
const STRIPES = 9;
const GOODS = [
  { x: 90, height: 20, fill: "#d9573f" },
  { x: 112, height: 13, fill: "#8fae7c" },
  { x: 134, height: 24, fill: "#c79ab5" },
  { x: 154, height: 15, fill: "#f2c14e" },
];

/** Chỗ cửa hàng chiếm quanh gốc của nó, ở kích thước gốc. */
export const SHOP_BOX = { left: -141, right: 183, top: -132, corner: 170 };

/** Cửa hàng mái hiên kẻ sọc. `signSize` là cỡ chữ biển hiệu, tính ở kích thước gốc. */
export function Shop({ sign, signSize = 21 }: { sign: string; signSize?: number }) {
  const [knobX, knobY] = project(56, DEEP, 26);
  const [signX, signY] = project(95, DEEP + 6, TALL + 28);
  const board = Math.max(130, sign.length * signSize * 0.6 + 12);
  const stripe = (WIDE - 6) / STRIPES;
  const shadow = [[-25, DEEP + 45], [WIDE + 45, DEEP + 45], [WIDE + 45, -20], [-25, -20]];
  return (
    <>
      <polygon points={shadow.map(([x, y]) => project(x, y).join()).join(" ")} fill="#e2d5c1" />
      <Box x={[-10, WIDE + 10]} y={[-10, DEEP + 10]} z={[0, 8]} fills={["#cdbda4", "#bba98d", "#e9dcc6"]} />
      <Box x={[0, WIDE]} y={[0, DEEP]} z={[8, TALL]} fills={["#fbf0dc", "#e3d1b3", "#e9dcc6"]} />
      <Box
        x={[-6, WIDE + 6]}
        y={[-6, DEEP + 6]}
        z={[TALL, TALL + 12]}
        fills={["#1d2b4f", "#15203c", "#2d4070"]}
      />
      {/* Cửa ra vào, tủ kính có hàng, cửa sổ bên */}
      <Front y={DEEP} x={[18, 62]} z={[8, 74]} fill="#8a5a3a" />
      <Front y={DEEP} x={[25, 55]} z={[32, 68]} fill="#cfe6ee" />
      <circle cx={knobX} cy={knobY} r={2.6} fill="#f2c14e" {...OUTLINE} />
      <Front y={DEEP} x={[80, 174]} z={[26, 74]} fill="#cfe6ee" />
      {GOODS.map(({ x, height, fill }) => (
        <Front key={x} y={DEEP} x={[x, x + 13]} z={[28, 28 + height]} fill={fill} />
      ))}
      <Side x={WIDE} y={[34, 98]} z={[34, 78]} fill="#b9d5df" />
      <Side x={WIDE} y={[64, 68]} z={[34, 78]} fill="#fbf0dc" />
      {Array.from({ length: STRIPES }, (_, i) => {
        const [a, b] = [3 + i * stripe, 3 + (i + 1) * stripe];
        const fill = i % 2 ? "#fdf9f2" : "#d9573f";
        const edge = DEEP + 34;
        return (
          <g key={i}>
            <Face fill={fill} corners={[[a, DEEP, 100], [b, DEEP, 100], [b, edge, 80], [a, edge, 80]]} />
            <Front y={edge} x={[a, b]} z={[71, 80]} fill={fill} />
          </g>
        );
      })}
      {/* Biển hiệu nằm đúng mặt phẳng trước */}
      <Front y={DEEP + 6} x={[95 - board / 2, 95 + board / 2]}z={[TALL + 12, TALL + 44]} fill="#fdf9f2" />
      <text
        transform={`matrix(${COS} .5 0 1 ${signX} ${signY})`}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={signSize}
        fontWeight={800}
        fill={INK}
      >
        {sign}
      </text>
    </>
  );
}

// ----- Người -----

interface BagShape {
  x: number;
  y: number;
  width: number;
  height: number;
  fill: string;
}

export interface PersonLook {
  coat: string;
  sleeve: string;
  skin: string;
  hair: string;
  head: "long-hair" | "short-hair" | "cap" | "bun";
  bags: BagShape[];
  apron?: string; // màu tạp dề, cho người bán hàng
  arms?: "down" | "chin"; // chin: một tay chống cằm, tay kia đỡ khuỷu; không vẽ cùng túi
  mood?: "smile" | "unsure"; // unsure: miệng méo, một bên mày nhướng, mắt nhìn lên bên phải
}

/** Ba người khác nhau cả kiểu tóc lẫn túi, nên phân biệt được khi không nhìn ra màu. */
export const PEOPLE: PersonLook[] = [
  {
    coat: "#7b5ea7",
    sleeve: "#64498f",
    skin: "#f1c9a5",
    hair: "#2b2320",
    head: "long-hair",
    bags: [
      { x: 20, y: -36, width: 27, height: 32, fill: "#f2c14e" },
      { x: -50, y: -40, width: 29, height: 36, fill: "#d9573f" },
    ],
  },
  {
    coat: "#4a7f8c",
    sleeve: "#386672",
    skin: "#d9a27a",
    hair: "#3a2a20",
    head: "short-hair",
    bags: [{ x: 20, y: -31, width: 19, height: 22, fill: "#e9a3a0" }],
  },
  {
    coat: "#c98a2b",
    sleeve: "#a8701d",
    skin: "#f1c9a5",
    hair: "#2b2320",
    head: "cap",
    bags: [{ x: 20, y: -28, width: 13, height: 15, fill: "#d9573f" }],
  },
];

/** Chủ cửa hàng: tạp dề cùng màu mái hiên, tóc búi, không xách túi. */
export const OWNER: PersonLook = {
  coat: "#fbf0dc",
  sleeve: "#eedcb8",
  skin: "#f1c9a5",
  hair: "#7a4a2b",
  head: "bun",
  bags: [],
  apron: "#d9573f",
};

export const PERSON_HEIGHT = 104;

export const GroundShade = () => <ellipse rx={27} ry={13} fill="#cdbb9f" />;

function Bag({ x, y, width, height, fill }: BagShape) {
  return (
    <>
      <path
        d={`M${x + width * 0.28} ${y}q0 -10 ${width * 0.22} -10t${width * 0.22} 10`}
        fill="none"
        {...OUTLINE}
      />
      <rect x={x} y={y} width={width} height={height} rx={2} fill={fill} {...OUTLINE} />
    </>
  );
}

function Sleeve({ path, fill }: { path: string; fill: string }) {
  return (
    <>
      <path d={path} fill="none" stroke={INK} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
      <path d={path} fill="none" stroke={fill} strokeWidth={7.6} strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

function Apron({ fill }: { fill: string }) {
  return (
    <>
      <path d="M-9 -50L-7 -61M9 -50L7 -61" fill="none" {...OUTLINE} />
      <path d="M-9 -50H9L10 -38H16L18 -13Q0 -8 -18 -13L-16 -38H-10Z" fill={fill} {...OUTLINE} />
      <path d="M-8 -27H8V-19Q0 -16 -8 -19Z" fill="none" {...OUTLINE} strokeWidth={1.8} />
    </>
  );
}

/** Một người đứng, gốc tọa độ ở giữa hai chân. */
export function Person({ look }: { look: PersonLook }) {
  const { coat, sleeve, skin, hair, head, apron, arms = "down", mood = "smile" } = look;
  return (
    <>
      <path d="M-12 -26V-3H-2V-24M12 -26V-3H2V-24" fill="#3b4256" {...OUTLINE} />
      <path
        d="M-14 -1Q-15 -7 -7 -7H-2V-1ZM14 -1Q15 -7 7 -7H2V-1Z"
        fill={INK}
        {...OUTLINE}
      />
      {head === "long-hair" && (
        <path d="M-20 -82Q-26 -50 -17 -44H17Q26 -50 20 -82Z" fill={hair} {...OUTLINE} />
      )}
      {head === "bun" && <circle cy={-106} r={9} fill={hair} {...OUTLINE} />}
      {arms === "down" && (
        <Sleeve path="M-15 -56Q-26 -50 -24 -32M15 -56Q26 -50 24 -32" fill={sleeve} />
      )}
      <path d="M-17 -22L-15 -54Q-13 -62 0 -62Q13 -62 15 -54L17 -22Z" fill={coat} {...OUTLINE} />
      {apron && <Apron fill={apron} />}
      <circle cy={-80} r={20} fill={skin} {...OUTLINE} />
      {head === "long-hair" && (
        <path
          d="M-20 -76Q-24 -103 0 -102Q24 -103 20 -76Q16 -90 -4 -93Q-10 -84 -20 -76Z"
          fill={hair}
          {...OUTLINE}
        />
      )}
      {head === "short-hair" && (
        <path
          d="M-20 -80Q-22 -103 0 -102Q22 -103 20 -80Q14 -91 2 -90Q-12 -89 -20 -80Z"
          fill={hair}
          {...OUTLINE}
        />
      )}
      {head === "cap" && (
        <>
          <path d="M-20 -84Q-20 -104 0 -104Q20 -104 20 -84Z" fill={sleeve} {...OUTLINE} />
          <path d="M-22 -84H30" {...OUTLINE} />
        </>
      )}
      {head === "bun" && (
        <path
          d="M-20 -78Q-23 -102 0 -101Q23 -102 20 -78Q17 -89 7 -92Q-6 -86 -14 -88Q-18 -85 -20 -78Z"
          fill={hair}
          {...OUTLINE}
        />
      )}
      {mood === "smile" ? (
        <>
          <circle cx={-7} cy={-78} r={2.3} fill={INK} />
          <circle cx={7} cy={-78} r={2.3} fill={INK} />
          <path d="M-4 -71Q0 -67.5 4 -71" fill="none" {...OUTLINE} strokeWidth={1.8} />
        </>
      ) : (
        <>
          <circle cx={-4} cy={-78.5} r={2.3} fill={INK} />
          <circle cx={10} cy={-78.5} r={2.3} fill={INK} />
          <path
            d="M-8 -83.5Q-5 -85 -1 -83M7 -86Q11 -88.5 14 -85M-6 -67.5Q-3 -70.5 0 -68.5T6 -69.5"
            fill="none"
            {...OUTLINE}
            strokeWidth={1.8}
          />
        </>
      )}
      {arms === "chin" && (
        <>
          <Sleeve path="M-15 -54Q-28 -44 -21 -36Q-8 -32 10 -36" fill={sleeve} />
          <circle cx={13} cy={-36} r={4.4} fill={skin} {...OUTLINE} />
          <Sleeve path="M15 -54Q29 -46 23 -37L13 -52" fill={sleeve} />
          <circle cx={10} cy={-58} r={5} fill={skin} {...OUTLINE} />
        </>
      )}
      {look.bags.map((bag) => (
        <Bag key={bag.x} {...bag} />
      ))}
    </>
  );
}

// ----- Thẻ, nhãn và mũi tên -----

/** Thẻ nền sáng viền đậm, mép dưới dày hơn. Kích thước tính cả viền. */
export function Card({
  width,
  height,
  radius = 14,
  children,
}: {
  width: number;
  height: number;
  radius?: number;
  children?: ReactNode;
}) {
  const inner = { x: 1.1, width: width - 2.2, height: height - 5.2, rx: radius };
  return (
    <>
      <rect {...inner} y={4.1} fill={INK} {...OUTLINE} />
      <rect {...inner} y={1.1} fill={SURFACE} {...OUTLINE} />
      {children}
    </>
  );
}

export const CLOUD_BULGE = 9; // các múi phồng ra khỏi khung bên trong bấy nhiêu px
const CLOUD_FILL = "#dcebee";

/** Đám mây ý nghĩ, mép là các múi to nhỏ xen kẽ. Kích thước tính cả múi và mép dưới dày. */
export function ThoughtCloud({ width, height }: { width: number; height: number }) {
  const cut = 30; // góc vát của khung bên trong, để mỗi góc là một múi to
  const [left, right] = [CLOUD_BULGE + 1, width - CLOUD_BULGE - 1];
  const [top, bottom] = [CLOUD_BULGE + 1, height - CLOUD_BULGE - 5];
  const corners = [
    [left + cut, top], [right - cut, top], [right, top + cut], [right, bottom - cut],
    [right - cut, bottom], [left + cut, bottom], [left, bottom - cut], [left, top + cut],
  ];
  const path = corners.map(([x, y], i) => {
    const [nextX, nextY] = corners[(i + 1) % corners.length];
    const length = Math.hypot(nextX - x, nextY - y);
    const isCorner = i % 2 === 1;
    const bulge = isCorner ? CLOUD_BULGE * 1.6 : CLOUD_BULGE;
    // Cạnh có số múi lẻ, bắt đầu và kết thúc bằng múi to.
    const count = isCorner ? 1 : 2 * Math.max(1, Math.round(length / 150)) + 1;
    const share = (j: number) => (j % 2 ? 0.7 : 1);
    const total = (count + 1) / 2 + ((count - 1) / 2) * 0.7;
    let u = 0;
    const lobes = Array.from({ length: count }, (_, j) => {
      const part = share(j) / total;
      u += part;
      const radius = ((part * length) ** 2 / 4 + bulge ** 2) / (2 * bulge);
      const end = [x + (nextX - x) * u, y + (nextY - y) * u];
      return `A${radius.toFixed(1)} ${radius.toFixed(1)} 0 0 1 ${end.map((v) => v.toFixed(1)).join(" ")}`;
    });
    return (i === 0 ? `M${x} ${y}` : "") + lobes.join("");
  });
  const d = `${path.join("")}Z`;
  return (
    <>
      <path d={d} transform="translate(0 4)" fill={INK} {...OUTLINE} />
      <path d={d} fill={CLOUD_FILL} {...OUTLINE} />
    </>
  );
}

/** Bong bóng nhỏ nối đầu người với đám mây ý nghĩ. */
export const ThoughtDot = ({ radius }: { radius: number }) => (
  <circle r={radius} fill={CLOUD_FILL} {...OUTLINE} />
);

/** Dấu "?" vẽ tay, cao 34 px ở kích thước gốc, gốc tọa độ ở chân dấu. */
export function QuestionMark() {
  const shape = "M-9 -24Q-9 -33 1 -33Q11 -33 11 -24Q11 -18 4 -15Q1 -13.500 1 -9M1 -1.500V-1";
  return (
    <g data-mark="question" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={shape} stroke={INK} strokeWidth={9.5} />
      <path d={shape} stroke="#f2c14e" strokeWidth={5} />
    </g>
  );
}

export interface PillStyle {
  fontSize: number;
  tight?: boolean; // bớt lề, cho hình hẹp
}

/** Kích thước nhãn hai dòng. Font của trang có mọi chữ rộng bằng nhau, 0,6 lần cỡ chữ. */
export function pillSize(lines: [string, string], { fontSize, tight }: PillStyle) {
  const chars = Math.max(...lines.map((line) => line.length));
  return {
    width: Math.ceil(chars * fontSize * 0.6) + (tight ? 14 : 18),
    height: tight ? 2 * fontSize + 17 : 45,
    // Đường chân chữ của hai dòng; khung chữ cao 1,32 lần cỡ chữ nên hai dòng không chạm nhau.
    baselines: tight ? [fontSize + 3, 2 * fontSize + 7] : [17, 34],
  };
}

/** Nhãn viên thuốc, gốc tọa độ ở giữa cạnh trên. */
export function Pill({ lines, style }: { lines: [string, string]; style: PillStyle }) {
  const { fontSize } = style;
  const { width, height, baselines } = pillSize(lines, style);
  return (
    <g transform={`translate(${-width / 2} 0)`} textAnchor="middle" fontSize={fontSize}>
      <Card width={width} height={height} radius={13}>
        <text x={width / 2} y={baselines[0]} fontWeight={700} fill={INK}>
          {lines[0]}
        </text>
        <text x={width / 2} y={baselines[1]} fill={MUTED}>
          {lines[1]}
        </text>
      </Card>
    </g>
  );
}

/** Mũi tên đậm từ gốc tọa độ, dài `length`, chỉ sang phải hoặc xuống dưới. */
export function Arrow({ length, down = false }: { length: number; down?: boolean }) {
  return (
    <path
      transform={down ? "rotate(90)" : undefined}
      d={`M0 -2.5H${length - 17}V-10L${length} 0L${length - 17} 10V2.5H0Z`}
      fill={INK}
    />
  );
}
