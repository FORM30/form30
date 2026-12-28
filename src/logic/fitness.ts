import type { AppData, FitnessResult, TestDay } from '../types';
import { TEST_DAYS } from './program';

/** Startvärdet från säsong 2: det senaste testet från en tidigare säsong. */
export const baseline = (data: AppData, season: number): FitnessResult | undefined =>
  data.history.filter((h) => h.season < season).sort((a, b) => a.season - b.season)
    .flatMap((h) => TEST_DAYS.flatMap((day) => h.fitness?.[day] ?? [])).at(-1);

/** Säsongens tester, med startvärdet på dag 1 när dagen inte har något eget test. */
export function withBaseline(data: AppData, season = data.season, fitness = data.fitness): AppData['fitness'] {
  const start = fitness[1] ?? baseline(data, season);
  return start ? { ...fitness, 1: start } : fitness;
}

/** Procentuell förändring mot närmast föregående genomförda test, annars null. */
export function improvement(fitness: AppData['fitness'], day: TestDay, moment: number): number | null {
  const value = fitness[day]?.values[moment];
  const earlier = TEST_DAYS.filter((d) => d < day && fitness[d]).at(-1);
  const before = earlier ? fitness[earlier]!.values[moment] : 0;
  if (value === undefined || !before) return null;
  return Math.round(((value - before) / before) * 100);
}
