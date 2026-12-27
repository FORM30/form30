/*
 * Geometri för övningsanimationerna. Kroppen byggs i tre dimensioner med fasta
 * längder på alla kroppsdelar och ritas sedan från en vald kameravinkel.
 *
 * Koordinater: x är framåt, y är uppåt och z är mot kameran. Golvet är y = 0.
 * Index 0 är den arm eller det ben som ligger på kroppens lat-sida.
 */
export type V = [x: number, y: number, z: number];
export type P = [x: number, y: number];
export type Limb<T> = [root: T, joint: T, end: T];

export const BONES = { torso: 36, neck: 14, upperArm: 19, forearm: 19, thigh: 27, shin: 27, foot: 9 };
const SHOULDER = 9;
const HIP = 5.5;

export interface Body {
  head: V;
  chest: V;
  pelvis: V;
  shoulders: [V, V];
  hips: [V, V];
}

export interface Figure extends Body {
  arms: [Limb<V>, Limb<V>];
  legs: [Limb<V>, Limb<V>];
  toes: [V, V];
}

export interface Move {
  /** Kameran: vridning runt figuren och lutning nedåt, i grader. */
  yaw: number;
  pitch: number;
  /** Ställningen vid en andel (0–1) av animationsvarvet. */
  at(t: number): Figure;
  /** Repetitioner per varv i animationen. */
  reps?: number;
  /** Tecknar inte bortre sidan ljusare, för figurer som ses framifrån. */
  even?: boolean;
  /** Stillastående övning. */
  hold?: boolean;
  prop?: 'bank';
}

const RAD = Math.PI / 180;
export const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: V, b: V): V => add(a, b, -1);
export const dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const size = (a: V): number => Math.hypot(...a);
export const unit = (a: V): V => {
  const n = size(a) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};
export const mix = (a: V, b: V, t: number): V => add(a, sub(b, a), t);

/** Riktning i kroppens längsplan: 0 är uppåt, 90 framåt, 180 nedåt och 270 bakåt. */
export const dir = (degrees: number): V => [Math.sin(degrees * RAD), Math.cos(degrees * RAD), 0];

export function body(pelvis: V, up: V, lat: V = [0, 0, 1], shoulderLat: V = lat): Body {
  const chest = add(pelvis, up, BONES.torso);
  return {
    pelvis, chest, head: add(chest, up, BONES.neck),
    shoulders: [add(chest, shoulderLat, SHOULDER), add(chest, shoulderLat, -SHOULDER)],
    hips: [add(pelvis, lat, HIP), add(pelvis, lat, -HIP)],
  };
}

/** Kroppsdel med givna riktningar. */
export const chain = (root: V, first: V, second: V, a: number, b: number): Limb<V> => {
  const joint = add(root, unit(first), a);
  return [root, joint, add(joint, unit(second), b)];
};
export const armOf = (root: V, upper: V, lower: V = upper) => chain(root, upper, lower, BONES.upperArm, BONES.forearm);
export const legOf = (root: V, thigh: V, shin: V = thigh) => chain(root, thigh, shin, BONES.thigh, BONES.shin);

/** Kroppsdel som når en given punkt. Leden böjs åt det håll som pole anger. */
function reach(root: V, target: V, pole: V, a: number, b: number): Limb<V> {
  const line = sub(target, root);
  const d = Math.min(a + b - 0.001, Math.max(Math.abs(a - b) + 0.001, size(line)));
  const axis = unit(line);
  const side = unit(add(pole, axis, -dot(pole, axis)));
  const along = (a * a + d * d - b * b) / (2 * d);
  const out = Math.sqrt(Math.max(0, a * a - along * along));
  return [root, add(add(root, axis, along), side, out), add(root, axis, d)];
}
export const armTo = (root: V, hand: V, pole: V) => reach(root, hand, pole, BONES.upperArm, BONES.forearm);
export const legTo = (root: V, ankle: V, pole: V) => reach(root, ankle, pole, BONES.thigh, BONES.shin);

export const toe = (ankle: V, direction: V): V => add(ankle, unit(direction), BONES.foot);

/** Mjuk kurva genom nyckelvärden utan att skjuta över dem. Varvet är slutet. */
export function curve(times: number[], values: number[], t: number): number {
  const n = times.length;
  const x = ((t % 1) + 1) % 1;
  let i = n - 1;
  for (let k = 0; k < n; k++) if (x >= times[k]) i = k;
  if (x < times[0]) i = n - 1;
  const T = (k: number) => times[((k % n) + n) % n] + Math.floor(k / n);
  const Y = (k: number) => values[((k % n) + n) % n];
  const slope = (k: number) => (Y(k + 1) - Y(k)) / (T(k + 1) - T(k));
  const tangent = (k: number) => {
    const [p, q] = [slope(k - 1), slope(k)];
    return p * q <= 0 ? 0 : (2 * p * q) / (p + q);
  };
  const h = T(i + 1) - T(i);
  const u = ((x < T(i) ? x + 1 : x) - T(i)) / h;
  const [u2, u3] = [u * u, u * u * u];
  return (2 * u3 - 3 * u2 + 1) * Y(i) + (u3 - 2 * u2 + u) * h * tangent(i)
    + (3 * u2 - 2 * u3) * Y(i + 1) + (u3 - u2) * h * tangent(i + 1);
}

export function project(move: Pick<Move, 'yaw' | 'pitch'>, [x, y, z]: V): P {
  const [cy, sy] = [Math.cos(move.yaw * RAD), Math.sin(move.yaw * RAD)];
  const [cp, sp] = [Math.cos(move.pitch * RAD), Math.sin(move.pitch * RAD)];
  const depth = z * cy - x * sy;
  return [x * cy + z * sy, -(y * cp - depth * sp)];
}

export const jointsOf = (f: Figure): V[] => [f.head, ...f.arms.flat(), ...f.legs.flat(), ...f.toes];
