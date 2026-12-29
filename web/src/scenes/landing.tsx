/**
 * Phần dùng chung của các cảnh mở đầu, nơi vài vật có tên lần lượt bay vào đồ thị rồi hóa thành
 * điểm, sau đó mọi điểm còn lại hiện ra: khung, đường bay, bản sao đang bay, vòng và chữ cái.
 */
import type { ReactNode } from "react";
import { clamp01, INK, mix, place, smooth, SURFACE, type Spot } from "./plot";

/** Một vật trong hình: số thứ tự trong dữ liệu và chữ cái đại diện. */
export interface Named {
  index: number;
  name: string;
}

export interface LandingFrame {
  landed: number; // số vật đã thành điểm
  everyone: boolean; // các điểm còn lại đã hiện
}

export const buildLandingFrames = (count: number): LandingFrame[] => [
  ...Array.from({ length: count + 1 }, (_, landed) => ({ landed, everyone: false })),
  { landed: count, everyone: true },
];

/** Báo lỗi khi danh sách vật có tên không hợp lệ. `noun` là cách gọi một vật, ví dụ "khách". */
export function checkNamed(
  list: unknown,
  { key, noun, count, total, fail }: {
    key: string; // tên trường trong cấu hình
    noun: string;
    count: number; // số vật phải có
    total: number; // số điểm trong dữ liệu
    fail: (message: string) => never;
  },
): asserts list is Named[] {
  if (!Array.isArray(list) || list.length !== count) fail(`${key} phải có đúng ${count} ${noun}.`);
  for (const item of list as Named[]) {
    if (!Number.isInteger(item?.index) || item.index < 0 || item.index >= total) {
      fail(`index phải là số thứ tự ${noun}, từ 0 đến ${total - 1}.`);
    }
    if (typeof item.name !== "string" || !/^\p{Lu}$/u.test(item.name)) {
      fail('name phải là một chữ cái in hoa, ví dụ "A".');
    }
  }
  for (const field of ["index", "name"] as const) {
    if (new Set((list as Named[]).map((item) => item[field])).size < count) fail(`${field} bị trùng.`);
  }
}

// ----- Đường bay và chỗ đặt chữ cái, tính bằng px -----

const between = (a: Spot, b: Spot, u: number): Spot => [mix(a[0], b[0], u), mix(a[1], b[1], u)];
const distance = (a: Spot, b: Spot) => Math.hypot(a[0] - b[0], a[1] - b[1]);

const CURVE_STEPS = 16;

export type Flight = ReturnType<typeof createFlight>;

/** Đường gấp khúc qua `corners` với các góc bo tròn, đi đều từ đầu tới cuối. */
export function createFlight(corners: Spot[]) {
  const path: Spot[] = [corners[0]];
  for (let i = 1; i < corners.length - 1; i++) {
    const a = i === 1 ? corners[0] : between(corners[i - 1], corners[i], 0.5);
    const b = corners[i];
    const c = i === corners.length - 2 ? corners[i + 1] : between(b, corners[i + 1], 0.5);
    for (let step = 1; step <= CURVE_STEPS; step++) {
      const u = step / CURVE_STEPS;
      path.push(between(between(a, b, u), between(b, c, u), u));
    }
  }
  const lengths = [0];
  for (let i = 1; i < path.length; i++) lengths.push(lengths[i - 1] + distance(path[i - 1], path[i]));
  const total = lengths[lengths.length - 1];

  return {
    length: total, // px
    /** Vị trí khi đã đi được phần `u` của đường. */
    at(u: number): Spot {
      const i = Math.max(1, lengths.findIndex((length) => length >= u * total));
      const span = lengths[i] - lengths[i - 1];
      return between(path[i - 1], path[i], span ? (u * total - lengths[i - 1]) / span : 1);
    },
  };
}

/** Chỗ đặt chữ cái: gần điểm nhất mà không đè điểm nào, không đè chữ cái khác. */
export function letterSpots(
  dots: Spot[],
  named: Named[],
  box: { left: number; right: number; top: number; bottom: number },
): Spot[] {
  const spots: Spot[] = [];
  const free = (spot: Spot) =>
    spot[0] > box.left + 8 &&
    spot[0] < box.right - 8 &&
    spot[1] > box.top + 24 && // chừa lối cho đường bay
    spot[1] < box.bottom - 10 &&
    dots.every((dot) => distance(dot, spot) >= 14) &&
    spots.every((other) => distance(other, spot) >= 20);

  for (const { index } of named) {
    const [cx, cy] = dots[index];
    const candidates: Spot[] = [];
    for (let r = 15; r <= 90; r += 3) {
      for (let step = 0; step < 24; step++) {
        const angle = -Math.PI / 4 + (step * Math.PI) / 12; // xét phía trên bên phải trước
        candidates.push([cx + r * Math.cos(angle), cy + r * Math.sin(angle)]);
      }
    }
    spots.push(candidates.find(free) ?? candidates[0]);
  }
  return spots;
}

