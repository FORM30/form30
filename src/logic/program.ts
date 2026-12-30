import type { Mode, TestDay } from '../types';
import { WARMUP } from '../data/exercises';
import { addDays, diffDays, todayKey } from './date';

export const PROGRAM_DAYS = 30;
/** Gruppens gemensamma dag 1. Allt som görs före den är på prov och nollställs för alla. */
export const GROUP_START = '2027-01-04';
export const beforeGroupStart = (): boolean => todayKey() < GROUP_START;
/** Förvald dag 1 när den ansvarige startar om alla. */
export const nextStart = (): string => (beforeGroupStart() ? GROUP_START : todayKey());
/** Säsongen som gruppen är i, räknat från gruppens dag 1. Alla har samma pass samma dag, även den som kommer med senare. */
export function groupSeason(first: string, today: string): { season: number; startDate: string } {
  const passed = Math.max(0, Math.floor(diffDays(first, today) / PROGRAM_DAYS));
  return { season: passed + 1, startDate: addDays(first, passed * PROGRAM_DAYS) };
}
export const PREP_SECONDS = 10;
export const WARMUP_SECONDS = 30;
export const TEST_DAYS: TestDay[] = [1, 15, 30];
/** Lugna dagar. Två av dem ligger dagen före ett fystest. */
export const RECOVERY_DAYS = [7, 14, 22, 29];
export const isTestDay = (day: number): day is TestDay => (TEST_DAYS as number[]).includes(day);

export interface Structure {
  rounds: number;
  count: number;
  work: number;
  rest: number;
  /** Kan sluta på en halv sekund. buildPhases fördelar den på hela sekunder. */
  roundRest: number;
}

export interface Workout {
  name: string;
  exercises: string[];
  structure: Structure;
  /** Återhämtning: lugn rörlighet utan uppvärmning och nedvarvning. */
  calm?: boolean;
}

export interface Phase {
  kind: 'warmup' | 'prep' | 'work' | 'rest' | 'roundRest' | 'cooldown';
  seconds: number;
  /** Övningen som pågår (work) eller kommer härnäst (övriga faser). */
  exercise: string;
  round: number;
  index: number;
}

const s = (rounds: number, count: number, work: number, rest: number, roundRest: number): Structure =>
  ({ rounds, count, work, rest, roundRest });

/** Arbete och vila är alltid en minut tillsammans: 30/30 i vecka 1, 35/25 i vecka 2 och därefter 40/20, även i senare säsonger. */
const workSeconds = (day: number, season: number): number => (season > 1 || day > 14 ? 40 : day > 7 ? 35 : 30);

/** Vuxen kör 3 varv och barn 2. Varvvilan är så lång att passet blir exakt 15 respektive 10 minuter. */
function structureFor(mode: Mode, day: number, season: number): Structure {
  const rounds = mode === 'vuxen' ? 3 : 2;
  const work = workSeconds(day, season);
  const rest = 60 - work;
  return s(rounds, 5, work, rest, (rest * rounds) / (rounds - 1));
}

interface Block {
  from: number;
  workouts: [name: string, exercises: string[]][];
}

/*
 * Ordningen varvar ben, bål och överkropp. Två övningar för samma muskelgrupp följer
 * aldrig på varandra, inte heller över en varvgräns. Halva burpees finns i
 * vecka 1 och 2, hela burpees från vecka 3. Hårda benhopp (knäböjshopp och utfallshopp) finns i högst
 * hälften av passen i vecka 3 och 4, så att knän och hälsenor hinner återhämta sig. Testas i tests/.
 */
const ADULT: Block[] = [
  { from: 2, workouts: [
    ['Grundstyrka', ['knaboj', 'armhavningar', 'krysshopp', 'hoftlyft', 'situps']],
    ['Puls och bål', ['hoga-knan', 'tricepsdips', 'utfall-framat', 'planka', 'rygglyft']],
    ['Helkropp', ['bakatutfall', 'armhavningar', 'cykelcrunches', 'rygglyft', 'halva-burpees']],
  ] },
  { from: 8, workouts: [
    ['Uthållighet', ['knaboj', 'situps', 'utfall-framat', 'armhavningar', 'krysshopp']],
    ['Ben och säte', ['hoftlyft', 'benlyft', 'sumoknaboj', 'rygglyft', 'halva-burpees']],
    ['Puls och överkropp', ['krysshopp', 'armhavningar', 'sidoplanka', 'knabojshopp', 'bjorngang']],
  ] },
  { from: 16, workouts: [
    ['Styrka och tempo', ['knaboj', 'armhavningar', 'hoga-knan', 'rygglyft', 'bergsklattrare']],
    ['Explosivitet', ['hela-burpees', 'planka', 'utfallshopp', 'plankhopp', 'rygglyft']],
    ['Helkropp intensiv', ['sumoknaboj', 'armhavningar', 'situps', 'hela-burpees', 'krysshopp']],
  ] },
  { from: 23, workouts: [
    ['Finalcirkel A', ['hela-burpees', 'situps', 'knaboj', 'armhavningar', 'krysshopp']],
    ['Finalcirkel B', ['axelklapp', 'bakatutfall', 'rygglyft', 'planka', 'krysshopp']],
    ['Finalcirkel C', ['hela-burpees', 'rygglyft', 'knaboj', 'tricepsdips', 'benlyft']],
  ] },
];

