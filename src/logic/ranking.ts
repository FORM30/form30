/* Topplistans ordning. Vid lika avgör stegen, och i steglistan poängen. */
import type { Participant } from '../sync/types';

export type Metric = 'Poäng' | 'Pass' | 'Steg';
export interface Ranked { row: Participant; place: number; value: number; points: number; steps: number }

/** week är en ISO-vecka, eller null för de senaste 30 dagarna. */
export function rank(rows: Participant[], metric: Metric, week: string | null): Ranked[] {
  const list = rows.map((row) => {
    // En äldre version skickar inte de senaste 30 dagarna. Då används hela omgången.
    const sum = week ? { ...(row.weeks[week] ?? { points: 0, passes: 0 }), steps: row.weekSteps[week] ?? 0 }
      : row.month ?? { points: row.points, passes: row.passes, steps: row.averageSteps };
    const value = metric === 'Steg' ? sum.steps : metric === 'Pass' ? sum.passes : sum.points;
    return { row, value, points: sum.points, steps: sum.steps, second: metric === 'Steg' ? sum.points : sum.steps };
  }).sort((a, b) => b.value - a.value || b.second - a.second || a.row.name.localeCompare(b.row.name, 'sv'));
  return list.map(({ second, ...item }) => ({
    ...item, place: list.findIndex((o) => o.value === item.value && o.second === second) + 1,
  }));
}
