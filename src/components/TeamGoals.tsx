/* Gemensamt veckomål: extra antal utöver passen, summerat för hela gruppen. */
import { useEffect, useState, type FormEvent } from 'react';
import { Check, Medal, Plus, Trash2 } from 'lucide-react';
import { actions, useAppData } from '../state/store';
import { formatAmount, TEAM_GOALS } from '../data/teamGoals';
import { addDays, formatDate, isoWeek, todayKey } from '../logic/date';
import { teamTotals } from '../logic/team';
import type { Participant } from '../sync/types';
import { InfoButton } from './InfoButton';
import { showSaved } from './overlays';

export function TeamGoals({ rows, self, reliable }: { rows: Participant[]; self: Participant; reliable: boolean }) {
  const { extras } = useAppData();
  const [kind, setKind] = useState(TEAM_GOALS[0].id);
  const [value, setValue] = useState('');
  const today = todayKey();
  const week = isoWeek(today);
  const totals = teamTotals(rows, week.id);
  const mine = teamTotals([self], week.id);
  const last = teamTotals(rows, isoWeek(addDays(today, -7)).id);
  const selected = TEAM_GOALS.find((g) => g.id === kind)!;
  const entries = extras.filter((e) => e.date >= week.monday).reverse();
  const lastText = TEAM_GOALS.filter((g) => last[g.id] > 0).map((g) => `${g.name} ${formatAmount(last[g.id], g.unit)}`).join(' · ');

  const reached = TEAM_GOALS.filter((g) => totals[g.id] >= g.perPerson * rows.length).length;
  const helpers = rows.filter((r) => Object.values(r.weekExtras[week.id] ?? {}).some((n) => n > 0)).map((r) => r.name || 'Du');

  // Nådda veckor sparas, även om man öppnar appen först veckan därpå.
  useEffect(() => {
    if (!reliable) return;
    for (const id of [week.id, isoWeek(addDays(today, -7)).id]) {
      const sums = teamTotals(rows, id);
      const contributed = Object.values(self.weekExtras[id] ?? {}).some((n) => n > 0);
      if (contributed && TEAM_GOALS.every((g) => sums[g.id] >= g.perPerson * rows.length)) actions.addGoalWeek(id);
    }
  }, [reliable, JSON.stringify([totals, last])]);

  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!Number(value)) return;
    actions.addExtra(kind, Number(value));
    setValue('');
    (document.activeElement as HTMLElement | null)?.blur();
    showSaved();
  };

  return (
    <section aria-label="Gemensamt veckomål">
      <div className="card space-y-3.5 p-4">
        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold">Gemensamt veckomål</h2>
            <InfoButton topic="mal" />
          </div>
          <p className="text-xs text-muted">Hjälp varandra att slå det. Vecka {week.week}, extra utöver passen.</p>
        </div>
        {TEAM_GOALS.map((goal) => {
          const target = goal.perPerson * rows.length;
          const total = totals[goal.id];
          return (
            <div key={goal.id}>
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <p className="flex items-center gap-1.5 font-semibold">
                  {goal.name}{total >= target && <Check size={15} strokeWidth={2.25} className="text-green-600" aria-label="Målet är nått" />}
                </p>
                <p className="tabular-nums"><b>{formatAmount(total, goal.unit)}</b> <span className="text-muted">/ {formatAmount(target, goal.unit)}</span></p>
              </div>
              <div role="progressbar" aria-label={goal.name} aria-valuemin={0} aria-valuemax={target} aria-valuenow={Math.min(total, target)}
                className="mt-1.5 h-2 overflow-hidden rounded-full bg-field">
                <div className={`h-full rounded-full ${total >= target ? 'bg-green-600' : 'bg-accent'}`} style={{ width: `${Math.min(100, (total / target) * 100)}%` }} />
              </div>
              {mine[goal.id] > 0 && <p className="mt-1 text-xs text-muted">Varav du {formatAmount(mine[goal.id], goal.unit)}</p>}
            </div>
          );
        })}
        <div className="flex items-center gap-3 rounded-2xl bg-field p-3">
          <Medal size={20} strokeWidth={1.6} className={`shrink-0 ${reached === TEAM_GOALS.length ? 'text-green-600' : 'text-accent'}`} />
          <p className="text-xs">
            <b>{reached === TEAM_GOALS.length ? 'Veckomålet är nått.' : `${reached} av ${TEAM_GOALS.length} mål nådda.`}</b>{' '}
            {reached === TEAM_GOALS.length ? 'Alla som har bidragit får utmärkelsen.' : 'Klarar ni alla får alla som har bidragit en utmärkelse.'}
            {helpers.length > 0 && <span className="mt-0.5 block text-muted">Har bidragit: {helpers.join(', ')}</span>}
          </p>
        </div>
        {lastText && <p className="border-t border-line pt-3 text-xs text-muted">Förra veckan: {lastText}</p>}
      </div>

      <form onSubmit={add} className="card mt-2 p-4">
        <h3 className="text-sm font-bold">Lägg till extra för det gemensamma målet</h3>
        <div role="radiogroup" aria-label="Övning" className="mt-2 grid grid-cols-2 gap-1.5">
          {TEAM_GOALS.map((goal) => (
            <button key={goal.id} type="button" role="radio" aria-checked={kind === goal.id} onClick={() => setKind(goal.id)}
              className={`h-11 rounded-2xl text-sm font-semibold border ${kind === goal.id ? 'border-accent bg-accent/8' : 'border-transparent bg-field text-muted'}`}>
              {goal.name}
            </button>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          <input aria-label={selected.unit === 's' ? 'Sekunder' : 'Antal'} placeholder={selected.unit === 's' ? 'Sekunder' : 'Antal'}
            inputMode="numeric" pattern="[0-9]*" autoComplete="off" value={value}
            onChange={(e) => setValue(e.target.value.replace(/\D/g, '').slice(0, 4))}
            className="h-12 min-w-0 flex-1 rounded-2xl bg-field px-4 font-semibold tabular-nums" />
          <button type="submit" disabled={!Number(value)}
            className="flex h-12 items-center gap-1.5 rounded-2xl bg-ink px-4 font-semibold text-bg disabled:opacity-35">
            <Plus size={17} strokeWidth={2} /> Lägg till
          </button>
        </div>
        {entries.length > 0 && (
          <ul className="mt-3 divide-y divide-line border-t border-line">
            {entries.map((entry) => {
              const goal = TEAM_GOALS.find((g) => g.id === entry.kind);
              return goal && (
                <li key={entry.id} className="flex items-center justify-between gap-2 text-sm">
                  <span><b className="tabular-nums">+{formatAmount(entry.amount, goal.unit)}</b> {goal.name} <span className="text-muted">· {formatDate(entry.date)}</span></span>
                  <button type="button" aria-label={`Radera ${formatAmount(entry.amount, goal.unit)} ${goal.name}`} onClick={() => actions.removeExtra(entry.id)}
                    className="grid size-11 shrink-0 place-items-center text-muted">
                    <Trash2 size={16} strokeWidth={1.75} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </form>
    </section>
  );
}
