import type { AppData } from '../types';
import type { Participant } from '../sync/types';
import { TEAM_GOALS } from '../data/teamGoals';
import { addDays, isoWeek } from './date';

export type WeekExtras = Record<string, Record<string, number>>;

/** Egna extra antal per kalendervecka. Bara de senaste sex veckorna skickas till gruppen. */
export function weekExtras(data: AppData, today: string): WeekExtras {
  const from = addDays(isoWeek(today).monday, -35);
  const weeks: WeekExtras = {};
  for (const entry of data.extras) {
    if (entry.date < from || entry.date > today) continue;
    const week = (weeks[isoWeek(entry.date).id] ??= {});
    week[entry.kind] = (week[entry.kind] ?? 0) + entry.amount;
  }
  return weeks;
}

/** Gruppens summa per moment för en vecka. */
export const teamTotals = (rows: { weekExtras: WeekExtras }[], week: string): Record<string, number> =>
  Object.fromEntries(TEAM_GOALS.map((g) => [g.id, rows.reduce((sum, r) => sum + (r.weekExtras[week]?.[g.id] ?? 0), 0)]));

const contributed = (r: { weekExtras: WeekExtras }, week: string): boolean => Object.values(r.weekExtras[week] ?? {}).some((n) => n > 0);

/**
 * Så många som veckans mål räknas på: de som har loggat något den veckan eller veckan före, och de som började den veckan.
 * Då går målet att nå även om någon slutar. month saknas tills appen har öppnats efter en ny start för alla, så den som
 * aldrig kommer tillbaka räknas inte.
 */
export function activeCount(rows: Participant[], monday: string): number {
  const weeks = [monday, addDays(monday, -7)].map((day) => isoWeek(day).id);
  const active = rows.filter((r) => (r.month && r.since >= monday && r.since <= addDays(monday, 6))
    || weeks.some((id) => (r.weeks[id]?.points ?? 0) > 0 || (r.weekSteps[id] ?? 0) > 0 || contributed(r, id)));
  return Math.max(1, active.length);
}

/** Läget för en vecka: summan, målet och om det är nått, för varje övning. */
export function teamWeek(rows: Participant[], monday: string) {
  const id = isoWeek(monday).id;
  const totals = teamTotals(rows, id);
  const active = activeCount(rows, monday);
  const goals = TEAM_GOALS.map((goal) => ({ ...goal, total: totals[goal.id], target: goal.perPerson * active, reached: totals[goal.id] >= goal.perPerson * active }));
  return { id, active, goals, reached: goals.filter((g) => g.reached).length, helpers: rows.filter((r) => contributed(r, id)) };
}
