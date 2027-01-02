/* Statistik över alla omgångar. Används av Utveckling, topplistan och utmärkelserna. */
import type { AppData, FitnessResult, LoggedActivity } from '../types';
import { EXTRA_NAME, standardMinutes } from '../data/activities';
import { TEST_MINUTES } from '../data/fitness';
import { addDays, diffDays, isoWeek, todayKey, weekdayIndex } from './date';
import { PROGRAM_DAYS, TEST_DAYS } from './program';
import { asSeason, canRecord, computeSeason, LATE_DAYS, type DayState } from './scoring';

/** Alla dagar från första omgången till och med den nuvarande. */
export function timeline(data: AppData, today: string): DayState[] {
  const earlier = data.history.flatMap((h) => {
    const after = addDays(h.startDate, PROGRAM_DAYS);
    return computeSeason(asSeason(data, h), today > after ? today : after).days;
  });
  return [...earlier, ...computeSeason(data, today).days];
}

/** Omgången som ett datum hör till, och dagens nummer i den. */
export function locate(data: AppData, date: string): { season: number; startDate: string; day: number } {
  const source = data.history.find((h) => date >= h.startDate && date < addDays(h.startDate, PROGRAM_DAYS)) ?? data;
  return { season: source.season, startDate: source.startDate, day: diffDays(source.startDate, date) + 1 };
}

/** Missade dagar som kan tas igen nu, den äldsta först. Sjukdagar räknas inte som missade, och ett fystest som väntar går före. */
export const missedDays = (data: AppData, today: string): DayState[] =>
  timeline(data, today).filter((d) => d.date < today && d.date >= addDays(today, -LATE_DAYS) && !d.done && !d.sick && !d.locked && !d.before);

/** Dagen med det fystest som går före de låsta passen. */
export const waitingTest = (data: AppData, today: string): DayState | undefined =>
  (today < data.startDate ? undefined : timeline(data, today).find((d) => d.test && !d.done && canRecord(1 + diffDays(today, d.date), 1)));

export interface WeekSummary {
  points: number;
  passes: number;
  /** En bit per genomförd dag, måndag är den lägsta. */
  done: number;
}

/** Dagar som hör till personens tid i gruppen. Steg från en dag före startdagen räknas också. */
export const takenPart = (days: DayState[]): DayState[] => days.filter((d) => !d.before || d.steps > 0);

export function weekSummaries(days: DayState[]): Record<string, WeekSummary> {
  const weeks: Record<string, WeekSummary> = {};
  for (const d of days) {
    const week = (weeks[isoWeek(d.date).id] ??= { points: 0, passes: 0, done: 0 });
    week.points += d.points;
    if (!d.done) continue;
    week.passes++;
    week.done |= 1 << weekdayIndex(d.date);
  }
  return weeks;
}

export const MONTH_DAYS = 30;

/** Senaste 30 dagarna, med i dag. Pass som gjorts i förväg räknas med. */
export function monthSummary(days: DayState[], today: string): { points: number; passes: number; steps: number } {
  const from = addDays(today, 1 - MONTH_DAYS);
  const recent = takenPart(days).filter((d) => d.date >= from);
  // Samma regel som för veckans snitt: i dag räknas när stegen är sparade, tidigare dagar alltid.
  const walked = recent.filter((d) => d.date < today || (d.date === today && d.steps > 0));
  return {
    points: recent.reduce((sum, d) => sum + d.points, 0),
    passes: recent.filter((d) => d.done).length,
    steps: walked.length ? Math.round(walked.reduce((sum, d) => sum + d.steps, 0) / walked.length) : 0,
  };
}

/** Extra träning, även det som sparades i eller användes från den tidigare Passbanken. Var och en räknas en gång. */
export function extraSessions(data: AppData): LoggedActivity[] {
  const reserves = [...data.passbank, ...Object.values(data.days).flatMap((d) => (d.pass?.reserve ? [d.pass.reserve] : []))];
  const all = [...data.activities, ...reserves.map((r) => ({
    id: r.id, date: todayKey(new Date(r.createdAt)), name: r.name ?? EXTRA_NAME, minutes: r.minutes ?? standardMinutes(r.mode),
  }))];
  return [...new Map(all.map((s) => [s.id, s])).values()].sort((a, b) => a.date.localeCompare(b.date));
}

