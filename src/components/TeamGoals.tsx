/* Gemensamt veckomål: extra antal utöver passen, summerat för hela gruppen. */
import { useEffect, useState, type FormEvent } from 'react';
import { Check, Medal, Plus, Trash2 } from 'lucide-react';
import { actions, useAppData } from '../state/store';
import { formatAmount, TEAM_GOALS } from '../data/teamGoals';
import { addDays, formatDate, isoWeek, todayKey } from '../logic/date';
import { teamTotals, teamWeek } from '../logic/team';
import type { Participant } from '../sync/types';
import { InfoButton } from './InfoButton';
import { showSaved } from './overlays';

export function TeamGoals({ rows, self, reliable }: { rows: Participant[]; self: Participant; reliable: boolean }) {
  const { extras } = useAppData();
  const [kind, setKind] = useState(TEAM_GOALS[0].id);
  const [value, setValue] = useState('');
  const today = todayKey();
  const week = isoWeek(today);
  const now = teamWeek(rows, week.monday);
  const before = teamWeek(rows, addDays(week.monday, -7));
  const mine = teamTotals([self], week.id);
  const selected = TEAM_GOALS.find((g) => g.id === kind)!;
  const entries = extras.filter((e) => e.date >= week.monday).reverse();
  const all = now.reached === TEAM_GOALS.length;
  // Radbrytning bara efter punkten.
  const lastText = before.goals.filter((g) => g.total > 0).map((g) => `${g.name} ${formatAmount(g.total, g.unit)}`.replaceAll(' ', '\u00a0')).join('\u00a0· ');

  // Nådda veckor sparas, även om man öppnar appen först veckan därpå.
  useEffect(() => {
    if (!reliable) return;
    for (const state of [now, before]) {
      if (state.reached === TEAM_GOALS.length && state.helpers.some((r) => r.id === self.id)) actions.addGoalWeek(state.id);
    }
  }, [reliable, JSON.stringify([now.goals, before.goals])]);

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
          <p className="text-xs text-muted">Hjälp varandra att nå det, utöver passen.<br />Vecka {week.week} · räknat på {now.active} {now.active === 1 ? 'aktiv deltagare' : 'aktiva deltagare'}</p>
        </div>
        {now.goals.map((goal) => (
          <div key={goal.id}>
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <p className="flex items-center gap-1.5 font-semibold">
                {goal.name}{goal.reached && <Check size={15} strokeWidth={2.25} className="text-green-600" aria-label="Målet är nått" />}
              </p>
              <p className="tabular-nums"><b>{formatAmount(goal.total, goal.unit)}</b> <span className="text-muted">/ {formatAmount(goal.target, goal.unit)}</span></p>
            </div>
            <div role="progressbar" aria-label={goal.name} aria-valuemin={0} aria-valuemax={goal.target} aria-valuenow={Math.min(goal.total, goal.target)}
              className="mt-1.5 h-2 overflow-hidden rounded-full bg-field">
              <div className={`h-full rounded-full ${goal.reached ? 'bg-green-600' : 'bg-accent'}`} style={{ width: `${Math.min(100, (goal.total / goal.target) * 100)}%` }} />
            </div>
            {mine[goal.id] > 0 && <p className="mt-1 text-xs text-muted">Varav du {formatAmount(mine[goal.id], goal.unit)}</p>}
          </div>
        ))}
        <div className="flex items-center gap-3 rounded-2xl bg-field p-3">
          <Medal size={20} strokeWidth={1.6} className={`shrink-0 ${all ? 'text-green-600' : 'text-accent'}`} />
          <p className="text-xs">
            <b>{all ? 'Veckomålet är nått.' : `${now.reached} av ${TEAM_GOALS.length} mål nådda.`}</b>{' '}
            {all ? 'Alla som har bidragit får utmärkelsen.' : 'Klarar ni alla får alla som har bidragit en utmärkelse.'}
            {now.helpers.length > 0 && <span className="mt-0.5 block text-muted">Har bidragit: {now.helpers.map((r) => r.name || 'Du').join(', ')}</span>}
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
