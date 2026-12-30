import type { AppData, FitnessResult, SeasonSummary, TestRef } from '../types';
import { addDays, diffDays } from './date';
import { isFitnessDay, PROGRAM_DAYS, TEST_DAYS } from './program';

export const STEP_GOAL = 10_000;
export const MAX_STEP_POINTS = 50;
export const PASS_POINTS = 100;
export const MAX_DAY_POINTS = PASS_POINTS + MAX_STEP_POINTS;

/** Så många dagar i förväg kan ett pass genomföras och räknas på sin egen dag. */
export const ADVANCE_DAYS = 2;
/** Så många dagar i efterhand kan ett missat pass tas igen, för färre poäng än i tid. */
export const LATE_DAYS = 2;
/** late: dagar efter passets egen dag. 100 p i tid, 90 p dagen efter och 80 p två dagar efter. */
export const pointsForPass = (late = 0): number => (late > LATE_DAYS ? 0 : PASS_POINTS - 10 * Math.max(0, late));
export const NEXT_SEASON_DAY = 21;

/** Passet räknas om det görs högst två dagar före eller efter sin dag, men aldrig före dag 1. */
export const canRecord = (day: number, today: number): boolean => today >= 1 && day >= today - LATE_DAYS && day <= today + ADVANCE_DAYS;

export type DoneKind = 'pass' | 'test' | 'reserve';

export interface DayState {
  day: number;
  date: string;
  steps: number;
  stepPoints: number;
  passPoints: number;
  points: number;
  done: DoneKind | null;
  /** Genomfört i efterhand. */
  late: boolean;
  sick: boolean;
  /** Fystestet som ska göras den här dagen, eller som har gjorts. */
  test: TestRef | null;
  /** Passet öppnas först när ett tidigare fystest är gjort. */
  locked: boolean;
}

export interface SeasonState {
  /** Dagens nummer i omgången. Under 1 före start och över 30 efter avslut. */
  today: number;
  days: DayState[];
  points: number;
  passes: number;
  streak: number;
  /** Datum för den senaste dag som håller streaken vid liv. */
  streakDate: string | null;
  /** Nästa säsong visas från och med dag 21. Den börjar av sig själv efter dag 30. */
  nextSeasonVisible: boolean;
}

export const dayNumber = (startDate: string, date: string): number => diffDays(startDate, date) + 1;

/** 5 p för varje hela 1 000 steg, högst 50 p. Varje dag räknas för sig. */
export const stepPoints = (steps: number): number =>
  Math.floor(Math.min(steps, STEP_GOAL) / 1000) * (MAX_STEP_POINTS / (STEP_GOAL / 1000));

/** Avslutade säsonger som redan är uträknade, så länge samma dagar och samma historik gäller. Annars räknas varje säsong om för varje senare säsong. */
let known: { days: AppData['days']; history: AppData['history']; seasons: Map<string, SeasonState | null> } | null = null;

/** En tidigare säsong i samma form som den nuvarande. */
export const asSeason = (data: AppData, h: SeasonSummary): AppData => ({ ...data, season: h.season, startDate: h.startDate, fitness: h.fitness ?? {} });

/** Säsongen som slutade dagen före den här. Omgångarna följer direkt på varandra. */
const seasonBefore = (data: AppData) => data.history.find((h) => addDays(h.startDate, PROGRAM_DAYS) === data.startDate);

function previousSeason(data: AppData): SeasonState | null {
  if (known?.days !== data.days || known.history !== data.history) known = { days: data.days, history: data.history, seasons: new Map() };
  const { seasons } = known;
  if (!seasons.has(data.startDate)) {
    const before = seasonBefore(data);
    seasons.set(data.startDate, before ? computeSeason(asSeason(data, before), data.startDate) : null);
  }
  return seasons.get(data.startDate) ?? null;
}

interface PlacedTest {
  ref: TestRef;
  /** Testets egen dag. */
  own: string;
  /** Dagen där testet ligger nu. */
  on: string;
  result?: FitnessResult;
  /** Spärrar passen från testets egen dag tills det är gjort. */
  blocks: boolean;
}

/** Så nära nästa fystest görs inte ett missat, för då blir det två tätt efter varandra. */
const TEST_GAP = 3;

/**
 * Säsongens fystest och det sista från förra säsongen, med dagen där vart och ett ligger. Ett missat test ersätter
 * dagens pass tills det är gjort. Schemat i övrigt flyttas inte. Den som redan har kört pass efter testets dag, i en
 * äldre version eller i barnläge, tvingas inte göra det i efterhand.
 */
