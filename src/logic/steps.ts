import type { AppData } from '../types';
import type { Participant } from '../sync/types';
import { addDays, isoWeek } from './date';
import { PROGRAM_DAYS } from './program';
import { startDay } from './scoring';

/**
 * Snitt av faktiska steg per dag och kalendervecka, utan tak.
 * Dagens steg räknas först när de är sparade. Passerade dagar utan steg räknas som 0, från och med startdagen.
 */
export function weeklyStepAverages(data: AppData, today: string): Record<string, number> {
  const weeks: Record<string, { sum: number; days: number }> = {};
  const from = startDay(data, today);
  const starts = [...data.history.map((h) => h.startDate), data.startDate];
  const dates = new Set(starts.flatMap((start) => Array.from({ length: PROGRAM_DAYS }, (_, i) => addDays(start, i))));
  for (const date of dates) {
    if (date > today) continue;
    const steps = data.days[date]?.steps;
    if (steps === undefined && (date === today || date < from)) continue;
    const week = (weeks[isoWeek(date).id] ??= { sum: 0, days: 0 });
    week.sum += steps ?? 0;
    week.days++;
  }
  return Object.fromEntries(
    Object.entries(weeks).map(([id, w]) => [id, Math.round(w.sum / w.days)]).filter(([, avg]) => avg as number > 0),
  );
}

/** Utmärkelsen Flest steg delas ut på tisdagen, när alla har hunnit fylla i söndagens steg. */
const AWARD_DELAY = 8;

/**
 * Hela veckor då den egna raden hade flest steg i snitt. Gäller dem som var med från måndagen, och bara när minst
 * två har gått. Ligger flera lika högst får alla de utmärkelsen. Raderna innehåller de senaste sex veckorna.
 */
export function stepWins(rows: Participant[], selfId: string, today: string): string[] {
  return [7, 14, 21, 28, 35].flatMap((back) => {
    const { id, monday } = isoWeek(addDays(today, -back));
    if (today < addDays(monday, AWARD_DELAY)) return [];
    const walked = rows.filter((r) => r.since && r.since <= monday && r.weekSteps[id] > 0);
    const most = Math.max(...walked.map((r) => r.weekSteps[id]));
    return walked.length > 1 && walked.some((r) => r.id === selfId && r.weekSteps[id] === most) ? [id] : [];
  });
}
