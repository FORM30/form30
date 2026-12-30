import type { AppData, FitnessResult } from '../types';
import { addDays, diffDays, isoWeek, todayKey } from './date';
import { withBaseline } from './fitness';
import { PROGRAM_DAYS, TEST_DAYS } from './program';
import { computeSeason, startDay, type SeasonState } from './scoring';
import { computeStats, type Stats } from './stats';

export interface DiplomaData {
  season: number;
  state: SeasonState;
  stats: Stats;
  /** Första och sista genomförda fystestet, om det finns minst två. Från säsong 2 är startvärdet det första. */
  tests: [FitnessResult, FitnessResult] | null;
}

/** Säsonger med färdigt diplom: avslutade där något är loggat, eller den nuvarande när dag 30 är genomförd. Inte de som slutade före personens startdag. */
export function finishedSeasons(data: AppData, today: string): number[] {
  const start = startDay(data, today);
  const done = data.history.filter((h) => (h.points > 0 || h.passes > 0) && start < addDays(h.startDate, PROGRAM_DAYS)).map((h) => h.season);
  const last = diffDays(data.startDate, today) === PROGRAM_DAYS - 1 && !!computeSeason(data, today).days[PROGRAM_DAYS - 1].done;
  return last ? [...done, data.season] : done;
}

/** Räknar bara det som hände under den valda säsongen. */
export function diplomaData(data: AppData, season: number): DiplomaData {
  const source = data.history.find((h) => h.season === season) ?? data;
  const { startDate } = source;
  const fitness = source.fitness ?? {};
  const end = addDays(startDate, PROGRAM_DAYS - 1);
  const inside = (date: string) => date >= startDate && date <= end;
  const scoped: AppData = {
    // joined bara om den egna startdagen ligger i säsongen, annars räknas den från sin första dag.
    ...data, season, startDate, fitness, history: [], joined: startDay(data, end) > startDate ? startDate : '',
    days: Object.fromEntries(Object.entries(data.days).filter(([date]) => inside(date))),
    activities: data.activities.filter((a) => inside(a.date)),
    passbank: data.passbank.filter((p) => inside(todayKey(new Date(p.createdAt)))),
    goalWeeks: data.goalWeeks.filter((w) => w >= isoWeek(startDate).id && w <= isoWeek(end).id),
    stepWins: data.stepWins.filter((w) => w.id >= isoWeek(startDate).id && w.id <= isoWeek(end).id),
  };
  const results = withBaseline(data, season, fitness);
  const tests = TEST_DAYS.flatMap((d) => (results[d] ? [results[d] as FitnessResult] : []));
  return {
    // Med alla säsonger, så att steg som följde med över ett säsongsbyte räknas likadant som i appen.
    season, state: computeSeason({ ...data, season, startDate, fitness }, end), stats: computeStats(scoped, end),
    tests: tests.length > 1 ? [tests[0], tests.at(-1)!] : null,
  };
}
