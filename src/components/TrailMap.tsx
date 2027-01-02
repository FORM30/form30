/* De egna stegen som en vandring runt en slinga på Skåneleden. Visas bara för en själv. */
import { LAKE, MAP, TOWNS, TRAIL, TRAIL_KM, type Point } from '../data/trail';
import { walk } from '../logic/trail';
import { InfoButton } from './InfoButton';

const line = (points: Point[]) => points.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ');
/** Under en mil visas en decimal, så att varje promenad syns. */
const length = (km: number) => (km < 10 ? (Math.round(km * 10) / 10).toLocaleString('sv-SE') : Math.round(km).toLocaleString('sv-SE'));

export function TrailMap({ steps }: { steps: number }) {
  const { km, lap, next, walked, ahead } = walk(steps);
  const [x, y] = walked[walked.length - 1];
  const start = TRAIL[0].points[0];
  const [nx, ny] = next.at;
  /** Namnet läggs på den sida där man inte är, om det får plats. */
  const left = nx > MAP.width - 90 || (x > nx && nx > 90);
  const home = next.name === TRAIL[TRAIL.length - 1].name;
  return (
    <section className="card p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">Gå längs Skåneleden</h2>
        <InfoButton topic="led" />
      </div>
      <p className="mt-1 text-2xl font-extrabold tracking-tight tabular-nums">{length(km)} km</p>
      <svg viewBox={`0 0 ${MAP.width} ${MAP.height}`} role="img" className="mt-3 w-full rounded-2xl bg-field/60"
        aria-label={`Karta över slingan. Du har gått ${length(km)} km. Nästa stopp är ${next.name}.`}>
        <polygon points={LAKE} className="fill-sky-600/25" />
        {TOWNS.map(([name, tx, ty]) => (
          <g key={name} className="fill-muted">
            <circle cx={tx} cy={ty} r="2" /><text x={tx + 5} y={ty + 3.5} fontSize="10">{name}</text>
          </g>
        ))}
        <polyline points={line(ahead)} fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="0.1 5.5" className="stroke-muted" />
        <polyline points={line(walked)} fill="none" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" className="stroke-accent" />
        {!home && <circle cx={start[0]} cy={start[1]} r="4" strokeWidth="2" className="fill-card stroke-accent" />}
        <circle cx={nx} cy={ny} r="4.5" strokeWidth="2" className="fill-card stroke-ink" />
        <text x={nx + (left ? -9 : 9)} y={ny + 4} textAnchor={left ? 'end' : 'start'} fontSize="12" fontWeight="700" strokeWidth="3.5" strokeLinejoin="round" paintOrder="stroke" className="fill-ink stroke-card">{next.name}</text>
        <circle cx={x} cy={y} r="11" className="fill-accent/25" />
        <circle cx={x} cy={y} r="6" strokeWidth="2" className="fill-accent stroke-card" />
      </svg>
      <p className="mt-3 flex items-baseline justify-between gap-3">
        <span className="text-[15px] font-bold">{length(next.left)} km kvar till {next.name}</span>
        <span className="shrink-0 text-xs text-muted">{lap > 1 ? `Varv ${lap}` : `av ${TRAIL_KM} km`}</span>
      </p>
    </section>
  );
}
