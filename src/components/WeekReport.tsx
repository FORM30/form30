/* Förra veckan i korthet. Visas en gång när en ny vecka börjar. */
import { Trophy } from 'lucide-react';
import type { AppData } from '../types';
import type { Participant } from '../sync/types';
import { addDays, formatDate, isoWeek } from '../logic/date';
import { takenPart, timeline, weekSummaries } from '../logic/stats';
import { rank } from '../logic/ranking';
import { teamWeek } from '../logic/team';
import { weeklyStepAverages } from '../logic/steps';
import { TEAM_GOALS } from '../data/teamGoals';

const list = new Intl.ListFormat('sv-SE', { type: 'conjunction' });
const number = (n: number) => n.toLocaleString('sv-SE');

/** Förra veckan ska summeras om den ingick i en omgång och inte redan har visats. */
export function weekToReport(data: AppData, today: string): string | null {
  const last = isoWeek(addDays(today, -7)).id;
  return data.weekReport && data.seenWeek !== last && weekSummaries(takenPart(timeline(data, today)))[last] ? last : null;
}

export function WeekReport({ data, rows, today, onClose }: { data: AppData; rows: Participant[]; today: string; onClose(): void }) {
  const { id, week, monday } = isoWeek(addDays(today, -7));
  const days = takenPart(timeline(data, today));
  const summaries = weekSummaries(days);
  const mine = summaries[id];
  const before = summaries[isoWeek(addDays(today, -14)).id];
  const length = days.filter((d) => !d.before && isoWeek(d.date).id === id).length;
  const steps = weeklyStepAverages(data, today)[id] ?? 0;
  const sunday = addDays(monday, 6);
  /** Stegen räknas bara in om de skrivs in, så påminn den som brukar göra det. */
  const missing = steps > 0 && sunday === addDays(today, -1) && data.days[sunday]?.steps === undefined;
  const difference = before ? mine.points - before.points : null;

  const group = rows.length > 1 ? rows : [];
  const ranked = rank(group, 'Poäng', id).filter((r) => r.value > 0);
  const first = ranked.filter((r) => r.place === 1);
  /** Den egna raden ligger alltid sist i listan, se App.tsx. */
  const place = ranked.find((r) => r.row === rows.at(-1))?.place;
  const won = place === 1 && first.length === 1;
  const top = first[0]?.value ?? 0;
  const winners = top > 0 ? first.map((r) => r.row.name || 'Du') : [];
  const { reached } = teamWeek(rows, monday);

  return (
    <div className="app-height fixed inset-x-0 top-0 z-50 grid place-items-center overflow-y-auto bg-black/60 p-6">
      <div role="dialog" aria-modal="true" aria-label="Veckosummering" className="card w-full max-w-sm p-6">
        <p className="text-sm font-bold text-accent-text">Vecka {week} · {formatDate(monday)} – {formatDate(addDays(monday, 6))}</p>
        <p className="mt-2 text-5xl font-extrabold tabular-nums">{number(mine.points)} <span className="text-xl text-muted">p</span></p>
        {difference !== null && (
          <p className="mt-1 text-sm text-muted">
            {difference === 0 ? 'Samma som veckan innan' : `${number(Math.abs(difference))} p ${difference > 0 ? 'mer' : 'mindre'} än veckan innan`}
          </p>
        )}
        <dl className="mt-4 grid grid-cols-2 gap-2">
          {[['Pass', `${mine.passes} av ${length}`], ['Steg per dag', number(steps)]].map(([label, value]) => (
            <div key={label} className="rounded-2xl bg-field px-3 py-2.5">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="text-lg font-extrabold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        {winners.length > 0 && (
          <div className="mt-2 flex items-center gap-3 rounded-2xl bg-accent/10 p-3">
            <Trophy size={20} strokeWidth={1.6} className="shrink-0 text-accent" />
            <p className="text-sm">
              {won ? <b>Du vann veckan</b> : <>Flest poäng: <b>{list.format(winners)}</b>, {number(top)} p</>}
              {place && <span className="block text-xs text-muted">{won ? `Flest poäng av ${ranked.length}` : `Du kom på plats ${place} av ${ranked.length}`}</span>}
            </p>
          </div>
        )}
        {reached > 0 && <p className="mt-3 text-sm text-muted">Veckomålet: {reached} av {TEAM_GOALS.length} mål nådda tillsammans.</p>}
        {missing && <p className="mt-3 text-sm text-muted">Söndagens steg saknas. Fyll i dem under Träna.</p>}
        <button data-back onClick={onClose} className="mt-5 h-12 w-full rounded-2xl bg-accent font-semibold text-white">Börja nya veckan</button>
      </div>
    </div>
  );
}