export interface Stats {
  minutes: number;
  /** Andel genomförda av de dagar som har passerat, i procent. */
  completion: number;
  bestStreak: number;
  averageSteps: number;
  maxSteps: number;
  totalSteps: number;
  passes: number;
  /** Poängen under den bästa säsongen. */
  seasonPoints: number;
  early: number;
  perfectWeeks: number;
  bestStepWeek: number;
  comebacks: number;
  goalWeeks: number;
  stepWins: number;
  bestImprovement: number;
  bestPushUps: number;
  bestSitUps: number;
  bestPlank: number;
  activity(name: string): number;
}

export function computeStats(data: AppData, today: string): Stats {
  const days = takenPart(timeline(data, today));
  const past = days.filter((d) => d.date < today || (d.date === today && (d.done || d.steps > 0)));
  const sessions = extraSessions(data);
  const own = days.filter((d) => !d.before);
  const passed = own.filter((d) => d.date < today || (d.date === today && d.done));

  let streak = 0;
  let bestStreak = 0;
  let comebacks = 0;
  let missed = false;
  for (const d of own.filter((x) => x.date <= today || x.done)) {
    if (d.done) {
      streak++;
      if (missed) comebacks++;
      missed = false;
      bestStreak = Math.max(bestStreak, streak);
    } else if (!d.sick && d.date < today) {
      streak = 0;
      // En dag som fortfarande kan tas igen är inte missad än. Annars försvinner utmärkelsen när den tas igen.
      missed ||= diffDays(d.date, today) > LATE_DAYS;
    }
  }

  const weeks = Object.values(weekSummaries(days));
  const stepWeeks = new Map<string, number[]>();
  for (const d of days) {
    const { id, monday } = isoWeek(d.date);
    if (addDays(monday, 6) < today) stepWeeks.set(id, [...(stepWeeks.get(id) ?? []), d.steps]);
  }
  const fullWeeks = [...stepWeeks.values()].filter((w) => w.length === 7).map((w) => w.reduce((a, b) => a + b, 0) / 7);

  const seasons = [...data.history.map((h) => h.fitness ?? {}), data.fitness];
  const tests = seasons.flatMap((s) => TEST_DAYS.flatMap((d) => (s[d] ? [s[d] as FitnessResult] : []))).map((t) => t.values);
  const best = (i: number) => Math.max(0, ...tests.map((v) => v[i]));
  const gains = tests.slice(1).flatMap((v, i) => v.map((n, m) => (tests[i][m] ? ((n - tests[i][m]) / tests[i][m]) * 100 : 0)));

  const totalSteps = past.reduce((sum, d) => sum + d.steps, 0);
  const passMinutes = Object.values(data.days).reduce((sum, d) => (d.pass?.kind === 'pass' ? sum + standardMinutes(d.pass.mode) : sum), 0);
  const early = Object.values(data.days).filter((d) => {
    if (d.pass?.kind !== 'pass' || !d.pass.at) return false;
    const hour = new Date(d.pass.at).getHours();
    return hour >= 4 && hour < 7;
  }).length;

  return {
    minutes: passMinutes + tests.length * TEST_MINUTES + sessions.reduce((sum, s) => sum + s.minutes, 0),
    completion: passed.length ? Math.round((passed.filter((d) => d.done).length / passed.length) * 100) : 0,
    bestStreak, comebacks, early, totalSteps,
    averageSteps: past.length ? Math.round(totalSteps / past.length) : 0,
    maxSteps: Math.max(0, ...past.map((d) => d.steps)),
    passes: days.filter((d) => d.done).length,
    seasonPoints: Math.max(computeSeason(data, today).points, ...data.history.map((h) => h.points)),
    perfectWeeks: weeks.filter((w) => w.done === 0b1111111).length,
    bestStepWeek: Math.round(Math.max(0, ...fullWeeks)),
    goalWeeks: data.goalWeeks.length,
    stepWins: data.stepWins.length,
    bestImprovement: Math.round(Math.max(0, ...gains)),
    bestPushUps: best(0), bestSitUps: best(1), bestPlank: best(2),
    activity: (name) => sessions.filter((s) => s.name === name).length,
  };
}
