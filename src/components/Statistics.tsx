import type { DayState } from '../logic/scoring';
import { isoWeek, todayKey } from '../logic/date';
import { weekSummaries, type Stats } from '../logic/stats';

const number = (n: number) => n.toLocaleString('sv-SE');
const duration = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60 ? `${minutes % 60} min` : ''}`.trim());

export function Statistics({ stats, days }: { stats: Stats; days: DayState[] }) {
  const items: [string, string][] = [
    ['Träningstid', duration(stats.minutes)],
    ['Genomförda dagar', `${stats.completion} %`],
    ['Längsta streak', `${stats.bestStreak} ${stats.bestStreak === 1 ? 'dag' : 'dagar'}`],
    ['Steg per dag', number(stats.averageSteps)],
    ['Flest steg en dag', number(stats.maxSteps)],
    ['Steg totalt', number(stats.totalSteps)],
  ];
  // Omgångens veckor. Kommande veckor visas tomma.
  const summaries = weekSummaries(days);
  const weeks = [...new Map(days.map((d) => isoWeek(d.date)).map((w) => [w.id, w])).values()].slice(-6);
  const max = Math.max(1, ...weeks.map((w) => summaries[w.id].points));
  const current = isoWeek(todayKey()).id;

  return (
    <section className="card p-4">
      <h2 className="font-bold">Statistik</h2>
      <dl className="mt-3 grid grid-cols-3 gap-x-3 gap-y-4">
        {items.map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse justify-end">
            <dt className="text-[11px] leading-tight text-muted">{label}</dt>
            <dd className="font-extrabold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <h3 className="mt-5 border-t border-line pt-4 text-sm font-bold">Poäng per vecka</h3>
      <ul className="mt-3 space-y-2">
        {weeks.map((w) => (
          <li key={w.id} className="grid grid-cols-[38px_1fr_52px] items-center gap-2 text-xs">
            <span className={w.id === current ? 'font-bold' : 'text-muted'}>v. {w.week}</span>
            <span className="h-2.5 overflow-hidden rounded-full bg-field">
              <span className="block h-full rounded-full bg-accent" style={{ width: `${(summaries[w.id].points / max) * 100}%` }} />
            </span>
            <span className="text-right font-bold tabular-nums">{w.id > current ? '–' : `${number(summaries[w.id].points)} p`}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
