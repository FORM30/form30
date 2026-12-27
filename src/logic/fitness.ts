import type { AppData, TestDay } from '../types';
import { TEST_DAYS } from './program';

/** Procentuell förändring mot närmast föregående genomförda test, annars null. */
export function improvement(fitness: AppData['fitness'], day: TestDay, moment: number): number | null {
  const value = fitness[day]?.values[moment];
  const earlier = TEST_DAYS.filter((d) => d < day && fitness[d]).at(-1);
  const before = earlier ? fitness[earlier]!.values[moment] : 0;
  if (value === undefined || !before) return null;
  return Math.round(((value - before) / before) * 100);
}
