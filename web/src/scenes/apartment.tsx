/**
 * Căn hộ cắt nóc và bảng giá, dùng cho mọi cảnh có căn hộ.
 *
 * Căn hộ vẽ từ số m²: sàn luôn cùng một dáng nên diện tích trên hình tỉ lệ đúng với m² (LR-19).
 * Tường và đồ đạc tính bằng mét, nên mọi căn cùng một tỉ lệ; căn rộng hơn thì bày nhiều hơn.
 * Gốc tọa độ ở góc trong cùng của sàn. Màu chỉ để trang trí, tránh các màu có nghĩa trong linePlot.
 */
import { memo, type ReactNode } from "react";
import { Box, Face, Front, OUTLINE, project, Side, type Corner, type Range } from "./illustration";
import { INK, MUTED, SURFACE } from "./plot";

export const METER = 20; // px mỗi mét ở kích thước gốc
export const WALL = 2; // m, tường cắt thấp để thấy đồ đạc bên trong
const RIM = 0.22; // bề dày tường, nằm ngoài sàn
const SLAB = 0.4;
const SHAPE = 1.3; // dài gấp mấy lần rộng, như nhau ở mọi căn
const FINE = 1.3; // nét viền của đồ đạc, mảnh hơn nét viền của tường

/**
 * Cách bày đồ. Mỗi kiểu có tường màu riêng để dễ nhận ra. Các kiểu "two-room-…" cùng cách chia phòng
 * với "two-room", dùng khi nhiều căn rộng gần bằng nhau đứng cạnh nhau.
 */
export type Plan =
  | "studio"
  | "two-room"
  | "two-room-mint"
  | "two-room-blue"
  | "two-room-lilac"
  | "family";
export const planFor = (area: number): Plan =>
  area < 45 ? "studio" : area < 85 ? "two-room" : "family";

/** Kích thước sàn theo mét: `wide` chạy xuống bên phải, `deep` chạy xuống bên trái. */
export const floorSize = (area: number) => ({
  wide: Math.sqrt(area * SHAPE),
  deep: Math.sqrt(area / SHAPE),
});

/** Chỗ căn hộ chiếm quanh gốc của nó, tính bằng mét trên hình. */
export function apartmentBox(area: number) {
  const { wide, deep } = floorSize(area);
  return {
    left: project(0, deep + RIM)[0] - 0.05,
    right: project(wide + RIM, 0)[0] + 0.05,
    top: -WALL - RIM,
    front: project(wide + RIM, deep + RIM), // góc gần mắt nhất
    bottom: project(wide + RIM, deep + RIM)[1] + SLAB + 0.05,
    center: project(wide / 2, deep / 2, WALL * 0.4),
  };
}

// ----- Hình khối theo mét -----

/** Pha màu với trắng (amount dương) hoặc đen (âm). */
function tone(hex: string, amount: number) {
  const target = amount > 0 ? 255 : 0;
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `#${channels
    .map((v) => Math.round(v + (target - v) * Math.abs(amount)).toString(16).padStart(2, "0"))
    .join("")}`;
}
const px = ([a, b]: Range): Range => [a * METER, b * METER];
const spot = (x: number, y: number, z = 0) => project(x * METER, y * METER, z * METER);
const flat = (x: Range, y: Range, z = 0): Corner[] =>
  [[x[0], y[0], z], [x[1], y[0], z], [x[1], y[1], z], [x[0], y[1], z]].map(
    (corner) => corner.map((v) => v * METER) as Corner,
  );

type Volume = { x: Range; y: Range; z: Range; fill: string; top?: string; outline?: number };

const Block = ({ x, y, z, fill, top, outline = FINE }: Volume) => (
  <Box
    x={px(x)}
    y={px(y)}
    z={px(z)}
    fills={[fill, tone(fill, -0.16), top ?? tone(fill, 0.28)]}
    outline={outline}
  />
);
const Flat = ({ x, y, z, fill, outline = FINE }: { x: Range; y: Range; z?: number; fill: string; outline?: number }) => (
  <Face corners={flat(x, y, z)} fill={fill} outline={outline} />
);
/** Tấm phẳng trên tường sau bên phải (y = 0) và tường sau bên trái (x = 0). */
const OnRight = ({ x, z, fill, y = 0 }: { x: Range; z: Range; fill: string; y?: number }) => (
  <Front y={y * METER} x={px(x)} z={px(z)} fill={fill} outline={FINE} />
);
const OnLeft = ({ y, z, fill, x = 0 }: { y: Range; z: Range; fill: string; x?: number }) => (
  <Side x={x * METER} y={px(y)} z={px(z)} fill={fill} outline={FINE} />
);