function placeTests(data: AppData, today: string): PlacedTest[] {
  const before = seasonBefore(data);
  const all = [
    ...(before ? [{ ref: { season: before.season, day: 30 } as TestRef, start: before.startDate, result: before.fitness?.[30] }] : []),
    ...TEST_DAYS.map((day) => ({ ref: { season: data.season, day }, start: data.startDate, result: data.fitness[day] })),
  ];
  return all.flatMap(({ ref, start, result }) => {
    const own = addDays(start, ref.day - 1);
    if (result) return [{ ref, own, on: result.date ?? own, result, blocks: false }];
    if (!isFitnessDay(data.mode, ref.day, ref.season)) return [];
    const next = addDays(own, ref.day === 1 ? 14 : 15);
    const passed = Object.entries(data.days).some(([date, log]) => date >= own && log.pass);
    const blocks = !passed && diffDays(today, next) > TEST_GAP;
    return [{ ref, own, on: blocks && own < today ? today : own, blocks }];
  });
}

export function computeSeason(data: AppData, todayDate: string): SeasonState {
  const today = dayNumber(data.startDate, todayDate);
  const previous = previousSeason(data);
  const tests = placeTests(data, todayDate);

  const days: DayState[] = Array.from({ length: PROGRAM_DAYS }, (_, i) => {
    const day = i + 1;
    const date = addDays(data.startDate, i);
    const log = data.days[date];
    const test = tests.find((t) => t.on === date);
    // Ett test som ersatte dagens pass är gjort i tid. På sin egen dag räknas det som andra pass, och efter
    // två dagar sparas det bara för resultatets skull.
    const testLate = test?.result && (test.result.date ? 0 : test.result.late ?? 0);
    const tested = testLate !== undefined && pointsForPass(testLate) > 0;
    const late = (tested ? testLate : log?.pass?.late) ?? 0;
    const done: DoneKind | null = tested ? 'test' : log?.pass ? log.pass.kind : null;
    const steps = day <= today ? log?.steps ?? 0 : 0;
    const walked = stepPoints(steps);
    const passPoints = done ? pointsForPass(late) : 0;
    return {
      day, date, steps,
      stepPoints: walked,
      passPoints,
      points: walked + passPoints,
      done,
      late: !!done && late > 0,
      sick: !done && !!log?.sick,
      test: test?.ref ?? null,
      locked: !done && canRecord(day, today) && tests.some((t) => t.blocks && t.own <= date && t.on !== date),
    };
  });

  let streak = 0;
  let streakDate: string | null = null;
  let broken = false;
  for (let day = Math.min(today, PROGRAM_DAYS); day >= 1; day--) {
    const d = days[day - 1];
    if (d.done) streak++;
    else if (!d.sick) {
      if (day === today) continue;
      broken = true;
      break;
    }
    streakDate ??= d.date;
  }
  // Hela vägen till dag 1 utan avbrott: streaken fortsätter bakåt i förra säsongen.
  if (!broken && today >= 1 && previous) {
    streak += previous.streak;
    streakDate ??= previous.streakDate;
  }
  // Pass som gjorts i förväg håller streaken vid liv även de dagarna.
  if (streakDate === todayDate) {
    for (let day = today + 1; day <= PROGRAM_DAYS && days[day - 1].done; day++) streakDate = days[day - 1].date;
  }

  return {
    today,
    days,
    points: days.reduce((sum, d) => sum + d.points, 0),
    passes: days.filter((d) => d.done).length,
    streak,
    streakDate,
    nextSeasonVisible: today >= NEXT_SEASON_DAY,
  };
}

export interface Standing {
  /** Summan av alla säsonger. */
  points: number;
  passes: number;
  /** Poäng per dag sedan start, med en decimal. Dagens datum räknas när dagen har gett poäng. */
  average: number;
}

export function standing(data: AppData, season: SeasonState): Standing {
  const before = data.history.reduce((sum, h) => ({ points: sum.points + h.points, passes: sum.passes + h.passes }), { points: 0, passes: 0 });
  const elapsed = season.days.filter((d) => d.day < season.today || (d.day === season.today && d.points > 0));
  const count = data.history.length * PROGRAM_DAYS + elapsed.length;
  const earned = before.points + elapsed.reduce((sum, d) => sum + d.points, 0);
  return {
    points: before.points + season.points,
    passes: before.passes + season.passes,
    average: count ? Math.round((earned / count) * 10) / 10 : 0,
  };
}