const CHILD: Block[] = [
  { from: 1, workouts: [
    ['Grundcirkel', ['krysshopp', 'knaboj', 'planka', 'armhavningar', 'hoftlyft']],
    ['Fart och styrka', ['hoga-knan', 'armhavningar', 'utfall-framat', 'situps', 'rygglyft']],
    ['Helkropp', ['bakatutfall', 'axelklapp', 'krysshopp', 'rygglyft', 'bjorngang']],
  ] },
  { from: 16, workouts: [
    ['Utmaningen', ['hela-burpees', 'cykelcrunches', 'knaboj', 'armhavningar', 'krysshopp']],
    ['Tempo och balans', ['sumoknaboj', 'axelklapp', 'hoga-knan', 'rygglyft', 'plankhopp']],
    ['Styrkecirkel', ['bergsklattrare', 'tricepsdips', 'sidoplanka', 'krysshopp', 'bakatutfall']],
  ] },
];

const EXTRA: Record<Mode, string[]> = {
  vuxen: ['krysshopp', 'knaboj', 'armhavningar', 'cykelcrunches', 'rygglyft'],
  barn: ['krysshopp', 'sumoknaboj', 'situps', 'armhavningar', 'hoftlyft'],
};

const RECOVERY: Record<Mode, Workout> = {
  vuxen: { name: 'Återhämtning', calm: true, structure: s(2, 6, 60, 15, 30),
    exercises: ['framatfallning', 'balvridning', 'hund', 'hoftbojare', 'barnets', 'knavridning'] },
  barn: { name: 'Återhämtning', calm: true, structure: s(2, 5, 50, 10, 20),
    exercises: ['framatfallning', 'balvridning', 'hund', 'barnets', 'knavridning'] },
};

export const COOLDOWN_SECONDS = 30;
/** Valfri nedvarvning efter passet, två minuter. */
export const COOLDOWN: Phase[] = ['framatfallning', 'hoftbojare', 'barnets', 'knavridning']
  .map((exercise, index) => ({ kind: 'cooldown', seconds: COOLDOWN_SECONDS, exercise, round: 1, index }));

/** Fystest gäller vuxna. Från personens andra säsong utgår testet på dag 1, eftersom det förra gjordes dagen innan. */
export function isFitnessDay(mode: Mode, day: number, season = 1): day is TestDay {
  return mode === 'vuxen' && isTestDay(day) && !(day === 1 && season > 1);
}

/** Säsongens testdagar. Tom i barnläge. */
export const testDays = (mode: Mode, season: number): TestDay[] => TEST_DAYS.filter((day) => isFitnessDay(mode, day, season));

export function getWorkout(mode: Mode, day: number, season = 1): Workout {
  const restart = mode === 'vuxen' && day === 1 && season > 1;
  if (restart || RECOVERY_DAYS.includes(day)) return RECOVERY[mode];
  const blocks = mode === 'vuxen' ? ADULT : CHILD;
  const block = [...blocks].reverse().find((b) => day >= b.from) ?? blocks[0];
  const n = block.workouts.length;
  const [name, exercises] = block.workouts[(((day - block.from) % n) + n) % n];
  return { name, exercises, structure: structureFor(mode, day, season) };
}

/** Extra pass har samma tider som veckans vanliga pass. */
export const getExtraWorkout = (mode: Mode, day: number, season = 1): Workout =>
  ({ name: 'Extra pass', exercises: EXTRA[mode], structure: structureFor(mode, day, season) });

/** Ingen vila efter sista övningen. Varvvilan ersätter övningsvilan mellan varven. */
export function buildPhases({ exercises, structure, calm }: Workout, warmup = false): Phase[] {
  const { rounds, work, rest, roundRest } = structure;
  const phases: Phase[] = warmup && !calm
    ? WARMUP.map((e, i): Phase => ({ kind: 'warmup', seconds: WARMUP_SECONDS, exercise: e.id, round: 1, index: i }))
    : [];
  phases.push({ kind: 'prep', seconds: PREP_SECONDS, exercise: exercises[0], round: 1, index: 0 });
  for (let r = 0; r < rounds; r++) {
    exercises.forEach((exercise, i) => {
      phases.push({ kind: 'work', seconds: work, exercise, round: r + 1, index: i });
      if (i < exercises.length - 1) {
        phases.push({ kind: 'rest', seconds: rest, exercise: exercises[i + 1], round: r + 1, index: i + 1 });
      } else if (r < rounds - 1) {
        // En halv sekund läggs på den första vilan, så att summan stämmer på sekunden.
        const seconds = Math.ceil(roundRest * (r + 1)) - Math.ceil(roundRest * r);
        phases.push({ kind: 'roundRest', seconds, exercise: exercises[0], round: r + 2, index: 0 });
      }
    });
  }
  return phases;
}

/** Uppvärmning och förberedelse räknas inte in i passets tid. */
export const inWorkout = (p: Phase): boolean => p.kind !== 'prep' && p.kind !== 'warmup';

export const totalSeconds = (w: Workout): number =>
  buildPhases(w).reduce((sum, p) => (inWorkout(p) ? sum + p.seconds : sum), 0);

export function clock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  return `${String(m).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export function structureLabel(w: Workout): string {
  const { rounds, count, work, rest } = w.structure;
  return `${rounds} varv × ${count} övningar · ${work}s / ${rest}s · ${clock(totalSeconds(w))}`;
}