const ROUND = [1.2247 * METER, 0.7071 * METER]; // bán kính ngang, dọc của hình tròn 1 m nằm trên sàn
function Disc({ x, y, z = 0, r, fill }: { x: number; y: number; z?: number; r: number; fill: string }) {
  const [cx, cy] = spot(x, y, z);
  return (
    <ellipse cx={cx} cy={cy} rx={r * ROUND[0]} ry={r * ROUND[1]} fill={fill} {...OUTLINE} strokeWidth={FINE} />
  );
}
function Drum({ x, y, z, r, fill, top }: { x: number; y: number; z: Range; r: number; fill: string; top?: string }) {
  const [cx, low] = spot(x, y, z[0]);
  const high = spot(x, y, z[1])[1];
  const [rx, ry] = [r * ROUND[0], r * ROUND[1]];
  return (
    <>
      <path
        d={`M${cx - rx} ${high}V${low}A${rx} ${ry} 0 0 0 ${cx + rx} ${low}V${high}Z`}
        fill={fill}
        {...OUTLINE}
        strokeWidth={FINE}
      />
      <Disc x={x} y={y} z={z[1]} r={r} fill={top ?? tone(fill, 0.28)} />
    </>
  );
}
function Stroke({ corners, width = FINE, color = INK }: { corners: Corner[]; width?: number; color?: string }) {
  const d = corners.map((corner) => spot(...corner).join(" ")).join("L");
  return <path d={`M${d}`} fill="none" {...OUTLINE} stroke={color} strokeWidth={width} />;
}

// ----- Đồ đạc -----

const GLASS = "#cfe6ee";
const WOOD = "#b9824f";
const WHITE = "#fdf9f2";
const STEEL = "#dfe3e0";
const LEAF = "#8fb27a";

const Window = ({ x, y, z = [0.95, 1.75] }: { x?: Range; y?: Range; z?: Range }) => {
  const Pane = ({ part, fill, inset }: { part: Range; fill: string; inset: number }) => {
    const height: Range = [z[0] + inset, z[1] - inset];
    return x ? <OnRight x={part} z={height} fill={fill} /> : <OnLeft y={part} z={height} fill={tone(fill, -0.05)} />;
  };
  const [a, b] = (x ?? y)!;
  const middle = (a + b) / 2;
  return (
    <>
      <Pane part={[a - 0.08, b + 0.08]} fill={WHITE} inset={-0.08} />
      <Pane part={[a, middle - 0.03]} fill={GLASS} inset={0} />
      <Pane part={[middle + 0.03, b]} fill={GLASS} inset={0} />
    </>
  );
};

const Door = ({ x }: { x: number }) => {
  const [knobX, knobY] = spot(x + 0.68, 0, 0.9);
  return (
    <>
      <OnRight x={[x, x + 0.85]} z={[0, 1.85]} fill="#9a6440" />
      <circle cx={knobX} cy={knobY} r={1.5} fill="#f2c14e" {...OUTLINE} strokeWidth={1} />
    </>
  );
};

/** Giường, đầu giường dựa tường sau bên trái. */
function Bed({ y, width = 1.6, color }: { y: number; width?: number; color: string }) {
  const end = y + width;
  const pillow = (width - 0.3) / (width > 1.2 ? 2 : 1);
  return (
    <>
      <Block x={[0.02, 0.14]} y={[y - 0.05, end + 0.05]} z={[0, 0.95]} fill={WOOD} />
      <Block x={[0.14, 2.1]} y={[y, end]} z={[0, 0.26]} fill={WOOD} />
      <Block x={[0.14, 2.08]} y={[y + 0.02, end - 0.02]} z={[0.26, 0.48]} fill={WHITE} />
      {(width > 1.2 ? [0, 1] : [0]).map((i) => (
        <Block
          key={i}
          x={[0.24, 0.62]}
          y={[y + 0.1 + i * (pillow + 0.1), y + 0.1 + i * (pillow + 0.1) + pillow]}
          z={[0.48, 0.6]}
          fill="#f6ead6"
          top={WHITE}
        />
      ))}
      <Block x={[0.84, 2.12]} y={[y - 0.02, end + 0.02]} z={[0.24, 0.55]} fill={color} />
      <Flat x={[0.84, 1.1]} y={[y - 0.02, end + 0.02]} z={0.55} fill={tone(color, 0.6)} />
    </>
  );
}

