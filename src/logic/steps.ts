import type { AppData } from '../types';
import { addDays, isoWeek } from './date';
import { PROGRAM_DAYS } from './program';

/**
 * Snitt av faktiska steg per dag och kalendervecka, utan tak och utan Stegbank.
 * Dagens steg räknas först när de är sparade. Passerade dagar utan steg räknas som 0.
 */
export function weeklyStepAverages(data: AppData, today: string): Record<string, number> {
  const weeks: Record<string, { sum: number; days: number }> = {};
  const starts = [...data.history.map((h) => h.startDate), data.startDate];
  const dates = new Set(starts.flatMap((start) => Array.from({ length: PROGRAM_DAYS }, (_, i) => addDays(start, i))));
  for (const date of dates) {
    if (date > today) continue;
    const steps = data.days[date]?.steps;
    if (date === today && steps === undefined) continue;
    const week = (weeks[isoWeek(date).id] ??= { sum: 0, days: 0 });
    week.sum += steps ?? 0;
    week.days++;
  }
  return Object.fromEntries(
    Object.entries(weeks).map(([id, w]) => [id, Math.round(w.sum / w.days)]).filter(([, avg]) => avg as number > 0),
  );
}
