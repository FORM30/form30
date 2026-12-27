import type { AppData } from '../types';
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