function Nightstand({ y }: { y: number }) {
  const [x0, y0] = spot(0.28, y + 0.25, 0.5);
  return (
    <>
      <Block x={[0.05, 0.5]} y={[y, y + 0.5]} z={[0, 0.5]} fill={WOOD} />
      <path d={`M${x0} ${y0}V${y0 - 6}`} {...OUTLINE} strokeWidth={1.6} />
      <path d={`M${x0 - 5.5} ${y0 - 5}L${x0 - 3} ${y0 - 13}H${x0 + 3}L${x0 + 5.5} ${y0 - 5}Z`} fill="#f2c14e" {...OUTLINE} strokeWidth={FINE} />
    </>
  );
}

const Wardrobe = ({ x, width = 1.3 }: { x: number; width?: number }) => (
  <>
    <Block x={[x, x + width]} y={[0, 0.55]} z={[0, 1.85]} fill="#d9b88a" />
    <Stroke corners={[[x + width / 2, 0.55, 0.06], [x + width / 2, 0.55, 1.8]]} />
    <Stroke corners={[[x + width / 2 - 0.12, 0.55, 0.85], [x + width / 2 - 0.12, 0.55, 1.05]]} />
    <Stroke corners={[[x + width / 2 + 0.12, 0.55, 0.85], [x + width / 2 + 0.12, 0.55, 1.05]]} />
  </>
);

/** Dãy bếp dọc tường sau bên phải: chậu rửa, bếp nấu, tủ lạnh ở cuối. */
function Kitchen({ x: [start, end], color }: { x: Range; color: string }) {
  const counter = end - 0.75;
  const doors = Math.round((counter - start) / 0.6);
  const width = (counter - start) / doors;
  const stove = counter - 0.75;
  return (
    <>
      <Block x={[start, counter - 0.9]} y={[0, 0.32]} z={[1.35, 1.95]} fill={color} />
      <Block x={[start, counter]} y={[0, 0.6]} z={[0, 0.82]} fill={color} top="#f1e4cf" />
      {Array.from({ length: doors - 1 }, (_, i) => (
        <Stroke
          key={i}
          corners={[[start + (i + 1) * width, 0.6, 0.06], [start + (i + 1) * width, 0.6, 0.76]]}
        />
      ))}
      <Flat x={[start + 0.25, start + 0.85]} y={[0.13, 0.47]} z={0.82} fill={GLASS} />
      <Flat x={[stove, stove + 0.65]} y={[0.08, 0.52]} z={0.82} fill="#4b4743" />
      <Disc x={stove + 0.18} y={0.3} z={0.82} r={0.1} fill="#d9573f" />
      <Disc x={stove + 0.47} y={0.3} z={0.82} r={0.1} fill="#d9573f" />
      <Block x={[counter + 0.03, end]} y={[0, 0.66]} z={[0, 1.75]} fill={STEEL} />
      <Stroke corners={[[counter + 0.03, 0.66, 1.15], [end, 0.66, 1.15]]} />
      <Stroke corners={[[counter + 0.15, 0.66, 1.25], [counter + 0.15, 0.66, 1.45]]} width={1.8} />
      <Stroke corners={[[counter + 0.15, 0.66, 0.75], [counter + 0.15, 0.66, 1.05]]} width={1.8} />
    </>
  );
}

/** Sofa quay lưng về bên trái. */
function Sofa({ x, y: [start, end], color }: { x: number; y: Range; color: string }) {
  const seats = Math.round((end - start - 0.4) / 0.75);
  const seat = (end - start - 0.4) / seats;
  return (
    <>
      <Block x={[x, x + 0.95]} y={[start, start + 0.2]} z={[0, 0.58]} fill={color} />
      <Block x={[x, x + 0.26]} y={[start + 0.2, end - 0.2]} z={[0, 0.82]} fill={color} />
      {Array.from({ length: seats }, (_, i) => (
        <Block
          key={i}
          x={[x + 0.26, x + 0.95]}
          y={[start + 0.2 + i * seat, start + 0.2 + (i + 1) * seat]}
          z={[0, 0.42]}
          fill={color}
        />
      ))}
      <Block x={[x, x + 0.95]} y={[end - 0.2, end]} z={[0, 0.58]} fill={color} />
    </>
  );
}

