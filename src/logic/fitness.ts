import type { AppData, FitnessResult, TestDay, TestRef } from '../types';
import { addDays } from './date';
import { TEST_ORDER } from '../data/fitness';
import { TEST_DAYS } from './program';

const seasonOf = (data: AppData, season: number) => (season === data.season ? data : data.history.find((h) => h.season === season));
/** Testets egen dag. Ett missat test görs senare, i stället för den dagens pass. */
export const testDate = (data: AppData, { season, day }: TestRef): string => addDays((seasonOf(data, season) ?? data).startDate, day - 1);
export const testResult = (data: AppData, { season, day }: TestRef): FitnessResult | undefined => seasonOf(data, season)?.fitness?.[day];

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

/** Första, bästa och senaste resultatet per övning, över alla säsonger. Tomt under den första säsongen, som har en egen tabell. */
export function sinceStart(data: AppData): { moment: number; first: number; best: number; last: number }[] {
  const results = (fitness: AppData['fitness']) => TEST_DAYS.flatMap((day) => fitness[day] ?? []);
  const earlier = [...data.history].sort((a, b) => a.season - b.season).flatMap((h) => results(h.fitness ?? {}));
  const all = [...earlier, ...results(data.fitness)];
  if (earlier.length === 0 || all.length < 2) return [];
  return TEST_ORDER.flatMap((moment) => {
    // En övning som har lagts till senare saknas i äldre test.
    const values = all.flatMap((test) => test.values[moment] ?? []);
    return values.length > 0 ? [{ moment, first: values[0], best: Math.max(...values), last: values.at(-1)! }] : [];
  });
}

/** Säsongens första och senaste test, övning för övning. to saknas tills det finns två test. Halva burpees ingår inte längre i testet. */
export function thenNow(data: AppData): { from?: string; to?: string; rows: { moment: number; then: number; now: number }[] } {
  const fitness = withBaseline(data);
  const days = TEST_DAYS.filter((d) => fitness[d]);
  const [first] = days;
  if (!first) return { rows: [] };
  const last = days.at(-1)!;
  const then = fitness[first]!.values;
  const now = fitness[last]!.values;
  return {
    from: first === 1 && !data.fitness[1] ? 'Start' : `Dag ${first}`,
    to: last === first ? undefined : `dag ${last}`,
    // En övning som har lagts till senare saknas i äldre test.
    rows: TEST_ORDER.flatMap((moment) => (then[moment] === undefined || now[moment] === undefined ? [] : [{ moment, then: then[moment], now: now[moment] }])),
  };
}

/** Övningarna som har gått framåt sedan det föregående testet, störst förbättring i procent först. */
export const gains = (fitness: AppData['fitness'], day: TestDay): { moment: number; more: number }[] => {
  const earlier = TEST_DAYS.filter((d) => d < day && fitness[d]).at(-1);
  if (!earlier) return [];
  return TEST_ORDER.map((moment) => ({ moment, percent: improvement(fitness, day, moment) ?? 0, more: (fitness[day]?.values[moment] ?? 0) - (fitness[earlier]!.values[moment] ?? 0) }))
    .filter((g) => g.percent > 0).sort((a, b) => b.percent - a.percent).map(({ moment, more }) => ({ moment, more }));
};