// ----- Vẽ -----

type Moment = { from: LandingFrame; to: LandingFrame; t: number };

/** 0: vật thứ `order` chưa rời chỗ, 1: đã thành điểm. */
export const arrival = ({ from, to, t }: Moment, order: number) =>
  mix(from.landed > order ? 1 : 0, to.landed > order ? 1 : 0, t);

/** Vòng quanh điểm và chữ cái bên cạnh, có vạch nối khi chỗ trống gần nhất cách điểm một đoạn. */
export function NamedMark({ name, offset: [dx, dy] }: { name: string; offset: Spot }) {
  const length = Math.hypot(dx, dy);
  const at = (r: number) => [(dx / length) * r, (dy / length) * r];
  const [x1, y1] = at(7);
  const [x2, y2] = at(length - 9);
  return (
    <g data-mark="named">
      <circle r={6.5} fill="none" stroke={INK} strokeWidth={2} />
      {length > 20 && <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={INK} strokeWidth={1.5} />}
      <text
        x={dx}
        y={dy}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={14}
        fontWeight={800}
        fill={INK}
        stroke={SURFACE}
        strokeWidth={3}
        paintOrder="stroke"
      >
        {name}
      </text>
    </g>
  );
}

/**
 * Bản sao của vật đang bay. Nơi dùng vẽ nó trước mọi chữ của đồ thị, nên không bao giờ che chữ.
 * Có `mark` thì vật hóa thành điểm khi đáp. Không có thì vật giữ nguyên hình và ở lại chỗ đáp.
 */
export function FlyingCopy({
  name,
  progress,
  flight,
  scale,
  center,
  shrunkAt = 0.3,
  draw,
  mark,
}: {
  name: string;
  progress: number; // 0: chưa rời chỗ, 1: đã đáp
  flight: Flight;
  scale: [start: number, small: number]; // lúc còn ở chỗ cũ và lúc bay trên đồ thị
  center: Spot; // dời hình để tâm của nó nằm ở gốc tọa độ
  shrunkAt?: number; // thu nhỏ xong khi đã đi được phần này của đường
  draw: (scale: number) => ReactNode;
  mark?: (opacity: number) => ReactNode;
}) {
  const landed = progress === 1;
  if (progress === 0 || (landed && mark)) return null;
  const u = smooth(progress);
  // Giữ hình của vật tới sát chỗ đáp; chỉ hóa thành điểm ở đoạn cuối, tính bằng px.
  const left = (1 - u) * flight.length;
  const asDot = mark ? clamp01((18 - left) / 12) : 0;
  const size =
    mix(scale[0], scale[1], smooth(clamp01(u / shrunkAt))) *
    (mark ? mix(0.35, 1, clamp01(left / 30)) : 1);
  return (
    <g
      data-flying={landed ? undefined : name}
      data-landed={landed ? name : undefined}
      transform={place(flight.at(u))}
    >
      {asDot < 1 && (
        <g transform={`scale(${size}) translate(${center[0]} ${center[1]})`} opacity={1 - asDot}>
          {draw(size)}
        </g>
      )}
      {asDot > 0 && mark?.(asDot)}
    </g>
  );
}

/** Các điểm trên đồ thị: vật có tên hiện khi bản sao đã đáp, các điểm khác nở ra từ trái sang phải. */
export function LandingPoints({
  dots,
  named,
  letters,
  left,
  right,
  point,
  ...moment
}: Moment & {
  dots: Spot[];
  named: Named[];
  letters: Spot[]; // xem letterSpots
  left: number;
  right: number;
  point: (index: number) => ReactNode;
}) {
  const { from, to, t } = moment;
  const crowd = mix(from.everyone ? 1 : 0, to.everyone ? 1 : 0, t);
  const grown = ([x]: Spot) => {
    const delay = ((x - left) / (right - left)) * 0.6;
    return smooth(clamp01((crowd - delay) / 0.4));
  };
  return (
    <>
      {crowd > 0 &&
        dots.map((dot, index) => {
          if (named.some((item) => item.index === index)) return null;
          const size = grown(dot);
          if (size === 0) return null;
          return (
            <g key={index} data-point="" transform={place(dot, size === 1 ? undefined : size)}>
              {point(index)}
            </g>
          );
        })}
      {named.map(({ index, name }, order) => {
        const progress = arrival(moment, order);
        const [dot, letter] = [dots[index], letters[order]];
        return (
          <g key={name}>
            {progress === 1 && (
              <g data-point={name} transform={place(dot)}>
                {point(index)}
              </g>
            )}
            {/* Đợi bản sao tới sát điểm rồi mới hiện, để nó không bay qua chữ cái. */}
            {progress > 0.95 && (
              <g transform={place(dot)} opacity={(progress - 0.95) / 0.05}>
                <NamedMark name={name} offset={[letter[0] - dot[0], letter[1] - dot[1]]} />
              </g>
            )}
          </g>
        );
      })}
    </>
  );
}
