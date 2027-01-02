/* Stegen omräknade till en vandring på Skåneleden. Räknas bara i telefonen och delas aldrig. */
import { TRAIL, TRAIL_KM, type Point } from '../data/trail';

/** Meter per steg. Ett vanligt snitt för en vuxen. */
export const STEP_METERS = 0.75;

export interface Walk {
  /** Hela sträckan, även från tidigare varv. */
  km: number;
  lap: number;
  /** Nästa stopp och hur långt det är dit. */
  next: { name: string; left: number; at: Point };
  walked: Point[];
  ahead: Point[];
}

/** Delar linjen vid andelen share av dess längd. Delningspunkten finns med i båda delarna. */
function split(points: Point[], share: number): [Point[], Point[]] {
  const length = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
  let left = share * length.reduce((a, b) => a + b, 0);
  for (let i = 0; i < length.length; i++) {
    if (left < length[i]) {
      const t = left / length[i];
      const at: Point = [points[i][0] + (points[i + 1][0] - points[i][0]) * t, points[i][1] + (points[i + 1][1] - points[i][1]) * t];
      return [[...points.slice(0, i + 1), at], [at, ...points.slice(i + 1)]];
    }
    left -= length[i];
  }
  return [points, points.slice(-1)];
}

export function walk(steps: number): Walk {
  const km = (steps * STEP_METERS) / 1000;
  const here = km % TRAIL_KM;
  const i = TRAIL.findIndex((stage) => here < stage.km);
  const from = TRAIL[i - 1]?.km ?? 0;
  const stage = TRAIL[i];
  const [done, rest] = split(stage.points, (here - from) / (stage.km - from));
  return {
    km, lap: Math.floor(km / TRAIL_KM) + 1,
    next: { name: stage.name, left: stage.km - here, at: stage.points[stage.points.length - 1] },
    walked: [...TRAIL.slice(0, i).flatMap((s) => s.points), ...done],
    ahead: [...rest, ...TRAIL.slice(i + 1).flatMap((s) => s.points)],
  };
}
