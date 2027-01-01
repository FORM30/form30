/* Då och nu: första och senaste fystestet som en stapel per övning. Det som har ökat lyser i orange. Privat, som allt annat från fystestet. */
import type { AppData } from '../types';
import { MOMENTS } from '../data/fitness';
import { thenNow } from '../logic/fitness';

const bar = 'h-6.5 text-[13px] leading-[26px] font-bold tabular-nums';

export function ThenNow({ data }: { data: AppData }) {
  const { from, to, rows } = thenNow(data);
  if (!from || rows.length === 0) return null;
  const better = rows.some((r) => r.now > r.then);
  return (
    <section className="card p-5">
      <h2 className="text-[22px] leading-tight font-extrabold tracking-tight text-balance">{!to ? 'Din start' : better ? 'Så mycket starkare är du' : 'Då och nu'}</h2>
      {to ? (
        <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-muted">
          <span className="flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-[4px] bg-ink" />{from}</span>
          <span className="flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-[4px] bg-accent" />Ökning till {to}</span>
        </p>
      ) : <p className="mt-1 text-sm text-muted">Efter nästa fystest ser du i orange hur mycket du har ökat.</p>}
      <ul className="mt-5 space-y-4">
        {rows.map(({ moment, then, now }) => {
          const unit = MOMENTS[moment].unit === 's' ? ' s' : '';
          const top = Math.max(then, now, 1);
          const more = now - then;
          return (
            <li key={moment}>
              <p className="flex items-baseline justify-between gap-2">
                <span className="text-[15px] font-semibold">{MOMENTS[moment].short}</span>
                {to && <span className={`font-extrabold tabular-nums ${more > 0 ? 'text-accent-text' : 'text-sm text-muted'}`}>{more > 0 ? `+${more}${unit}` : more < 0 ? `−${-more}${unit}` : 'Lika'}</span>}
              </p>
              {/* Siffrorna får alltid plats, även när skillnaden är en enda repetition. */}
              <div className="mt-1.5 flex gap-0.5 overflow-hidden rounded-lg">
                <div style={{ flex: `${Math.min(then, now) / top} 1 0%` }} className={`${bar} min-w-11 bg-ink pl-2.5 text-bg`}>{Math.min(then, now)}{unit}</div>
                {more !== 0 && <div style={{ flex: `${Math.abs(more) / top} 1 0%` }} className={`${bar} min-w-11 pr-2.5 text-right ${more > 0 ? 'bg-accent text-zinc-900' : 'bg-field text-muted'}`}>{top}{unit}</div>}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