const Rug = ({ x, y, fill }: { x: Range; y: Range; fill: string }) => (
  <>
    <Flat x={x} y={y} fill={fill} />
    <Flat x={[x[0] + 0.18, x[1] - 0.18]} y={[y[0] + 0.18, y[1] - 0.18]} fill={tone(fill, 0.45)} outline={0.9} />
  </>
);

const CoffeeTable = ({ x, y }: { x: number; y: number }) => (
  <>
    <Block x={[x, x + 0.6]} y={[y, y + 1.05]} z={[0.1, 0.36]} fill={WOOD} />
    <Drum x={x + 0.3} y={y + 0.35} z={[0.36, 0.5]} r={0.1} fill="#d9573f" />
  </>
);

const Stool = ({ x, y, fill }: { x: number; y: number; fill: string }) => (
  <Drum x={x} y={y} z={[0, 0.44]} r={0.21} fill={fill} />
);

const RoundTable = ({ x, y, stool }: { x: number; y: number; stool: string }) => (
  <>
    <Stool x={x - 0.55} y={y - 0.55} fill={stool} />
    <Stool x={x + 0.62} y={y - 0.45} fill={stool} />
    <Drum x={x} y={y} z={[0, 0.08]} r={0.26} fill={WOOD} />
    <Drum x={x} y={y} z={[0.08, 0.66]} r={0.07} fill={WOOD} />
    <Drum x={x} y={y} z={[0.64, 0.74]} r={0.58} fill={WOOD} top="#f6ead6" />
    <Drum x={x + 0.08} y={y - 0.05} z={[0.74, 0.86]} r={0.16} fill="#8fae7c" />
    <Stool x={x - 0.4} y={y + 0.72} fill={stool} />
  </>
);

function DiningTable({ x: [x0, x1], y: [y0, y1], chair }: { x: Range; y: Range; chair: string }) {
  const places = [0.27, 0.73].map((part) => x0 + (x1 - x0) * part);
  return (
    <>
      {places.map((x) => (
        <g key={x}>
          <Block x={[x - 0.21, x + 0.21]} y={[y0 - 0.5, y0 - 0.42]} z={[0, 0.92]} fill={chair} />
          <Block x={[x - 0.21, x + 0.21]} y={[y0 - 0.42, y0 - 0.04]} z={[0, 0.44]} fill={chair} />
        </g>
      ))}
      <Block x={[x0 + 0.06, x0 + 0.16]} y={[y1 - 0.16, y1 - 0.06]} z={[0, 0.66]} fill={WOOD} />
      <Block x={[x1 - 0.16, x1 - 0.06]} y={[y0 + 0.06, y0 + 0.16]} z={[0, 0.66]} fill={WOOD} />
      <Block x={[x1 - 0.16, x1 - 0.06]} y={[y1 - 0.16, y1 - 0.06]} z={[0, 0.66]} fill={WOOD} />
      <Block x={[x0, x1]} y={[y0, y1]} z={[0.66, 0.76]} fill={WOOD} top="#e0b483" />
      <Drum x={(x0 + x1) / 2} y={(y0 + y1) / 2} z={[0.76, 0.9]} r={0.2} fill="#8fae7c" />
      {places.map((x) => (
        <Block key={x} x={[x - 0.21, x + 0.21]} y={[y1 + 0.12, y1 + 0.5]} z={[0, 0.44]} fill={chair} />
      ))}
    </>
  );
}

