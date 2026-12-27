import { jointsOf, project, type Figure, type Move, type P, type V } from '../logic/figure';

const text = (points: P[]) => points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
const MAT_DEPTH = 24;

interface Frame { viewBox: string; mat: [number, number] }
const frames = new WeakMap<Move, Frame>();

/** Samma utsnitt under hela varvet, så att bilden står still. */
export function frameOf(move: Move): Frame {
  const known = frames.get(move);
  if (known) return known;
  const joints = Array.from({ length: 48 }, (_, i) => jointsOf(move.at(i / 48))).flat();
  const xs = joints.map((j) => j[0]);
  const mat: Frame['mat'] = [Math.min(...xs) - 14, Math.max(...xs) + 14];
  const corners: V[] = mat.flatMap((x) => [-MAT_DEPTH, MAT_DEPTH].map((z): V => [x, 0, z]));
  const flat = [...joints, ...corners].map((j) => project(move, j));
  const [left, right] = [Math.min(...flat.map((p) => p[0])) - 11, Math.max(...flat.map((p) => p[0])) + 11];
  const [top, bottom] = [Math.min(...flat.map((p) => p[1])) - 11, Math.max(...flat.map((p) => p[1])) + 5];
  const frame = { viewBox: [left, top, right - left, bottom - top].map((n) => n.toFixed(1)).join(' '), mat };
  frames.set(move, frame);
  return frame;
}

/** Rätblock som skuggade ytor: ovansida, framsida och gavel. */
function Box({ move, from, to }: { move: Move; from: V; to: V }) {
  const at = (x: number, y: number, z: number) => project(move, [x, y, z]);
  const [[x0, y0, z0], [x1, y1, z1]] = [from, to];
  return (
    <g fill="var(--muted)">
      <polygon opacity="0.22" points={text([at(x0, y1, z0), at(x1, y1, z0), at(x1, y1, z1), at(x0, y1, z1)])} />
      <polygon opacity="0.4" points={text([at(x0, y0, z1), at(x1, y0, z1), at(x1, y1, z1), at(x0, y1, z1)])} />
      <polygon opacity="0.3" points={text([at(x1, y0, z0), at(x1, y0, z1), at(x1, y1, z1), at(x1, y1, z0)])} />
    </g>
  );
}

export function FigureShapes({ move, figure }: { move: Move; figure: Figure }) {
  const at = (v: V) => project(move, v);
  const line = (points: V[]) => text(points.map(at));
  const { mat } = frameOf(move);
  const { head, shoulders, hips, arms, legs, toes } = figure;
  const headAt = at(head);
  const side = (i: 0 | 1) => (
    <>
      <polyline strokeWidth="7" points={line(legs[i])} />
      <polyline strokeWidth="5.5" points={line([legs[i][2], toes[i]])} />
      <polyline strokeWidth="6" points={line(arms[i])} />
    </>
  );
  return (
    <>
      <polygon fill="var(--muted)" opacity="0.13"
        points={line([[mat[0], 0, -MAT_DEPTH], [mat[1], 0, -MAT_DEPTH], [mat[1], 0, MAT_DEPTH], [mat[0], 0, MAT_DEPTH]])} />
      {move.prop === 'bank' && <Box move={move} from={[-34, 0, -17]} to={[-12, 27, 17]} />}
      <g stroke="var(--ink)" fill="none" strokeLinecap="round" strokeLinejoin="round">
        {/* Den bortre sidan tecknas ljusare för att ge djup. */}
        <g opacity={move.even ? 1 : 0.42}>{side(1)}</g>
        <polygon fill="var(--ink)" strokeWidth="8" points={line([shoulders[0], shoulders[1], hips[1], hips[0]])} />
        {side(0)}
      </g>
      <circle cx={headAt[0]} cy={headAt[1]} r="8.5" fill="var(--accent)" />
    </>
  );
}
