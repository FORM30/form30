import type { AppData } from '../types';
import { addDays, diffDays, isoWeek } from './date';
import { PROGRAM_DAYS, isTestDay } from './program';

export const STEP_GOAL = 10_000;
export const MAX_STEP_POINTS = 50;
export const PASS_POINTS = 100;
export const MAX_DAY_POINTS = PASS_POINTS + MAX_STEP_POINTS;

/** Så många dagar i förväg kan ett pass genomföras och räknas på sin egen dag. */
export const ADVANCE_DAYS = 2;
/** Så många dagar i efterhand kan ett missat pass tas igen, för färre poäng än i tid. */
export const LATE_DAYS = 2;
export const LATE_POINTS = 80;
/** late: dagar efter passets egen dag. */
export const pointsForPass = (late = 0): number => (late <= 0 ? PASS_POINTS : late <= LATE_DAYS ? LATE_POINTS : 0);
export const NEXT_SEASON_DAY = 21;

/** Passet räknas om det görs högst två dagar före eller efter sin dag. */
export const canRecord = (day: number, today: number): boolean => day >= today - LATE_DAYS && day <= today + ADVANCE_DAYS;

export type DoneKind = 'pass' | 'test' | 'reserve';

export interface DayState {
  day: number;
  date: string;
  steps: number;
  /** Steg efter påfyllnad från Stegbanken, högst 10 000. */
  counted: number;
  /** Steg som har fyllts på från Stegbanken. */
  fromBank: number;
  stepPoints: number;
  passPoints: number;
  points: number;
  done: DoneKind | null;
  /** Genomfört i efterhand. */
  late: boolean;
  sick: boolean;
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
  /** Outnyttjade steg i innevarande veckas Stegbank. */
  stepBank: number;
  /** Nästa säsong visas från och med dag 21. Den börjar av sig själv efter dag 30. */
  nextSeasonVisible: boolean;
}

export const dayNumber = (startDate: string, date: string): number => diffDays(startDate, date) + 1;

/** 5 p för varje hela 1 000 steg, högst 50 p. */
export const stepPoints = (counted: number): number =>
  Math.floor(Math.min(counted, STEP_GOAL) / 1000) * (MAX_STEP_POINTS / (STEP_GOAL / 1000));

/** Avslutade säsonger som redan är uträknade, så länge samma dagar och samma historik gäller. Annars räknas varje säsong om för varje senare säsong. */
let known: { days: AppData['days']; history: AppData['history']; seasons: Map<string, SeasonState | null> } | null = null;

/** Säsongen som slutade dagen före den här. Omgångarna följer direkt på varandra. */
function previousSeason(data: AppData): SeasonState | null {
  if (known?.days !== data.days || known.history !== data.history) known = { days: data.days, history: data.history, seasons: new Map() };
  const { seasons } = known;
  if (!seasons.has(data.startDate)) {
    const before = data.history.find((h) => addDays(h.startDate, PROGRAM_DAYS) === data.startDate);
    seasons.set(data.startDate, before ? computeSeason({ ...data, startDate: before.startDate, fitness: before.fitness ?? {} }, data.startDate) : null);
  }
  return seasons.get(data.startDate) ?? null;
}

export function computeSeason(data: AppData, todayDate: string): SeasonState {
  const today = dayNumber(data.startDate, todayDate);
  const previous = previousSeason(data);

  const days: DayState[] = Array.from({ length: PROGRAM_DAYS }, (_, i) => {
    const day = i + 1;
    const date = addDays(data.startDate, i);
    const log = data.days[date];
    const test = isTestDay(day) ? data.fitness[day] : undefined;
    // Ett fystest som gjordes för sent sparas för resultatets skull, men dagen räknas inte.
    const tested = !!test && pointsForPass(test.late) > 0;
    const late = (tested ? test.late : log?.pass?.late) ?? 0;
    const done: DoneKind | null = tested ? 'test' : log?.pass ? log.pass.kind : null;
    const steps = day <= today ? log?.steps ?? 0 : 0;
    return {
      day, date, steps,
      counted: Math.min(steps, STEP_GOAL),
      fromBank: 0,
      stepPoints: 0,
      passPoints: done ? pointsForPass(late) : 0,
      points: 0,
      done,
      late: !!done && late > 0,
      sick: !done && !!log?.sick,
    };
  });

  let stepBank = 0;
  // Stegbanken följer kalenderveckan, måndag till söndag.
  const currentWeek = isoWeek(todayDate).id;
  const passed = days.filter((d) => d.day <= today);
  for (const id of new Set(passed.map((d) => isoWeek(d.date).id))) {
    const week = passed.filter((d) => isoWeek(d.date).id === id);
    // Bytte säsongen mitt i veckan följer överskottet från veckans första dagar med.
    let surplus = week.reduce((sum, d) => sum + Math.max(0, d.steps - STEP_GOAL), 0)
      + (id === isoWeek(data.startDate).id ? previous?.stepBank ?? 0 : 0);
    // Poängen räknas per helt tusental. Stegen läggs därför där det är närmast till nästa
    // tusental, så att de aldrig flyttas utan att ge poäng.
    for (;;) {
      const need = (d: DayState) => 1000 - (d.counted % 1000);
      const next = week.filter((d) => d.counted < STEP_GOAL).sort((a, b) => need(a) - need(b) || a.day - b.day)[0];
      if (!next || need(next) > surplus) break;
      const fill = need(next);
      next.counted += fill;
      next.fromBank += fill;
      surplus -= fill;
    }
    if (id === currentWeek) stepBank = surplus;
  }

  for (const d of days) {
    d.stepPoints = stepPoints(d.counted);
    d.points = d.stepPoints + d.passPoints;
  }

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
    stepBank,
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