function Plant({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  const [cx, cy] = spot(x, y, 0.38 * size);
  const leaf = (angle: number, length: number, fill: string) => (
    <path
      key={angle}
      d={`M0 0Q${-length * 0.32} ${-length * 0.55} 0 ${-length}Q${length * 0.32} ${-length * 0.55} 0 0Z`}
      transform={`rotate(${angle})`}
      fill={fill}
      {...OUTLINE}
      strokeWidth={FINE / size}
    />
  );
  return (
    <>
      <Drum x={x} y={y} z={[0, 0.38 * size]} r={0.2 * size} fill="#c9694a" top="#6b4a35" />
      <g transform={`translate(${cx} ${cy}) scale(${size})`}>
        {leaf(-58, 15, LEAF)}
        {leaf(58, 15, LEAF)}
        {leaf(-30, 20, tone(LEAF, 0.15))}
        {leaf(30, 20, tone(LEAF, 0.15))}
        {leaf(0, 23, tone(LEAF, 0.3))}
      </g>
    </>
  );
}

const BOOKS = ["#d9573f", "#f2c14e", "#4a7f8c", "#e9a3a0", "#8fae7c", "#7b5ea7"];
const Bookshelf = ({ x }: { x: number }) => (
  <>
    <Block x={[x, x + 1.2]} y={[0, 0.34]} z={[0, 1.6]} fill={WOOD} />
    {[0.12, 0.62, 1.12].map((z, row) => (
      <g key={z}>
        <OnRight y={0.34} x={[x + 0.08, x + 1.12]} z={[z, z + 0.4]} fill="#6b4a35" />
        {BOOKS.slice(0, 5 - row).map((_, i) => (
          <OnRight
            key={i}
            y={0.34}
            x={[x + 0.12 + i * 0.18, x + 0.3 + i * 0.18]}
            z={[z, z + 0.26 + ((i * 2 + row) % 3) * 0.05]}
            fill={BOOKS[(i + row * 2) % BOOKS.length]}
          />
        ))}
      </g>
    ))}
  </>
);

/** Bồn tắm dọc tường sau bên trái. */
const Bath = ({ y }: { y: number }) => (
  <>
    <Block x={[0.05, 0.85]} y={[y, y + 1.6]} z={[0, 0.52]} fill={WHITE} />
    <Flat x={[0.17, 0.73]} y={[y + 0.14, y + 1.46]} z={0.52} fill={GLASS} />
  </>
);
const Basin = ({ x, y }: { x: number; y: number }) => (
  <>
    <Drum x={x} y={y} z={[0, 0.55]} r={0.12} fill={WHITE} />
    <Drum x={x} y={y} z={[0.5, 0.72]} r={0.27} fill={WHITE} top={GLASS} />
  </>
);

/** Vách ngăn thấp, để không che đồ ở phòng phía sau. */
const Partition = ({ x, y }: { x: Range; y: Range }) => (
  <Block x={x} y={y} z={[0, 0.9]} fill="#f3e6d0" top={CUT} />
);

// ----- Cách bày từng kiểu, vẽ từ xa tới gần -----

const CUT = "#8b6f5a"; // mặt cắt của tường
const TILE = "#dfe9e4";
const PAVED = "#f3e4c8";

type Size = { wide: number; deep: number };
interface Look {
  wall: string;
  zones?: (size: Size) => ReactNode; // nền gạch của bếp, phòng tắm
  furniture: (size: Size) => ReactNode;
}

/** Phòng ngủ riêng, phòng tắm; bên ngoài là bếp, sofa và bàn ăn. */
const twoRoom = (
  colors: { wall: string; bed: string; bedRug: string; kitchen: string; sofa: string; sofaRug: string; seats: string },
  variant: "round-table" | "long-table" = "round-table",
): Look => ({
  wall: colors.wall,
  zones: ({ wide, deep }) => (
    <>
      <Flat x={[wide - 3.6, wide]} y={[0, 1.4]} fill={PAVED} outline={0.8} />
      <Flat x={[0, 2.7]} y={[deep - 2.35, deep]} fill={TILE} outline={0.8} />
    </>
  ),
  furniture: ({ wide, deep }) => (
    <>
      <Window y={[1.35, 2.65]} z={[1.1, 1.8]} />
      <Wardrobe x={2.1} />
      <Rug x={[1.5, 3]} y={[1, 3.1]} fill={colors.bedRug} />
      <Nightstand y={0.45} />
      <Bed y={1.15} color={colors.bed} />
      <Partition x={[3.6, 3.75]} y={[0, 3.15]} />
      <Partition x={[0, 2.7]} y={[deep - 2.5, deep - 2.35]} />
      <Bath y={deep - 2.15} />
      <Basin x={1.75} y={deep - 0.75} />
      <Partition x={[2.7, 2.85]} y={[deep - 2.5, deep - 0.95]} />
      {variant === "round-table" ? <Window x={[4.2, 5.2]} /> : <Bookshelf x={4.2} />}
      <Kitchen x={[wide - 3.55, wide - 0.05]} color={colors.kitchen} />
      <Rug x={[4.4, 6.3]} y={[1.2, 3.4]} fill={colors.sofaRug} />
      <Sofa x={3.85} y={[1.15, 3.2]} color={colors.sofa} />
      <CoffeeTable x={5.35} y={1.75} />
      {variant === "round-table" ? (
        <>
          <RoundTable x={wide - 2.2} y={deep - 2.1} stool={colors.seats} />
          <Plant x={4.7} y={deep - 0.6} size={1.1} />
        </>
      ) : (
        <>
          <DiningTable x={[4.9, 6.9]} y={[deep - 2, deep - 1.1]} chair={colors.seats} />
          <Plant x={wide - 0.6} y={deep - 0.6} size={1.25} />
        </>
      )}
    </>
  ),
});

const LOOKS: Record<Plan, Look> = {
  // Một phòng: giường, bếp, bàn tròn.
  studio: {
    wall: "#cfe0c8",
    zones: ({ wide }) => <Flat x={[wide - 3.1, wide]} y={[0, 1.35]} fill={PAVED} outline={0.8} />,
    furniture: ({ wide, deep }) => (
      <>
        <Window y={[0.95, 2.25]} z={[1.1, 1.8]} />
        <Door x={2.35} />
        <Kitchen x={[wide - 3.05, wide - 0.05]} color="#d98f6b" />
        <Rug x={[1.5, 3.1]} y={[0.75, 2.75]} fill="#e9a3a0" />
        <Bed y={0.8} color="#4a7f8c" />
        <Nightstand y={2.65} />
        <RoundTable x={wide - 2} y={deep - 1.6} stool="#f2c14e" />
        <Plant x={0.5} y={deep - 0.5} />
      </>
    ),
  },
  "two-room": twoRoom({
    wall: "#f2cdb8", bed: "#d9573f", bedRug: "#f2c14e", kitchen: "#8fae7c",
    sofa: "#4a7f8c", sofaRug: "#c79ab5", seats: "#e9a3a0",
  }),
  "two-room-mint": twoRoom({
    wall: "#c9e2cf", bed: "#f2c14e", bedRug: "#e9a3a0", kitchen: "#e0a24a",
    sofa: "#d9573f", sofaRug: "#f0d9a0", seats: "#f2c14e",
  }),
  "two-room-blue": twoRoom({
    wall: "#c6dae6", bed: "#d98f6b", bedRug: "#f0d9a0", kitchen: "#e9a3a0",
    sofa: "#c98a2b", sofaRug: "#a9c6cf", seats: "#d9573f",
  }),
  "two-room-lilac": twoRoom(
    {
      wall: "#e0cfe6", bed: "#4a7f8c", bedRug: "#c79ab5", kitchen: "#f2c14e",
      sofa: "#8fae7c", sofaRug: "#e2b04a", seats: "#7b5ea7",
    },
    "long-table",
  ),
  // Hai phòng ngủ, phòng tắm; phòng khách rộng, bàn ăn bốn chỗ, giá sách, nhiều cây.
  family: {
    wall: "#f1dfa6",
    zones: ({ wide, deep }) => (
      <>
        <Flat x={[wide - 4.1, wide]} y={[0, 1.45]} fill={PAVED} outline={0.8} />
        <Flat x={[0, 3.1]} y={[deep - 2.3, deep]} fill={TILE} outline={0.8} />
      </>
    ),
    furniture: ({ wide, deep }) => (
      <>
        <Window y={[1.15, 2.55]} z={[1.1, 1.8]} />
        <Window y={[4.75, 5.85]} z={[1.1, 1.8]} />
        <Wardrobe x={2.3} width={1.6} />
        <Rug x={[1.5, 3.2]} y={[0.85, 2.95]} fill="#e9a3a0" />
        <Nightstand y={0.35} />
        <Bed y={1} color="#7b5ea7" />
        <Partition x={[4.2, 4.35]} y={[0, 2.8]} />
        <Partition x={[0, 3.3]} y={[3.75, 3.9]} />
        <Rug x={[1.3, 3]} y={[4.6, 6]} fill="#8fae7c" />
        <Bed y={4.75} width={1.05} color="#f2c14e" />
        <Partition x={[4.2, 4.35]} y={[3.75, 5.5]} />
        <Partition x={[0, 3.1]} y={[deep - 2.45, deep - 2.3]} />
        <Bath y={deep - 2.1} />
        <Basin x={2} y={deep - 0.7} />
        <Partition x={[3.1, 3.25]} y={[deep - 2.45, deep - 0.95]} />
        <Bookshelf x={4.65} />
        <Plant x={6.2} y={0.35} />
        <Window x={[6.7, 7.5]} />
        <Kitchen x={[wide - 4.05, wide - 0.05]} color="#d98f6b" />
        <DiningTable x={[wide - 3.6, wide - 1.6]} y={[3, 3.95]} chair="#4a7f8c" />
        <Rug x={[5.2, 8]} y={[deep - 3.6, deep - 0.9]} fill="#e2b04a" />
        <Sofa x={4.75} y={[deep - 3.6, deep - 0.9]} color="#d9573f" />
        <CoffeeTable x={6.4} y={deep - 2.75} />
        <Plant x={wide - 0.65} y={deep - 0.7} size={1.35} />
      </>
    ),
  },
};

/** Bóng đổ của căn hộ xuống nền. */
export function ApartmentShade({ area }: { area: number }) {
  const { wide, deep } = floorSize(area);
  return <polygon points={groundPatch([-0.5, wide + 1], [-0.5, deep + 1])} fill="#e2d5c1" />;
}

export const LOT_MARGIN = 1.6; // m, từ mép sàn tới mép lô đất
/** Lô đất tô nhạt, viền nét đứt màu `color`, để căn hộ trên đó nổi lên giữa các căn khác. */
export function Lot({ area, color }: { area: number; color: string }) {
  const { wide, deep } = floorSize(area);
  const edge = (length: number): Range => [-LOT_MARGIN, length + LOT_MARGIN];
  return (
    <>
      <polygon
        points={groundPatch(edge(wide), edge(deep))}
        fill={tone(color, 0.78)}
        stroke={color}
        strokeWidth={3}
        strokeDasharray="7 6"
        strokeLinejoin="round"
      />
      <polygon points={groundPatch([-0.5, wide + 1], [-0.5, deep + 1])} fill={tone(color, 0.6)} />
    </>
  );
}

const groundPatch = (x: Range, y: Range) =>
  flat(x, y, -SLAB).map((corner) => project(...corner).join()).join(" ");

/**
 * Căn hộ nhìn từ trên xuống, bỏ nóc và hai bức tường phía trước. `outline` là nét viền của tường,
 * tăng lên khi hình bị thu nhỏ. `copy` là bản sao đang bay, không phải căn hộ trong hình.
 * Nhiều nét vẽ nên chỉ vẽ lại khi thông số đổi, không vẽ lại ở mỗi nhịp chuyển động.
 */
export const Apartment = memo(function Apartment({
  area,
  plan,
  outline = OUTLINE.strokeWidth,
  copy = false,
}: {
  area: number;
  plan: Plan;
  outline?: number;
  copy?: boolean;
}) {
  const { wide, deep } = floorSize(area);
  const look = LOOKS[plan];
  const floor = flat([0, wide], [0, deep]).map((corner) => project(...corner));
  const joints = Array.from({ length: Math.ceil(deep) - 1 }, (_, i) => i + 1);
  const [near, far] = [wide + RIM, deep + RIM];
  const silhouette = [
    [-RIM, far, -SLAB], [-RIM, deep, WALL], [-RIM, -RIM, WALL],
    [wide, -RIM, WALL], [near, -RIM, -SLAB], [near, far, -SLAB],
  ].map(([x, y, z]) => spot(x, y, z).join());
  return (
    <>
      {/* Viền sáng quanh bản sao, để nó nổi lên khi bay ngang đồ đạc và lưới của đồ thị. */}
      {copy && (
        <polygon
          points={silhouette.join(" ")}
          fill={SURFACE}
          stroke={SURFACE}
          strokeWidth={outline * 4}
          strokeLinejoin="round"
        />
      )}
      <Block
        x={[-RIM, wide + RIM]}
        y={[-RIM, deep + RIM]}
        z={[-SLAB, 0]}
        fill="#c9b08f"
        top={CUT}
        outline={outline}
      />
      <polygon
        data-floor={copy ? undefined : ""}
        points={floor.map((corner) => corner.map((v) => v.toFixed(2)).join()).join(" ")}
        fill="#ecd0a4"
        {...OUTLINE}
        strokeWidth={outline / 2}
      />
      {joints.map((y) => (
        <Stroke key={y} corners={[[0, y, 0], [wide, y, 0]]} width={0.9} color="#d8b684" />
      ))}
      {look.zones?.({ wide, deep })}
      <Walls wide={wide} deep={deep} fill={look.wall} outline={outline} />
      {look.furniture({ wide, deep })}
    </>
  );
});

/** Hai bức tường sau: mặt trong, đầu tường nhìn từ phía trước, và mặt cắt ở trên. */
function Walls({ wide, deep, fill, outline }: Size & { fill: string; outline: number }) {
  const z = px([0, WALL]);
  const top: Corner[] = [
    [-RIM, -RIM], [wide, -RIM], [wide, 0], [0, 0], [0, deep], [-RIM, deep],
  ].map(([x, y]) => [x * METER, y * METER, z[1]]);
  return (
    <>
      <Front y={0} x={px([0, wide])} z={z} fill={fill} outline={outline} />
      <Side x={0} y={px([0, deep])} z={z} fill={tone(fill, -0.1)} outline={outline} />
      <Side x={wide * METER} y={px([-RIM, 0])} z={z} fill={tone(fill, -0.22)} outline={outline} />
      <Front y={deep * METER} x={px([-RIM, 0])} z={z} fill={tone(fill, 0.1)} outline={outline} />
      <Face corners={top} fill={CUT} outline={outline} />
    </>
  );
}

// ----- Bảng giá -----

export interface BoardStyle {
  fontSize: number;
  tight?: boolean; // bớt lề, cho hình hẹp
  /** Bảng của căn cần chú ý nhất: đầu bảng và chữ ở giữa mang màu này, chữ ở giữa cỡ `amountSize`. */
  accent?: { color: string; amountSize: number; minWidth: number };
}
export type BoardLines = [title: string, amount: string, unit: string];

/** Kích thước bảng giá, gồm cả hai chân cắm xuống đất. */
export function boardSize([title, amount, unit]: BoardLines, { fontSize, tight, accent }: BoardStyle) {
  const amountSize = accent?.amountSize ?? fontSize + (tight ? 1 : 3);
  const second = amount.length * amountSize * 0.6 + (unit ? (unit.length + 1) * fontSize * 0.6 : 0);
  const head = fontSize + (tight ? 7 : 9);
  const baseline = head + amountSize + 1; // chân chữ của số tiền
  // Khung chữ xuống dưới chân chữ 0,3 lần cỡ chữ, nên chữ to cần lề dưới rộng hơn.
  const board = baseline + Math.max(tight ? 9 : 12, Math.ceil(amountSize * 0.3 + 5));
  const width = Math.ceil(Math.max(title.length * fontSize * 0.6, second)) + (tight ? 11 : 20);
  return {
    width: Math.max(width, accent?.minWidth ?? 0),
    head,
    board,
    height: board + (tight ? 8 : 12),
    amountSize,
    baseline,
  };
}

/** Bảng giá cắm trên hai chân, gốc tọa độ ở giữa cạnh trên. Bảng chưa có giá thì ghi "?". */
export function PriceBoard({ lines, style }: { lines: BoardLines; style: BoardStyle }) {
  const { width, head, board, height, amountSize, baseline } = boardSize(lines, style);
  const [title, amount, unit] = lines;
  const { fontSize, accent } = style;
  const radius = 7;
  const [left, right] = [-width / 2 + 1.1, width / 2 - 1.1];
  return (
    <g textAnchor="middle" fontSize={fontSize}>
      <ellipse cy={height - 1} rx={width * 0.4} ry={3.5} fill="#cdbb9f" />
      {[-1, 1].map((side) => (
        <path
          key={side}
          d={`M${side * width * 0.3 - 3} ${board - 4}h6V${height - 1}h-6Z`}
          fill={WOOD}
          {...OUTLINE}
          strokeWidth={1.6}
        />
      ))}
      <rect x={left} y={4.1} width={right - left} height={board - 5.2} rx={radius} fill={INK} {...OUTLINE} />
      <rect x={left} y={1.1} width={right - left} height={board - 5.2} rx={radius} fill={SURFACE} />
      <path
        d={`M${left} ${head}V${1.1 + radius}a${radius} ${radius} 0 0 1 ${radius} ${-radius}H${right - radius}a${radius} ${radius} 0 0 1 ${radius} ${radius}V${head}Z`}
        fill={accent?.color ?? "#f2c14e"}
        {...OUTLINE}
        strokeWidth={1.6}
      />
      <rect x={left} y={1.1} width={right - left} height={board - 5.2} rx={radius} fill="none" {...OUTLINE} />
      <text y={head - fontSize * 0.42} fontWeight={700} fill={accent ? SURFACE : INK}>
        {title}
      </text>
      <text y={baseline} fill={MUTED}>
        <tspan fontSize={amountSize} fontWeight={800} fill={accent?.color ?? INK}>
          {amount}
        </tspan>
        {unit && ` ${unit}`}
      </text>
    </g>
  );
}
