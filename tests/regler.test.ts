/// <reference types="node" />
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { EXERCISES, BY_ID, CALM, EASIER, easierId, WARMUP } from '../src/data/exercises';
import { INFO } from '../src/data/info';
import { TEAM_GOALS } from '../src/data/teamGoals';
import { activeCount, teamTotals, teamWeek, weekExtras } from '../src/logic/team';
import type { Participant } from '../src/sync/types';
import { GROUP_START, buildPhases, COOLDOWN, getExtraWorkout, getWorkout, isFitnessDay, structureLabel, testDays, totalSeconds, type Workout } from '../src/logic/program';
import { stepPoints, canRecord, computeSeason, pointsForPass, standing } from '../src/logic/scoring';
import { addDays, calendarDates, isoWeek, periodTitle, weekdayIndex, todayKey } from '../src/logic/date';
import { stepWins, weeklyStepAverages } from '../src/logic/steps';
import { FAQ } from '../src/data/faq';
import { KINDS, MOMENTS, TEST_MINUTES, TEST_ORDER, TEST_REST_SECONDS, TEST_WORK_SECONDS } from '../src/data/fitness';
import { MOVES } from '../src/data/moves';
import { describe as describeDevice } from '../src/utils/device';
import { readLaunch } from '../src/utils/launch';
import { hiddenAndroid, hostApp, outsideLink, safariVersion } from '../src/utils/platform';
import { together } from '../src/utils/text';
import { BONES, size, sub, type Limb, type V } from '../src/logic/figure';
import { baseline, improvement, testDate, withBaseline } from '../src/logic/fitness';
import { computeStats, extraSessions, locate, missedDays, waitingTest, weekSummaries } from '../src/logic/stats';
import { earnedMedals } from '../src/data/medals';
import { bmi, bodyLogVisible, bodySeries, parseNumber, scale } from '../src/logic/body';
import { diplomaData, finishedSeasons } from '../src/logic/diploma';
import { decrypt, encrypt, formatCode, newCode, parse, readCode, serialize, storageKey } from '../src/logic/backup';
import { checkSignup, derive, loginName, typedName } from '../src/logic/account';
import { merge, same } from '../src/logic/merge';
import { groupUsage, moment, weekUsage, type Usage } from '../src/logic/usage';
import * as timer from '../src/logic/timer';
import { isIdle, rank } from '../src/logic/ranking';
import type { AppData, Mode } from '../src/types';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
});

let lib: typeof import('../src/state/store');
let sync: typeof import('../src/sync/sync');
beforeAll(async () => {
  lib = await import('../src/state/store');
  sync = await import('../src/sync/sync');
});

// Samma klocka varje gång, så att testerna inte beror på vilken dag de körs. De som behöver en annan dag ställer om den.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-30T12:00:00'));
});
afterEach(() => void vi.useRealTimers());

const start = '2027-01-04';
const data = (patch: Partial<AppData> = {}): AppData => ({ ...lib.defaultData(), startDate: start, ...patch });
const steps = (list: number[]) => Object.fromEntries(list.map((n, i) => [addDays(start, i), { steps: n }]));

const all: [Mode, number, Workout][] = (['vuxen', 'barn'] as Mode[]).flatMap((mode) => [
  ...Array.from({ length: 30 }, (_, i) => i + 1)
    .filter((day) => !isFitnessDay(mode, day))
    .map((day): [Mode, number, Workout] => [mode, day, getWorkout(mode, day)]),
  ...[1, 8, 15].map((day): [Mode, number, Workout] => [mode, 0, getExtraWorkout(mode, day)]),
]);

/** Övningarnas tydliga muskelgrupper. Halva burpees tar på hela kroppen och jämförs bara med andra sådana. */
const GROUPS: Record<string, string[]> = {
  ben: ['knaboj', 'knabojshopp', 'sumoknaboj', 'utfall-framat', 'bakatutfall', 'utfallshopp', 'hoftlyft', 'hoga-knan', 'hela-burpees'],
  bal: ['planka', 'sidoplanka', 'situps', 'benlyft', 'cykelcrunches', 'bergsklattrare', 'plankhopp', 'axelklapp'],
  overkropp: ['armhavningar', 'tricepsdips', 'axelklapp', 'bjorngang', 'hela-burpees'],
  puls: ['krysshopp'],
  helkropp: ['halva-burpees', 'hela-burpees'],
};
/** Par som följer på varandra och tar på samma muskelgrupp. Sista övningen följs av den första i nästa varv. */
const shared = (ids: string[], rounds = true) => ids.flatMap((id, i) => {
  const next = ids[i + 1] ?? (rounds ? ids[0] : undefined);
  if (!next) return [];
  const same = BY_ID[id].category === BY_ID[next].category && BY_ID[id].category !== 'Puls';
  return same || Object.values(GROUPS).some((g) => g.includes(id) && g.includes(next)) ? [`${id} → ${next}`] : [];
});

describe('katalog', () => {
  it('har exakt 23 övningar och inget skridskohopp', () => {
    expect(EXERCISES).toHaveLength(23);
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(23);
    expect(JSON.stringify(EXERCISES).toLowerCase()).not.toContain('skridsko');
    const count = (c: string) => EXERCISES.filter((e) => e.category === c).length;
    expect([count('Puls'), count('Ben'), count('Överkropp'), count('Bål')]).toEqual([7, 7, 4, 5]);
    const used = new Set(all.flatMap(([, , w]) => w.exercises));
    expect(EXERCISES.filter((e) => !used.has(e.id)).map((e) => e.id)).toEqual([]);
  });
});

describe('passupplägg', () => {
  it('är exakt 900 s för vuxen och 600 s för barn', () => {
    for (const [mode, , w] of all) expect(totalSeconds(w)).toBe(mode === 'vuxen' ? 900 : 600);
  });
  it('kör 30/30 i vecka 1, 35/25 i vecka 2 och därefter 40/20, även i senare säsonger', () => {
    const times = (w: Workout) => structureLabel(w);
    const adult = (work: number, rest: number) => `3 varv × 5 övningar · ${work}s / ${rest}s · 15:00`;
    const child = (work: number, rest: number) => `2 varv × 5 övningar · ${work}s / ${rest}s · 10:00`;
    expect([2, 6, 8, 13, 16, 21, 23, 28].map((day) => times(getWorkout('vuxen', day)))).toEqual(
      [adult(30, 30), adult(30, 30), adult(35, 25), adult(35, 25), adult(40, 20), adult(40, 20), adult(40, 20), adult(40, 20)]);
    expect([1, 6, 8, 13, 15, 30].map((day) => times(getWorkout('barn', day)))).toEqual(
      [child(30, 30), child(30, 30), child(35, 25), child(35, 25), child(40, 20), child(40, 20)]);
    expect([times(getWorkout('vuxen', 2, 2)), times(getWorkout('barn', 1, 2))]).toEqual([adult(40, 20), child(40, 20)]);
    // Extra pass följer veckan. Före start gäller vecka 1.
    expect([0, 7, 8, 15].map((day) => times(getExtraWorkout('vuxen', day)))).toEqual([adult(30, 30), adult(30, 30), adult(35, 25), adult(40, 20)]);
    expect(times(getExtraWorkout('vuxen', 2, 2))).toBe(adult(40, 20));
  });
  it('räknar varvvilan i hela sekunder och aldrig kortare än den vanliga vilan', () => {
    const pauses = (w: Workout) => buildPhases(w).filter((p) => p.kind === 'roundRest').map((p) => p.seconds);
    expect([2, 8, 16].map((day) => pauses(getWorkout('vuxen', day)))).toEqual([[45, 45], [38, 37], [30, 30]]);
    expect([1, 8, 16].map((day) => pauses(getWorkout('barn', day)))).toEqual([[60], [50], [40]]);
    for (const [mode, day, w] of all) {
      if (!w.calm) expect(w.structure.work + w.structure.rest, `${mode} dag ${day}`).toBe(60);
      expect(buildPhases(w).every((p) => Number.isInteger(p.seconds)), `${mode} dag ${day}`).toBe(true);
    }
  });
  it('har rätt antal övningar och alternerar belastning, även över varvgränsen', () => {
    for (const [mode, day, w] of all) {
      expect(w.exercises, `${mode} ${day}`).toHaveLength(w.structure.count);
      w.exercises.forEach((id, i) => {
        const next = w.exercises[(i + 1) % w.exercises.length];
        expect(BY_ID[id].load, `${mode} dag ${day}: ${id} → ${next}`).not.toBe(BY_ID[next].load);
      });
    }
  });
  it('har aldrig två övningar för samma muskelgrupp i rad', () => {
    for (const [mode, day, w] of all) if (!w.calm) expect(shared(w.exercises), `${mode} dag ${day}`).toEqual([]);
    for (const mode of ['vuxen', 'barn'] as Mode[]) expect(shared(getExtraWorkout(mode, 1).exercises), mode).toEqual([]);
  });
  it('har lugna dagar, två av dem dagen före ett fystest', () => {
    for (const mode of ['vuxen', 'barn'] as Mode[]) {
      const calm = Array.from({ length: 30 }, (_, i) => i + 1).filter((day) => !isFitnessDay(mode, day) && getWorkout(mode, day).calm);
      expect(calm).toEqual([7, 14, 22, 29]);
      expect(buildPhases(getWorkout(mode, 7), true)[0].kind).toBe('prep');
    }
    expect(COOLDOWN.reduce((sum, p) => sum + p.seconds, 0)).toBe(120);
  });
  it('tränar plankan i alla perioder före testerna', () => {
    const days = Array.from({ length: 29 }, (_, i) => i + 2).filter((day) => !isFitnessDay('vuxen', day) && getWorkout('vuxen', day).exercises.includes('planka'));
    expect(days).toEqual([3, 6, 17, 20, 24, 27]);
  });
  it('har hårda hopp i högst hälften av passen i vecka 3 och 4 för vuxna', () => {
    const hard = ['knabojshopp', 'utfallshopp'];
    const days = Array.from({ length: 13 }, (_, i) => i + 16).filter((day) => !getWorkout('vuxen', day).calm);
    expect(days).toHaveLength(12);
    expect(days.filter((day) => getWorkout('vuxen', day).exercises.some((id) => hard.includes(id)))).toEqual([17, 20]);
    // Halva burpees i vecka 1 och 2, sedan bara hela.
    for (const [mode, day, w] of all) expect(w.exercises, `${mode} dag ${day}`).not.toContain(day < 16 ? 'hela-burpees' : 'halva-burpees');
    // Aldrig mer än två övningar på händerna i rad.
    const hands = ['armhavningar', 'tricepsdips', 'axelklapp', 'bergsklattrare', 'plankhopp', 'bjorngang', 'halva-burpees', 'hela-burpees'];
    for (const day of days) {
      const { exercises } = getWorkout('vuxen', day);
      const twice = [...exercises, ...exercises].map((id) => hands.includes(id));
      expect(twice.some((on, i) => on && twice[i + 1] && twice[i + 2]), `dag ${day}`).toBe(false);
    }
  });
  it('börjar säsong 2 med ett lugnt pass i stället för fystest', () => {
    expect([isFitnessDay('vuxen', 1), isFitnessDay('vuxen', 1, 2), isFitnessDay('vuxen', 15, 2), isFitnessDay('vuxen', 30, 2)]).toEqual([true, false, true, true]);
    expect([testDays('vuxen', 1), testDays('vuxen', 2), testDays('barn', 1)]).toEqual([[1, 15, 30], [15, 30], []]);
    expect(getWorkout('vuxen', 1, 2)).toMatchObject({ calm: true });
    expect(totalSeconds(getWorkout('vuxen', 1, 2))).toBe(900);
    expect(getWorkout('barn', 1, 2).exercises).toEqual(getWorkout('barn', 1).exercises);
    expect(getWorkout('vuxen', 2, 2).exercises).toEqual(getWorkout('vuxen', 2).exercises);
  });
  it('har ingen vila efter sista övningen', () => {
    expect(buildPhases(getWorkout('vuxen', 2)).at(-1)!.kind).toBe('work');
  });
});

describe('användning', () => {
  const at = (day: string, time: string) => new Date(`${day}T${time}:00`).toISOString();
  const person = (username: string, last: string, days: Usage['days']): Usage => ({ username, name: username, last_at: last, days });
  const anna = person('anna', at('2027-01-05', '21:40'), [{ day: '2027-01-05', visits: 3 }, { day: '2027-01-02', visits: 1 }, { day: '2026-12-29', visits: 5 }]);
  const bo = person('bo', at('2026-12-28', '20:22'), []);
  it('räknar de senaste sju dagarna', () => {
    expect(groupUsage([anna, bo], '2027-01-05')).toEqual({ today: 1, week: 1 });
    expect(weekUsage(anna, '2027-01-05')).toEqual({ days: 2, visits: 4, dots: [false, false, false, true, false, false, true] });
    expect(groupUsage([bo], '2026-12-29')).toEqual({ today: 0, week: 1 });
    expect(weekUsage(bo, '2026-12-29')).toEqual({ days: 0, visits: 0, dots: Array(7).fill(false) });
  });
  it('skriver när appen senast användes', () => {
    expect(moment(anna.last_at, '2027-01-05')).toBe('i dag 21:40');
    expect(moment(anna.last_at, '2027-01-06')).toBe('i går 21:40');
    expect(moment(bo.last_at, '2027-01-05')).toBe('28 dec 20:22');
  });
});

describe('timer', () => {
  it('går igenom hela passet på exakt tid, även efter en lång lucka', () => {
    const phases = buildPhases(getWorkout('vuxen', 2));
    const s = timer.startTimer(phases, 0);
    expect(timer.tick(phases, s, 909_999).finished).toBe(false);
    expect(timer.tick(phases, s, 910_000).finished).toBe(true);
  });
  it('står stilla vid paus', () => {
    const phases = buildPhases(getWorkout('barn', 2));
    const paused = timer.pause(timer.startTimer(phases, 0), 4000);
    expect(timer.tick(phases, paused, 999_999)).toBe(paused);
    expect(timer.resume(paused, 100_000).endsAt).toBe(106_000);
  });
});

describe('poäng', () => {
  it('ger 5 p per helt tusental steg, avrundat nedåt, med tak vid 10 000', () => {
    const s = computeSeason(data({ days: steps([5000]) }), start);
    expect(s.days[0].stepPoints).toBe(25);
    expect([0, 999, 1000, 4999, 7900, 9999, 10_000, 30_000].map(stepPoints)).toEqual([0, 0, 5, 20, 35, 45, 50, 50]);
    expect(computeSeason(data({ days: steps([20000]) }), start).days[0].stepPoints).toBe(50);
  });
  it('räknar stegen för varje dag för sig, utan att flytta överskott', () => {
    const s = computeSeason(data({ days: steps([3000, 14000, 0, 9900, 0, 0, 25000, 1000]) }), addDays(start, 7));
    expect(s.days.slice(0, 8).map((d) => d.stepPoints)).toEqual([15, 50, 0, 45, 0, 0, 50, 5]);
    expect(s.points).toBe(165);
    // Alla steg ligger kvar och räknas i snittet.
    expect(s.days[1].steps).toBe(14000);
  });
  it('låter fler steg avgöra i topplistan när poängen är lika', () => {
    const row = (name: string, count: number) => sync.buildRow(data({ name, days: steps([count]) }), name, start);
    const rows = [row('Anna', 10_000), row('Bo', 16_000), row('Cia', 4_000)];
    expect(rows.map((r) => r.points)).toEqual([50, 50, 20]);
    const names = (metric: 'Poäng' | 'Steg') => rank(rows, metric, '2027-W01').map((r) => r.row.name);
    expect([names('Poäng'), names('Steg')]).toEqual([['Bo', 'Anna', 'Cia'], ['Bo', 'Anna', 'Cia']]);
  });
  it('ger högst 150 p per dag', () => {
    const d = steps([11000]);
    const s = computeSeason(data({ days: { [start]: { ...d[start], pass: { kind: 'pass', mode: 'vuxen', at: '' } } } }), start);
    expect(s.points).toBe(150);
  });
  it('ger 100 p för fystest utan att avslöja resultatet', () => {
    const d = data({ name: 'Test', fitness: { 1: { values: [31, 42, 77, 53, 29, 17], savedAt: '' } } });
    expect(computeSeason(d, start).points).toBe(100);
    const row = sync.buildRow(d, 'x', start);
    expect(JSON.stringify(row)).not.toMatch(/31|42|77|53|29|17/);
    expect(Object.keys(row).sort()).toEqual(['average', 'averageSteps', 'id', 'medals', 'month', 'name', 'passes', 'points', 'round', 'seen', 'since', 'streak', 'streakDate', 'weekExtras', 'weekSteps', 'weeks']);
  });
});

describe('streak, missade pass och extra träning', () => {
  it('bryts inte av sjukdag eller av att dagens pass återstår', () => {
    const pass = { pass: { kind: 'pass' as const, mode: 'vuxen' as const, at: '' } };
    const days = { [addDays(start, 0)]: pass, [addDays(start, 1)]: { sick: true }, [addDays(start, 2)]: pass };
    expect(computeSeason(data({ days }), addDays(start, 3)).streak).toBe(2);
    expect(computeSeason(data({ days }), addDays(start, 4)).streak).toBe(0);
  });
  it('ger den som sköter sig ledningen: 100 p i tid, 90 p dagen efter, 80 p två dagar efter och sedan inget', () => {
    const steps = 8000;
    const week = (late: (number | null)[]) => computeSeason(data({ mode: 'barn', days: Object.fromEntries(late.map((n, i) => [
      addDays(start, i + 1), { steps, ...(n !== null && { pass: { kind: 'pass' as const, mode: 'barn' as const, at: '', ...(n > 0 && { late: n }) } }) },
    ])) }), addDays(start, 7));
    const [onTime, madeUp, skipped] = [[0, 0, 0, 0, 0, 0, 0], [0, 1, 0, 2, 0, 0, 0], [0, null, 0, null, 0, 0, 0]].map(week);
    expect([onTime.points, madeUp.points, skipped.points]).toEqual([980, 950, 780]);
    expect([onTime.streak, madeUp.streak, skipped.streak]).toEqual([7, 7, 3]);
    expect(madeUp.days[2]).toMatchObject({ done: 'pass', late: true, points: 130 });
    expect([undefined, 0, 1, 2, 3, 30].map(pointsForPass)).toEqual([100, 100, 90, 80, 0, 0]);
  });
  it('visar vilka missade dagar som kan tas igen och räddar streaken när det görs', () => {
    const a = lib.actions;
    a.clearDevice();
    const today = lib.getData().startDate;
    a.setMode('barn');
    a.setStartDate(addDays(today, -4));
    a.completePass(addDays(today, -4), 'barn');
    a.completePass(addDays(today, -3), 'barn');
    expect(missedDays(lib.getData(), today).map((d) => d.date)).toEqual([addDays(today, -2), addDays(today, -1)]);
    // Så länge dagen kan tas igen är den inte missad. Annars försvinner utmärkelsen Comeback när den tas igen.
    a.completePass(today, 'barn');
    expect(computeStats(lib.getData(), today).comebacks).toBe(0);
    expect(computeStats(lib.getData(), addDays(today, 3)).comebacks).toBe(1);
    a.toggleSick(addDays(today, -1));
    expect(missedDays(lib.getData(), today)).toHaveLength(1);
    a.completePass(addDays(today, -2), 'barn', 2);
    expect(missedDays(lib.getData(), today)).toEqual([]);
    expect(computeSeason(lib.getData(), today)).toMatchObject({ streak: 4, points: 380 });
    a.removePass(addDays(today, -2));
    expect(computeSeason(lib.getData(), today).points).toBe(300);
  });
  it('sparar ett fystest på sin egen dag i efterhand för 80 p, och senare utan poäng', () => {
    const a = lib.actions;
    a.clearDevice();
    const today = lib.getData().startDate;
    const values = [1, 2, 3, 4, 5, 6];
    a.saveFitness(1, values, 2);
    expect(computeSeason(lib.getData(), addDays(today, 2)).days[0]).toMatchObject({ done: 'test', late: true, points: 80 });
    // Rättas en siffra senare gäller fortfarande dagen då testet gjordes.
    a.saveFitness(1, values, 9);
    expect(lib.getData().fitness[1]?.late).toBe(2);
    a.removeFitness({ season: 1, day: 1 });
    a.saveFitness(1, values, 5);
    expect(computeSeason(lib.getData(), addDays(today, 5)).days[0]).toMatchObject({ done: null, points: 0 });
    expect(lib.getData().fitness[1]?.values).toEqual(values);
  });
  it('låter de sista dagarna tas igen när en ny säsong har börjat', () => {
    const a = lib.actions;
    a.clearDevice();
    const first = lib.getData().startDate;
    a.completePass(first, 'vuxen');
    a.continueSeason(addDays(first, 30));
    const today = addDays(first, 30);
    // Testet från dag 30 ligger på dagens datum. Dag 30 kan tas igen när det är gjort.
    expect(missedDays(lib.getData(), today).map((d) => locate(lib.getData(), d.date))).toEqual([{ season: 1, startDate: first, day: 29 }]);
    a.completePass(addDays(first, 28), 'vuxen', 2);
    a.saveFitness(30, [1, 2, 3, 4, 5, 6], 1, 1);
    expect(lib.getData().history[0]).toMatchObject({ points: 270, passes: 3, fitness: { 30: { late: 1 } } });
    expect(lib.getData().fitness).toEqual({});
    expect(missedDays(lib.getData(), today)).toEqual([]);
    expect(locate(lib.getData(), today)).toEqual({ season: 2, startDate: today, day: 1 });
  });
  it('loggar extra träning utan poäng, och räknar det som låg i Passbanken en gång', () => {
    const a = lib.actions;
    a.clearDevice();
    a.addOption('  Simning  ', 45);
    expect(lib.getData().options).toMatchObject([{ name: 'Simning', minutes: 45 }]);
    a.addActivity(lib.getData().options[0]);
    a.removeOption(lib.getData().options[0].id);
    const today = lib.getData().startDate;
    const activity = lib.getData().activities[0];
    // Uppgifter från en äldre version: samma pass i loggen och i Passbanken, ett eget reservpass och ett använt.
    const createdAt = new Date().toISOString();
    const reserve = { id: 'r2', createdAt, mode: 'barn' as const };
    const old = { ...lib.getData(), passbank: [{ id: activity.id, createdAt, mode: 'vuxen' as const, name: 'Simning', minutes: 45 }, { id: 'r1', createdAt, mode: 'vuxen' as const }],
      days: { [today]: { pass: { kind: 'reserve' as const, mode: 'barn' as const, at: createdAt, reserve } } } };
    expect(extraSessions(old).map((s) => `${s.name} ${s.minutes}`).sort()).toEqual(['Extra pass 10', 'Extra pass 15', 'Simning 45']);
    expect(computeSeason({ ...old, mode: 'barn' }, today)).toMatchObject({ points: 100, passes: 1 });
    a.removeActivity(activity.id);
    expect(extraSessions(lib.getData())).toEqual([]);
  });
  it('fortsätter med nästa säsong av sig själv efter dag 30 och behåller allt', () => {
    const a = lib.actions;
    a.clearDevice();
    const first = lib.getData().startDate;
    a.completePass(addDays(first, 1), 'vuxen');
    a.saveFitness(1, [10, 20, 60, 30, 30, 8]);
    a.addActivity({ name: 'Löpning', minutes: 24 });
    const before = lib.getData();
    a.continueSeason(addDays(first, 29));
    expect(lib.getData()).toBe(before);
    a.continueSeason(addDays(first, 30));
    const after = lib.getData();
    expect(after).toMatchObject({ season: 2, startDate: addDays(first, 30), days: before.days, activities: before.activities, fitness: {} });
    expect(standing(after, computeSeason(after, after.startDate))).toEqual({ points: 200, passes: 2, average: 6.7 });
    expect(computeStats(after, after.startDate)).toMatchObject({ passes: 2, bestPushUps: 10, bestStreak: 2 });
    a.continueSeason(addDays(first, 95));
    expect(lib.getData()).toMatchObject({ season: 4, startDate: addDays(first, 90) });
  });
  it('låter streaken fortsätta när en ny säsong börjar mitt i veckan', () => {
    const done = { pass: { kind: 'pass' as const, mode: 'barn' as const, at: '' } };
    // Dag 30 är tisdag den 2 februari. Säsong 2 börjar på onsdagen.
    const days: AppData['days'] = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [addDays(start, i), { ...done, steps: 10_000 }]));
    days[addDays(start, 28)] = { ...done, steps: 12_500 };
    days[addDays(start, 30)] = { steps: 7_000 };
    lib.actions.restore(data({ mode: 'barn', days }), null);
    lib.actions.continueSeason(addDays(start, 30));
    const next = lib.getData();
    expect(next.season).toBe(2);
    // Dagens pass återstår: streaken från förra säsongen lever.
    const morning = computeSeason(next, addDays(start, 30));
    expect([morning.streak, morning.streakDate]).toEqual([30, addDays(start, 29)]);
    // Måndagens överskott följer inte med till onsdagen.
    expect(morning.days[0].stepPoints).toBe(35);
    lib.actions.completePass(addDays(start, 30), 'barn');
    expect(computeSeason(lib.getData(), addDays(start, 30)).streak).toBe(31);
    // En missad dag efter bytet bryter som vanligt.
    expect(computeSeason(lib.getData(), addDays(start, 32)).streak).toBe(0);
    // En missad dag 30 följer inte med.
    const missed = { ...next, days: { ...next.days, [addDays(start, 29)]: {} } };
    expect(computeSeason(missed, addDays(start, 30)).streak).toBe(0);
    // Diplomet visar samma poäng som appen.
    expect(diplomaData(next, 2).state.points).toBe(computeSeason(next, addDays(start, 59)).points);
  });

  it('håller raden i topplistan inom databasens gränser även efter ett år', () => {
    const days = Object.fromEntries(Array.from({ length: 365 }, (_, i) =>
      [addDays(start, i), { steps: 99_999, pass: { kind: 'pass' as const, mode: 'vuxen' as const, at: '' } }]));
    lib.actions.restore(data({ days }), null);
    const today = addDays(start, 364);
    lib.actions.continueSeason(today);
    const row = sync.buildRow(lib.getData(), 'x', today);
    // jsonb skrivs med ett mellanslag efter kolon och komma.
    const length = (v: unknown) => JSON.stringify(v, null, 1).replace(/\n\s*/g, ' ').length;
    expect(Object.keys(row.weekSteps).length).toBe(6);
    expect(length(row.weekSteps)).toBeLessThan(600);
    expect(length({ since: row.since, seen: row.seen, steps: row.averageSteps, medals: row.medals, weeks: row.weeks, month: row.month })).toBeLessThan(800);
    expect(row.streak).toBeGreaterThan(300);
    expect(row.streak).toBeLessThan(3650);
  });

  it('frågar igen om ett genomfört pass som inte hann sparas', async () => {
    const drafts = await import('../src/utils/drafts');
    expect(drafts.readFinished()).toBeNull();
    drafts.saveFinished({ day: 4, finished: true });
    expect(drafts.readFinished()).toEqual({ day: 4, finished: true });
    vi.useFakeTimers({ now: Date.now() + 73 * 3_600_000 });
    expect(drafts.readFinished()).toBeNull();
    vi.useRealTimers();
    drafts.clearDrafts();
    expect(drafts.readFinished()).toBeNull();
    const phases = buildPhases(getWorkout('vuxen', 2));
    expect(timer.finishedTimer(phases, 0)).toMatchObject({ finished: true, remaining: 0, index: phases.length - 1 });
  });

  it('tar inte emot ett startdatum som gör att omgången redan är slut', () => {
    const a = lib.actions;
    a.clearDevice();
    const today = todayKey();
    a.setStartDate(today);
    a.setStartDate(addDays(today, -30));
    expect(lib.getData().startDate).toBe(today);
    a.setStartDate(addDays(today, -29));
    expect(lib.getData().startDate).toBe(addDays(today, -29));
  });
  it('kan radera ett sparat pass och ett fystest', () => {
    const a = lib.actions;
    a.clearDevice();
    const today = lib.getData().startDate;
    a.completePass(today, 'barn');
    a.removePass(today);
    a.saveFitness(1, [1, 1, 1, 1, 1, 1]);
    a.removeFitness({ season: 1, day: 1 });
    expect(computeSeason(lib.getData(), today).points).toBe(0);
  });
});

describe('enhet i feedback', () => {
  const ios = (rest: string, os = '18_6') => `Mozilla/5.0 (iPhone; CPU iPhone OS ${os} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${rest}`;
  const android = (inner: string, rest: string) => `Mozilla/5.0 (Linux; Android ${inner}) AppleWebKit/537.36 (KHTML, like Gecko) ${rest}`;
  const brands = (brand: string, version: string) => [{ brand: 'Not_A Brand', version: '99.0' }, { brand: 'Chromium', version }, { brand, version }];
  it('känner igen iPhone, även när systemversionen är låst', () => {
    expect(describeDevice(ios('Version/26.2 Mobile/15E148 Safari/604.1'))).toEqual(['iPhone', 'iOS 26.2']);
    expect(describeDevice(ios('Mobile/15E148'), {}, true)).toEqual(['iPhone', 'iOS 26 eller senare']);
    expect(describeDevice(ios('Mobile/15E148', '17_5'))).toEqual(['iPhone', 'iOS 17.5']);
    expect(describeDevice(ios('CriOS/143.0.0.0 Mobile/15E148 Safari/604.1', '26_2'))).toEqual(['iPhone', 'iOS 26.2', 'Chrome 143']);
  });
  it('känner igen Android med modell och webbläsare', () => {
    const chrome = android('10; K', 'Chrome/143.0.0.0 Mobile Safari/537.36');
    expect(describeDevice(chrome, { platformVersion: '16.0.0', model: 'Pixel 9', fullVersionList: brands('Google Chrome', '143.0.7499.40') })).toEqual(['Android 16', 'Pixel 9', 'Chrome 143']);
    expect(describeDevice(chrome)).toEqual(['Android', 'Chrome 143']);
    expect(describeDevice(android('14; SM-S911B', 'SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36'))).toEqual(['Android 14', 'SM-S911B', 'Samsung Internet 29']);
    expect(describeDevice('Mozilla/5.0 (Android 15; Mobile; rv:146.0) Gecko/146.0 Firefox/146.0')).toEqual(['Android 15', 'Firefox 146']);
  });
  it('känner igen datorer', () => {
    expect(describeDevice('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0', { platform: 'Windows', fullVersionList: brands('Microsoft Edge', '143.0') })).toEqual(['Windows', 'Microsoft Edge 143']);
  });
});

describe('radbrytning', () => {
  it('håller ihop tal och enhet men inget annat', () => {
    expect(together('**10 000 steg** ger 50 p, dag 1, 15 och 30. 15 min, 2 passar 100 %')).toBe('**10\u00a0000\u00a0steg** ger 50\u00a0p, dag 1, 15 och 30. 15\u00a0min, 2 passar 100\u00a0%');
  });
});

describe('uppgifterna i telefonen', () => {
  it('läses in oförändrade när de är hela', () => {
    const data = { ...lib.defaultData(), name: 'Ida', height: 172, startDate: '2027-01-04', days: { '2027-01-04': { steps: 9000 } }, body: { '2027-01-04': { weight: 70 } }, okänt: { nytt: 1 } };
    expect(lib.read(JSON.stringify(data))).toEqual(data);
  });
  it('en trasig uppgift ersätts utan att de andra påverkas', () => {
    const found = lib.read(JSON.stringify({ name: 5, startDate: 'igår', days: { '2027-01-04': null, '2027-01-05': { steps: 1 } }, history: 'x', push: null, seenMedals: null, fitness: 7, theme: 'morkt', height: 180 }));
    expect(found).toMatchObject({ name: '', days: { '2027-01-05': { steps: 1 } }, history: [], seenMedals: [], fitness: {}, theme: 'morkt', height: 180, push: { on: false, reminder: true } });
    expect(found.startDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('länken öppnad inne i en annan app', () => {
  const android = (inner: string, rest: string) => `Mozilla/5.0 (Linux; Android ${inner}) AppleWebKit/537.36 (KHTML, like Gecko) ${rest}`;
  const ios = (rest: string) => `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${rest}`;
  it('känner igen Messengers och andra appars webbläsare', () => {
    // De två första är hämtade från telefoner i gruppen.
    expect(hostApp(android('16; SM-S901B Build/BP2A.250605.031.A3; wv', 'Version/4.0 Chrome/159.0.8154.107 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/591.1.0.72.94;]'))).toBe('Messenger eller Facebook');
    expect(hostApp(android('10; K; wv', 'Version/4.0 Chrome/159.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/591.1.0.72.94;]'))).toBe('Messenger eller Facebook');
    expect(hostApp(android('14; Pixel 8; wv', 'Version/4.0 Chrome/159.0.0.0 Mobile Safari/537.36 [FB_IAB/Orca-Android;FBAV/500.0.0;]'))).toBe('Messenger');
    expect(hostApp(ios('Mobile/15E148 [FBAN/MessengerForiOS;FBAV/500.0.0;FBDV/iPhone17,1;FBLC/sv_SE]'))).toBe('Messenger');
    expect(hostApp(ios('Mobile/15E148 Instagram 400.0.0 (iPhone17,1; iOS 18_7; sv_SE)'))).toBe('Instagram');
    expect([hostApp(android('15; Pixel 9; wv', 'Version/4.0 Chrome/159.0.0.0 Mobile Safari/537.36')), hostApp(ios('Mobile/15E148'))]).toEqual(['en annan app', 'en annan app']);
  });
  it('stör inte vanliga webbläsare eller appen på hemskärmen', () => {
    for (const normal of [
      android('10; K', 'Chrome/159.0.0.0 Mobile Safari/537.36'), android('10; K', 'SamsungBrowser/31.0 Chrome/148.0.0.0 Mobile Safari/537.36'),
      ios('Version/27.3 Mobile/15E148 Safari/604.1'), ios('CriOS/159.0.0.0 Mobile/15E148 Safari/604.1'),
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36',
    ]) expect(hostApp(normal)).toBeNull();
    expect(hostApp(ios('Mobile/15E148'), true)).toBeNull();
  });
  it('läser Safaris version, för stegen på iPhone skiljer sig', () => {
    expect(safariVersion(ios('Version/27.3 Mobile/15E148 Safari/604.1'))).toBe(27);
    expect(safariVersion(ios('Version/16.4 Mobile/15E148 Safari/604.1'))).toBe(16);
    expect(safariVersion('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15')).toBe(26);
    expect([ios('CriOS/159.0.0.0 Mobile/15E148 Safari/604.1'), ios('Version/18.0 EdgiOS/143.0 Mobile/15E148 Safari/604.1'), ios('FxiOS/146.0 Mobile/15E148 Safari/604.1')].map(safariVersion)).toEqual([0, 0, 0]);
  });
  it('bygger länkar till Chrome, Safari och appen', () => {
    const address = 'https://form30.github.io/form30/';
    expect(outsideLink(address, 'safari')).toBe('x-safari-https://form30.github.io/form30/?installera');
    expect(outsideLink(address, 'chrome')).toBe('intent://form30.github.io/form30/?installera#Intent;scheme=https;action=android.intent.action.VIEW;package=com.android.chrome;S.browser_fallback_url=https%3A%2F%2Fform30.github.io%2Fform30%2F;end');
    expect(outsideLink(address, 'app')).toBe('intent://form30.github.io/form30/#Intent;scheme=https;action=android.intent.action.VIEW;S.browser_fallback_url=https%3A%2F%2Fform30.github.io%2Fform30%2F;end');
  });
});

describe('surfplatta, genvägar och delad länk', () => {
  const file = (name: string) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
  const manifest = (name: string) => JSON.parse(file(`public/${name}`));
  it('känner igen en surfplatta som uppger sig vara en Linux-dator', () => {
    const agent = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/31.0 Chrome/148.0.0.0 Safari/537.36';
    expect(hiddenAndroid(agent, 'Linux armv81', 5)).toBe(true);
    expect(hiddenAndroid(agent, 'Linux aarch64', 10)).toBe(true);
    expect(hiddenAndroid(agent, 'Linux x86_64', 10)).toBe(false);
    expect(hiddenAndroid(agent, 'Linux armv81', 0)).toBe(false);
    expect(hiddenAndroid('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Win32', 10)).toBe(false);
  });
  it('läser genvägen ur adressen', () => {
    expect(['?pass', '?steg', '?topplista'].map(readLaunch)).toEqual(['pass', 'steg', 'topplista']);
    expect(['', '?inbjudan', '?fysstark', '?installera', '?passet=1'].map(readLaunch)).toEqual([null, null, null, null, null]);
  });
  it('har genvägar som appen förstår och ikoner som finns', () => {
    const { shortcuts, icons } = manifest('manifest.webmanifest');
    expect(shortcuts).toHaveLength(3);
    for (const { url } of shortcuts) expect(readLaunch(url.slice(url.indexOf('?')))).not.toBeNull();
    for (const { src } of [...icons, ...shortcuts.flatMap((s: { icons: unknown[] }) => s.icons)]) expect(existsSync(new URL(`../public/${src.split('?')[0]}`, import.meta.url))).toBe(true);
  });
  it('skiljer surfplattans manifest bara i att skärmen får rotera', () => {
    const { orientation, related_applications: phoneApps, ...phone } = manifest('manifest.webmanifest');
    const { related_applications: tabletApps, ...tablet } = manifest('manifest-platta.webmanifest');
    expect(orientation).toBe('portrait');
    expect(tablet).toEqual(phone);
    expect([phoneApps[0].url, tabletApps[0].url].map((u: string) => u.split('/').pop())).toEqual(['manifest.webmanifest', 'manifest-platta.webmanifest']);
  });
  it('heter Fysstark utåt men behåller adressen och lagringen från tiden som FORM 30', () => {
    const { name, short_name, start_url, scope, id, related_applications: apps } = manifest('manifest.webmanifest');
    expect({ name, short_name, start_url, scope, id }).toEqual({ name: 'Fysstark', short_name: 'Fysstark', start_url: './', scope: './', id: undefined });
    expect(apps[0].url).toBe('https://form30.github.io/form30/manifest.webmanifest');
    expect(file('index.html')).toContain('<title>Fysstark</title>');
    expect(file('index.html')).not.toContain('FORM 30');
    // Även ordlogotypen, som är delad i två färger. Bara upplysningen om det gamla namnet och gruppens kod får stå kvar.
    const sources = readdirSync(new URL('../src', import.meta.url), { recursive: true, encoding: 'utf8' }).filter((f) => /\.(ts|tsx|css)$/.test(f));
    const left = sources.flatMap((f) => file(`src/${f}`).split('\n').filter((line) => /\bFORM(\b|\d)/.test(line)).map((line) => `${f}: ${line.trim()}`));
    expect(left.map((l) => l.split(':')[0]).sort()).toEqual(['config/database.ts', 'sync/feedback.ts', 'utils/platform.ts']);
    expect(sources.filter((f) => file(`src/${f}`).includes('Fys<span className="text-accent">stark</span>')).sort())
      .toEqual(['components/Install.tsx', 'components/OpenOutside.tsx', 'components/TopBar.tsx', 'components/Welcome.tsx']);
    expect(file('src/state/store.ts')).toContain("'form30:v1'");
    expect(file('public/sw.js')).toContain('`form30-v2-${VERSION}`');
  });
  it('har en bild när länken delas, i den storlek som anges', () => {
    const html = file('index.html');
    const meta = (name: string) => html.match(new RegExp(`property="og:${name}" content="([^"]+)"`))?.[1];
    expect(meta('image')).toBe('https://form30.github.io/form30/media/dela.png?2');
    const png = readFileSync(new URL('../public/media/dela.png', import.meta.url));
    expect([png.readUInt32BE(16), png.readUInt32BE(20)].map(String)).toEqual([meta('image:width'), meta('image:height')]);
    // Med og:url hämtar Facebook den gamla, sparade förhandsvisningen även för inbjudan.
    expect(html).not.toContain('og:url');
  });
});

describe('fystest och kalender', () => {
  it('fystestet tar ungefär lika lång tid som ett pass', () => {
    // 20 armhävningar à 2 s, 30 sit-ups à 2,5 s och planka i 70 s. Resultaten skrivs in under vilan, det sista och sparandet tar 15 s.
    const work = { antal: 0, tid: 70, minut: TEST_WORK_SECONDS };
    const active = TEST_ORDER.reduce((sum, i) => sum + work[MOMENTS[i].kind], 20 * 2 + 30 * 2.5 + 15);
    const total = (active + (TEST_ORDER.length - 1) * TEST_REST_SECONDS) / 60;
    expect(Math.abs(total - TEST_MINUTES)).toBeLessThan(1.5);
    expect(TEST_MINUTES).toBe(totalSeconds(getWorkout('vuxen', 2)) / 60);
  });
  it('varvar muskelgrupperna men sparar resultaten på samma plats som förut', () => {
    expect(TEST_ORDER.map((i) => MOMENTS[i].short)).toEqual(['Armhävningar', 'Sit-ups', 'Knäböj', 'Planka', 'Utfall', 'Burpees']);
    expect(MOMENTS.map((m) => m.exercise)).toEqual(['armhavningar', 'situps', 'planka', 'knaboj', 'utfall-framat', 'halva-burpees', 'hela-burpees']);
    // Burpees tar på hela kroppen och ligger därför sist.
    expect(shared(TEST_ORDER.slice(0, -1).map((i) => MOMENTS[i].exercise), false)).toEqual([]);
  });
  it('säger när man ska räkna själv och har frivillig vila', () => {
    expect(TEST_ORDER.map((i) => `${MOMENTS[i].short}: ${KINDS[MOMENTS[i].kind].note}`)).toEqual([
      'Armhävningar: Antal', 'Sit-ups: Antal', 'Knäböj: Antal på 60 s', 'Planka: Tid', 'Utfall: Antal på 60 s', 'Burpees: Antal på 60 s',
    ]);
    // Bara plankan mäts i sekunder. I de andra räknar man.
    expect(MOMENTS.filter((m) => m.unit === 's').map((m) => m.kind)).toEqual(['tid']);
    expect([TEST_REST_SECONDS, TEST_WORK_SECONDS]).toEqual([90, 60]);
    const text = FAQ.find((item) => item.icon === 'test')!.body.join(' ');
    expect(text).toContain('**90 sekunder**');
    expect(text).toContain('**Bara fystestet**');
  });
  it('räknar förbättring mot föregående test', () => {
    const fitness = { 1: { values: [10, 20, 60, 30, 0, 8], savedAt: '' }, 15: { values: [12, 19, 90, 30, 5, 10], savedAt: '' } };
    expect([0, 1, 2, 3, 4, 5].map((i) => improvement(fitness, 15, i))).toEqual([20, -5, 50, 0, null, 25]);
    expect(improvement(fitness, 1, 0)).toBeNull();
  });
});

describe('startvärde från säsong 2', () => {
  const result = (n: number) => ({ values: [n, n, n, n, n, n], savedAt: '' });
  const second = () => data({
    season: 2, startDate: addDays(start, 30), fitness: { 15: result(30) },
    history: [{ season: 1, startDate: start, points: 0, passes: 0, fitness: { 1: result(10), 30: result(20) } }],
  });
  it('är det senaste testet från förra säsongen och ger inga poäng', () => {
    const d = second();
    expect(baseline(d, 1)).toBeUndefined();
    expect(withBaseline(d)[1]).toEqual(result(20));
    expect(improvement(withBaseline(d), 15, 0)).toBe(50);
    expect(computeSeason(d, d.startDate).days[0].done).toBeNull();
    // Dag 30 missades: då gäller det senaste som finns.
    d.history[0].fitness = { 1: result(10), 15: result(16) };
    expect(withBaseline(d)[1]).toEqual(result(16));
    d.history[0].fitness = {};
    expect(withBaseline(d)[1]).toBeUndefined();
    // Ett eget test på dag 1, gjort i en äldre version, går före.
    expect(withBaseline(second(), 2, { 1: result(5) })[1]).toEqual(result(5));
  });
  it('jämförs i diplomet', () => {
    const d = { ...second(), fitness: { 15: result(30), 30: result(35) } };
    expect(diplomaData(d, 2).tests!.map((t) => t.values[0])).toEqual([20, 35]);
    expect(diplomaData(d, 1).tests!.map((t) => t.values[0])).toEqual([10, 20]);
  });
});

describe('steg i efterhand', () => {
  it('räknar om dagen, veckan och en avslutad säsong', () => {
    const done = { pass: { kind: 'pass' as const, mode: 'barn' as const, at: '' } };
    const last = addDays(start, 29);
    lib.actions.restore(data({ mode: 'barn', days: { [last]: done, [addDays(start, 3)]: { sick: true } } }), null);
    lib.actions.saveSteps(addDays(start, 3), 8_200);
    expect(lib.getData().days[addDays(start, 3)]).toEqual({ sick: true, steps: 8_200 });
    lib.actions.continueSeason(addDays(start, 30));
    expect(lib.getData().history[0]).toMatchObject({ points: 140, passes: 1 });
    lib.actions.saveSteps(last, 10_000);
    expect(lib.getData().history[0]).toMatchObject({ points: 190, passes: 1 });
    expect(standing(lib.getData(), computeSeason(lib.getData(), addDays(start, 30))).points).toBe(190);
    // Dagens steg rör inte den avslutade säsongen.
    lib.actions.saveSteps(addDays(start, 30), 5_000);
    expect(lib.getData().history[0]).toMatchObject({ points: 190, passes: 1 });
  });
});

describe('kalendervy', () => {
  it('visar hela veckor från måndag till söndag', () => {
    const cells = calendarDates('2026-12-27', 30);
    expect(cells).toHaveLength(42);
    expect([cells[0], cells[6], cells.at(-1)]).toEqual(['2026-12-21', '2026-12-27', '2027-01-31']);
    cells.forEach((date, i) => expect(weekdayIndex(date)).toBe(i % 7));
  });
  it('anger periodens månader', () => {
    expect(periodTitle('2026-12-27', '2027-01-25')).toBe('December 2026 – januari 2027');
    expect(periodTitle('2027-03-15', '2027-04-13')).toBe('Mars – april 2027');
    expect(periodTitle('2027-04-01', '2027-04-30')).toBe('April 2027');
  });
});

describe('steglista', () => {
  it('räknar ISO-veckor över årsskiftet', () => {
    expect(isoWeek('2026-12-27')).toMatchObject({ id: '2026-W52', monday: '2026-12-21' });
    expect(isoWeek('2026-12-28')).toMatchObject({ id: '2026-W53', week: 53 });
    expect(isoWeek('2027-01-04')).toMatchObject({ id: '2027-W01', week: 1 });
  });
  it('tar snittet av faktiska steg utan tak', () => {
    const d = data({ days: steps([14000, 0, 4000, 0, 0, 0, 0, 9000]) });
    expect(weeklyStepAverages(d, addDays(start, 7))).toEqual({ '2027-W01': 2571, '2027-W02': 9000 });
  });
  it('räknar inte dagens steg förrän de är sparade', () => {
    const d = data({ days: steps([6000]) });
    expect(weeklyStepAverages(d, addDays(start, 1))).toEqual({ '2027-W01': 6000 });
    expect(weeklyStepAverages(d, addDays(start, 2))).toEqual({ '2027-W01': 3000 });
  });
});

describe('flest steg', () => {
  const week = (count: number) => Array.from({ length: 7 }, () => count);
  const row = (name: string, list: number[], today: string, patch: Partial<AppData> = {}) => sync.buildRow(data({ name, days: steps(list), ...patch }), name, today);
  const monday = addDays(start, 7);
  const tuesday = addDays(start, 8);

  it('ger högst 50 p, men avgör vid lika poäng', () => {
    const rows = [row('Anna', [10_000], start), row('Bo', [17_653], start)];
    expect(rows.map((r) => r.points)).toEqual([50, 50]);
    expect(rank(rows, 'Poäng', isoWeek(start).id).map((r) => r.row.name)).toEqual(['Bo', 'Anna']);
  });
  it('delar ut utmärkelsen på tisdagen till den som gick mest hela veckan', () => {
    const group = (today: string) => [row('Anna', week(14_000), today), row('Bo', week(9000), today)];
    expect(stepWins(group(addDays(start, 6)), 'Anna', addDays(start, 6))).toEqual([]);
    expect(stepWins(group(monday), 'Anna', monday)).toEqual([]);
    expect(stepWins(group(tuesday), 'Anna', tuesday)).toEqual(['2027-W01']);
    expect(stepWins(group(tuesday), 'Bo', tuesday)).toEqual([]);
  });
  it('räknar med söndagens steg som fylls i på måndagen', () => {
    const rows = [row('Anna', week(10_000), tuesday), row('Bo', [...week(9500).slice(1), 20_000], tuesday)];
    expect(stepWins(rows, 'Anna', tuesday)).toEqual([]);
    expect(stepWins(rows, 'Bo', tuesday)).toEqual(['2027-W01']);
  });
  it('kräver hela veckan och minst två som har gått', () => {
    const sunday = addDays(start, 6);
    const late = row('Cia', [], tuesday, { startDate: sunday, days: { [sunday]: { steps: 30_000 } } });
    expect(late.weekSteps['2027-W01']).toBe(30_000);
    const anna = row('Anna', week(14_000), tuesday);
    expect(stepWins([anna, row('Bo', week(9000), tuesday), late], 'Cia', tuesday)).toEqual([]);
    expect(stepWins([anna, row('Bo', week(9000), tuesday), late], 'Anna', tuesday)).toEqual(['2027-W01']);
    expect(stepWins([anna, row('Bo', [], tuesday), late], 'Anna', tuesday)).toEqual([]);
    expect(stepWins([], 'Anna', tuesday)).toEqual([]);
  });
  it('ger alla i topp utmärkelsen vid lika', () => {
    const rows = [row('Anna', week(12_000), tuesday), row('Bo', week(12_000), tuesday), row('Cia', week(8000), tuesday)];
    expect(['Anna', 'Bo', 'Cia'].map((id) => stepWins(rows, id, tuesday).length)).toEqual([1, 1, 0]);
  });
  it('hämtar ikapp veckor när appen inte har öppnats', () => {
    const today = addDays(start, 23);
    const rows = [row('Anna', [...week(14_000), ...week(5000), ...week(14_000)], today), row('Bo', Array.from({ length: 21 }, () => 9000), today)];
    expect(stepWins(rows, 'Anna', today).sort()).toEqual(['2027-W01', '2027-W03']);
    expect(stepWins(rows, 'Bo', today)).toEqual(['2027-W02']);
  });
  it('sparar varje vecka en gång och ger en valör per vecka', () => {
    const a = lib.actions;
    a.startOver(start);
    a.addStepWins([]);
    a.addStepWins(['2027-W01']);
    const before = lib.getData();
    a.addStepWins(['2027-W01']);
    expect(lib.getData()).toBe(before);
    a.addStepWins(['2027-W01', '2027-W02']);
    expect(lib.getData().stepWins).toEqual([{ id: '2027-W01' }, { id: '2027-W02' }]);
    const levels = (n: number) => earnedMedals(computeStats(data({ stepWins: Array.from({ length: n }, (_, i) => ({ id: `2027-W0${i + 1}` })) }), start));
    expect([0, 1, 2, 3, 4, 5].map((n) => levels(n).length)).toEqual([0, 1, 2, 3, 4, 4]);
    expect(levels(1)).toEqual(['flestasteg:1']);
    // Poängen påverkas inte.
    expect(sync.buildRow(lib.getData(), 'x', start).points).toBe(0);
    a.startOver(start);
    expect(lib.getData().stepWins).toEqual([]);
  });
  it('slås ihop mellan enheter, och en äldre version utan fältet tar inte bort något', () => {
    const both = merge({ stepWins: [{ id: '2027-W01' }] }, { stepWins: [{ id: '2027-W01' }, { id: '2027-W02' }] }, { stepWins: [{ id: '2027-W01' }, { id: '2027-W03' }] }) as AppData;
    expect(both.stepWins.map((w) => w.id).sort()).toEqual(['2027-W01', '2027-W02', '2027-W03']);
    const { stepWins: _missing, ...old } = data();
    expect(parse(serialize(old as AppData))).not.toBeNull();
    expect(lib.read(JSON.stringify(old)).stepWins).toEqual([]);
    expect(lib.read(JSON.stringify({ ...old, stepWins: 'fel' })).stepWins).toEqual([]);
    expect(parse(JSON.stringify({ app: 'form30', data: { ...old, stepWins: 'fel' } }))).toBeNull();
  });
  it('räknar bara säsongens veckor i diplomet', () => {
    const second = addDays(start, 30);
    const d = data({ season: 2, startDate: second, history: [{ season: 1, startDate: start, points: 100, passes: 1 }], stepWins: [{ id: '2027-W01' }, { id: isoWeek(addDays(second, 10)).id }] });
    expect([diplomaData(d, 1), diplomaData(d, 2)].map((x) => x.stats.stepWins)).toEqual([1, 1]);
  });
});

describe('animationer', () => {
  it('finns för alla 23 övningar och håller armar och ben hela', () => {
    expect(EASIER.map((e) => e.id)).toEqual(EXERCISES.map((e) => easierId(e.id)));
    expect(Object.keys(MOVES).sort()).toEqual([...EXERCISES, ...WARMUP, ...CALM, ...EASIER].map((e) => e.id).sort());
    for (const [id, move] of Object.entries(MOVES)) {
      for (let phase = 0; phase < 1; phase += 0.05) {
        const s = move.at(phase);
        const check = ([root, joint, end]: Limb<V>, first: number, second: number) => {
          expect(size(sub(joint, root)), id).toBeCloseTo(first, 1);
          expect(size(sub(end, joint)), id).toBeCloseTo(second, 1);
          // Ingen led eller fot får gå ned genom golvet.
          expect(Math.min(joint[1], end[1]), `${id} ${phase.toFixed(2)}`).toBeGreaterThan(1.5);
        };
        s.legs.forEach((l) => check(l, BONES.thigh, BONES.shin));
        s.arms.forEach((l) => check(l, BONES.upperArm, BONES.forearm));
        expect([...s.head, ...s.toes.flat()].every(Number.isFinite), id).toBe(true);
      }
    }
  });
});

describe('fystestet ligger kvar tills det är gjort', () => {
  const pass = { pass: { kind: 'pass' as const, mode: 'vuxen' as const, at: '' } };
  const on = (n: number) => addDays(start, n - 1);
  const values = [20, 30, 60, 25, 20, 0, 10];
  /** Alla dagar till och med n är gjorda, utom testerna i listan. */
  const until = (n: number, missing: number[] = []) => ({
    days: Object.fromEntries(Array.from({ length: n }, (_, i) => i + 1).filter((day) => ![1, 15, 30].includes(day)).map((day) => [on(day), pass])),
    fitness: Object.fromEntries([1, 15, 30].filter((day) => day <= n && !missing.includes(day)).map((day) => [day, { values, savedAt: '' }])),
  });
  const find = (d: AppData, n: number, date: string) => computeSeason(d, date).days[n - 1];

  it('ersätter dagens pass för den som missade dag 1, och låser övriga pass', () => {
    const late = data();
    const s = computeSeason(late, on(2));
    expect(s.days.slice(0, 5).map((d) => [d.test?.day ?? null, d.locked])).toEqual([[null, true], [1, false], [null, true], [null, true], [null, false]]);
    expect([missedDays(late, on(2)), waitingTest(late, on(2))?.date]).toEqual([[], on(2)]);
    // Dag för dag tills det är gjort. Schemat i övrigt är detsamma.
    expect([3, 5, 9, 11].map((n) => waitingTest(late, on(n))?.date)).toEqual([3, 5, 9, 11].map(on));
    const done = data({ fitness: { 1: { values, savedAt: '', late: 1, date: on(2) } } });
    const after = computeSeason(done, on(2));
    expect(after.days[1]).toMatchObject({ done: 'test', late: false, passPoints: 100, test: { season: 1, day: 1 } });
    expect(after.days.slice(0, 5).map((d) => d.locked)).toEqual([false, false, false, false, false]);
    expect(after).toMatchObject({ points: 100, passes: 1, streak: 1 });
    // Dag 1 kan nu tas igen som ett vanligt pass.
    expect(missedDays(done, on(2)).map((d) => [d.day, d.test])).toEqual([[1, null]]);
    expect(computeSeason({ ...done, days: { [on(1)]: { pass: { ...pass.pass, late: 1 } } } }, on(2))).toMatchObject({ points: 190, passes: 2, streak: 2 });
  });
  it('tvingar inte den som redan har kört pass utan testet, men det kan tas igen', () => {
    const d = data({ days: { [on(2)]: pass } });
    for (const n of [2, 3, 5]) {
      expect(computeSeason(d, on(n)).days.some((x) => x.locked), `dag ${n}`).toBe(false);
      expect(find(d, n, on(n)).test, `dag ${n}`).toBeNull();
    }
    expect(missedDays(d, on(2)).map((x) => [x.day, x.test?.day])).toEqual([[1, 1]]);
    expect(find({ ...d, fitness: { 1: { values, savedAt: '', late: 1 } } }, 1, on(2))).toMatchObject({ done: 'test', late: true, points: 90 });
    // Dag 15 gäller som vanligt.
    expect(waitingTest(d, on(16))).toMatchObject({ day: 16, test: { day: 15 } });
    // Efter en ny start börjar alla med testet.
    expect(waitingTest(data(), start)).toMatchObject({ day: 1, test: { day: 1 } });
  });
  it('gäller även den som är tidigt ute', () => {
    const before = addDays(start, -1);
    // Före dag 1 räknas inget. Passen är inte låsta, eftersom de då bara kan köras som extra träning.
    expect([1, 2, 3].map((n) => [find(data(), n, before).test?.day ?? null, find(data(), n, before).locked])).toEqual([[1, false], [null, false], [null, false]]);
    expect([canRecord(1, 0), canRecord(2, 0), canRecord(1, -1), canRecord(1, 1), canRecord(3, 1)]).toEqual([false, false, false, true, true]);
    expect([waitingTest(data(), before), waitingTest(data(), start)?.day]).toEqual([undefined, 1]);
    expect(find(data(), 2, start).locked).toBe(true);
  });
  it('gäller dag 15, men låser inte passen före testet', () => {
    const d = data(until(13));
    expect([14, 15, 16].map((n) => find(d, n, on(14)).locked)).toEqual([false, false, true]);
    const missed = data(until(15, [15]));
    expect(waitingTest(missed, on(16))).toMatchObject({ day: 16, test: { season: 1, day: 15 } });
    expect(find(missed, 15, on(16))).toMatchObject({ test: null, locked: true });
    // Tre dagar före nästa test faller det bort, så att det inte blir två tätt efter varandra.
    expect([26, 27, 29].map((n) => waitingTest(missed, on(n))?.test?.day ?? null)).toEqual([15, null, 30]);
    expect(find(missed, 27, on(27))).toMatchObject({ test: null, locked: false });
    expect(find(missed, 15, on(27))).toMatchObject({ test: { day: 15 }, done: null });
    expect([11, 12, 13].map((n) => waitingTest(data(), on(n))?.test?.day ?? null)).toEqual([1, null, 15]);
  });
  it('följer med över säsongsbytet när dag 30 har missats', () => {
    const a = lib.actions;
    lib.actions.restore(data(until(30, [30])), null);
    a.continueSeason(on(31));
    const next = lib.getData();
    expect(next).toMatchObject({ season: 2, startDate: on(31), fitness: {} });
    expect(waitingTest(next, on(31))).toMatchObject({ day: 1, date: on(31), test: { season: 1, day: 30 } });
    expect(testDate(next, { season: 1, day: 30 })).toBe(on(30));
    expect(computeSeason(next, on(31)).days.slice(0, 3).map((d) => d.locked)).toEqual([false, true, true]);
    expect(missedDays(next, on(31))).toEqual([]);
    a.saveFitness(30, values, 1, 1, on(31));
    const saved = lib.getData();
    expect(saved.history[0]).toMatchObject({ points: next.history[0].points, fitness: { 30: { late: 1, date: on(31) } } });
    expect(computeSeason(saved, on(31))).toMatchObject({ points: 100, passes: 1 });
    expect(computeSeason(saved, on(31)).days[0]).toMatchObject({ done: 'test', test: { season: 1, day: 30 } });
    expect(baseline(saved, 2)?.values).toEqual(values);
    expect(diplomaData(saved, 1).tests).not.toBeNull();
    // Nu kan dag 30 tas igen som ett vanligt pass, och resten är öppet.
    expect(missedDays(saved, on(31)).map((d) => [d.day, d.test])).toEqual([[30, null]]);
    expect(waitingTest(saved, on(31))).toBeUndefined();
    // Raderas testet ligger det där igen.
    a.removeFitness({ season: 1, day: 30 });
    expect(waitingTest(lib.getData(), on(32))?.date).toBe(on(32));
  });
  it('behåller dagen när en siffra rättas och låser aldrig något i barnläge', () => {
    const a = lib.actions;
    lib.actions.restore(data(), null);
    a.saveFitness(1, values, 1, 1, on(2));
    a.saveFitness(1, [21, ...values.slice(1)], 4, 1);
    expect(lib.getData().fitness[1]).toMatchObject({ values: [21, ...values.slice(1)], late: 1, date: on(2) });
    const child = computeSeason(data({ mode: 'barn' }), on(3));
    expect(child.days.some((d) => d.test || d.locked)).toBe(false);
    expect(missedDays(data({ mode: 'barn' }), on(3))).toHaveLength(2);
  });
});

describe('burpees', () => {
  it('har nästan raka armar när händerna inte är i golvet, och händerna möts över huvudet', () => {
    for (const id of ['halva-burpees', 'hela-burpees', 'latt-halva-burpees', 'latt-hela-burpees']) {
      let highest = 0;
      for (let phase = 0; phase < 1; phase += 0.005) {
        const { arms, head } = MOVES[id].at(phase);
        for (const [shoulder, , hand] of arms) {
          if (hand[1] < 12) continue;
          // En vikt arm såg avbruten ut när figuren reste sig.
          expect(size(sub(hand, shoulder)), `${id} ${phase.toFixed(3)}`).toBeGreaterThan(34);
          highest = Math.max(highest, hand[1] - head[1]);
        }
      }
      expect(highest, id).toBeGreaterThan(20);
    }
  });
});

describe('pass i förväg och Säsong 2', () => {
  const pass = { pass: { kind: 'pass' as const, mode: 'vuxen' as const, at: '' } };
  it('kan göras på dagen och upp till två dagar före eller efter', () => {
    expect([2, 3, 4, 5, 6, 7, 8].map((day) => canRecord(day, 5))).toEqual([false, true, true, true, true, true, false]);
  });
  it('räknas på passets egen dag och håller streaken vid liv', () => {
    const days = { [start]: pass, [addDays(start, 1)]: pass };
    const early = computeSeason(data({ days }), start);
    expect(early.days[1]).toMatchObject({ done: 'pass', points: 100 });
    expect(early).toMatchObject({ streak: 1, streakDate: addDays(start, 1) });
    expect(computeSeason(data({ days }), addDays(start, 1)).streak).toBe(2);
  });
  it('visar nästa säsong från dag 21', () => {
    expect(computeSeason(data(), addDays(start, 19)).nextSeasonVisible).toBe(false);
    expect(computeSeason(data(), addDays(start, 20)).nextSeasonVisible).toBe(true);
  });
});

describe('uppvärmning, tal, snitt och veckomål', () => {
  it('lägger uppvärmningen före passet utan att ändra passets tid', () => {
    const w = getWorkout('vuxen', 2);
    const phases = buildPhases(w, true);
    expect(phases.slice(0, 5).map((p) => p.kind)).toEqual(['warmup', 'warmup', 'warmup', 'warmup', 'prep']);
    expect(phases.slice(0, 4).reduce((sum, p) => sum + p.seconds, 0)).toBe(120);
    expect(phases.slice(4)).toEqual(buildPhases(w));
    const jumped = timer.jumpTo(phases, timer.startTimer(phases, 0), 4, 5000);
    expect(jumped).toMatchObject({ index: 4, endsAt: 15_000 });
  });
  it('säger bara Kör och Vila', () => {
    expect(Object.keys(import.meta.glob('../src/assets/rost/*.mp3')).map((p) => p.split('/').pop())).toEqual(['kor.mp3', 'vila.mp3']);
  });
  it('räknar snittet på dagar sedan start', () => {
    const pass = { pass: { kind: 'pass' as const, mode: 'vuxen' as const, at: '' } };
    const d = data({ days: { [start]: pass, [addDays(start, 1)]: pass, [addDays(start, 4)]: pass } });
    const at = (n: number) => standing(d, computeSeason(d, addDays(start, n))).average;
    // Dag 3 har inga poäng än och räknas först när den har passerat. Pass i förväg räknas på sin dag.
    expect([at(0), at(2), at(3)]).toEqual([100, 100, 66.7]);
  });
  it('summerar gruppens extra antal per vecka', () => {
    const entry = (date: string, kind: string, amount: number) => ({ id: date + kind, date, kind, amount });
    const d = data({ extras: [entry(start, 'armhavningar', 15), entry(addDays(start, 2), 'armhavningar', 20), entry(addDays(start, -1), 'situps', 9)] });
    const mine = { weekExtras: weekExtras(d, addDays(start, 3)) };
    const other = { weekExtras: { '2027-W01': { armhavningar: 100, planka: 60 } } };
    expect(teamTotals([mine, other], '2027-W01')).toEqual({ armhavningar: 135, situps: 0, knaboj: 0, planka: 60 });
  });
  it('räknar veckomålet på dem som är aktiva', () => {
    const person = (id: string, patch: Partial<Participant> = {}): Participant => ({
      id, name: id, points: 0, passes: 0, streak: 0, streakDate: null, weekSteps: {}, average: 0, averageSteps: 0, since: '2027-01-04', medals: 0, weeks: {}, weekExtras: {},
      month: { points: 0, passes: 0, steps: 0 }, ...patch,
    });
    const week = (points: number) => ({ points, passes: 0, done: 0 });
    // Första veckan räknas alla som har öppnat appen, även före det första passet. Den som har valt ett senare startdatum räknas inte.
    const away = person('inte öppnad efter ny start', { month: undefined });
    expect(activeCount([person('a'), person('b'), away, person('c', { since: '2027-01-12' })], '2027-01-04')).toBe(2);
    // Vecka 2: poäng, steg eller extra den här eller förra veckan räcker. Den som aldrig kom i gång räknas inte längre.
    const group = [
      person('poäng nu', { weeks: { '2027-W02': week(100) } }), person('poäng förra', { weeks: { '2027-W01': week(80), '2027-W02': week(0) } }),
      person('steg', { weekSteps: { '2027-W01': 4_000 } }), person('extra', { weekExtras: { '2027-W02': { situps: 10 } } }), person('borta'), person('ny', { since: '2027-01-13' }),
      person('äldre version', { since: '' }),
    ];
    expect(activeCount(group, '2027-01-11')).toBe(5);
    expect(activeCount([person('ensam')], '2027-02-01')).toBe(1);
    const full = Object.fromEntries(TEAM_GOALS.map((g) => [g.id, g.perPerson * 2]));
    const pair = [person('a', { weekExtras: { '2027-W01': full } }), person('b')];
    expect(teamWeek(pair, '2027-01-04')).toMatchObject({ id: '2027-W01', active: 2, reached: 4, helpers: [{ id: 'a' }] });
    expect(teamWeek([...pair, person('c')], '2027-01-04')).toMatchObject({ active: 3, reached: 0 });
  });
  it('skriver ut samma veckomål i texterna som det som gäller', () => {
    const [push, sit, squat, plank] = TEAM_GOALS.map((g) => g.perPerson);
    const faq = FAQ.find((item) => item.icon === 'grupp')!.body.join(' ').replaceAll('**', '');
    for (const text of [faq, INFO.mal.join(' ')]) expect(text).toContain(`${push} armhävningar, ${sit} sit-ups, ${squat} knäböj och ${plank / 60} minuter planka`);
    expect(INFO.mal.join(' ')).toContain(`${push / 2} armhävningar, ${sit / 2} sit-ups, ${squat / 2} knäböj och ${plank / 120} minut planka två gånger`);
  });
});

describe('statistik och utmärkelser', () => {
  const pass = (at = '') => ({ pass: { kind: 'pass' as const, mode: 'vuxen' as const, at } });
  it('sammanfattar veckan för topplistan', () => {
    const days = { [start]: { ...pass(), steps: 10000 }, [addDays(start, 2)]: pass(), [addDays(start, 7)]: pass() };
    const s = computeSeason(data({ days }), addDays(start, 7));
    expect(weekSummaries(s.days)['2027-W01']).toEqual({ points: 250, passes: 2, done: 0b101 });
    expect(weekSummaries(s.days)['2027-W02']).toEqual({ points: 100, passes: 1, done: 0b1 });
  });
  it('ger valörer för streak, hel vecka, morgonpass och comeback', () => {
    const early = new Date(2027, 0, 4, 6, 30).toISOString();
    const days = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [addDays(start, i), pass(i === 0 ? early : '')]));
    delete days[addDays(start, 7)];
    // Den missade dagen är inte längre möjlig att ta igen.
    const stats = computeStats(data({ days }), addDays(start, 10));
    expect(stats).toMatchObject({ bestStreak: 7, perfectWeeks: 1, early: 1, comebacks: 1, completion: 80 });
    expect(earnedMedals(stats)).toEqual(['streak:1', 'streak:2', 'pass:1', 'vecka:1', 'morgon:1', 'comeback:1']);
  });
  it('räknar ett pass i förväg men inte dagar som inte har varit', () => {
    const stats = computeStats(data({ days: { [start]: pass(), [addDays(start, 1)]: pass() } }), start);
    expect(stats).toMatchObject({ passes: 2, bestStreak: 2, completion: 100, comebacks: 0 });
  });
  it('ger ingen stegvecka förrän hela veckan har passerat', () => {
    const d = data({ days: steps([9000, 9000, 9000, 9000, 9000, 9000, 9000]) });
    expect(computeStats(d, addDays(start, 6)).bestStepWeek).toBe(0);
    expect(computeStats(d, addDays(start, 7)).bestStepWeek).toBe(9000);
  });
  it('räknar fystestet i träningstiden, lika länge som ett pass', () => {
    const fitness = { 1: { values: [1, 1, 1, 1, 1, 0, 1], savedAt: '' } };
    expect(computeStats(data({ fitness, days: { [addDays(start, 1)]: pass() } }), addDays(start, 1)).minutes).toBe(TEST_MINUTES + 15);
  });
  it('jämför fystest med föregående test', () => {
    const fitness = { 1: { values: [20, 20, 60, 30, 30, 8], savedAt: '' }, 15: { values: [25, 20, 90, 30, 30, 8], savedAt: '' } };
    expect(computeStats(data({ fitness }), addDays(start, 15))).toMatchObject({ bestImprovement: 50, bestPushUps: 25, bestPlank: 90 });
  });
});

describe('vikt och midjemått', () => {
  it('räknar BMI och läser tal med komma', () => {
    expect(bmi(80, 180)).toBe(24.7);
    expect([parseNumber('84,25'), parseNumber('84.2'), parseNumber(''), parseNumber('1,2,3')]).toEqual([84.3, 84.2, null, null]);
  });
  it('visar varje loggat värde', () => {
    const body = { [start]: { weight: 80 }, [addDays(start, 2)]: { weight: 81, waist: 90 }, [addDays(start, 7)]: { weight: 79 } };
    expect(bodySeries(data({ body }), 'vikt').map((p) => p.value)).toEqual([80, 81, 79]);
    expect(bodySeries(data({ body }), 'bmi')).toEqual([]);
    expect(bodySeries(data({ body, height: 180 }), 'bmi')[0].value).toBe(24.7);
  });
  it('skickas aldrig till databasen och visas inte för barn', () => {
    const d = data({ name: 'Test', body: { [start]: { weight: 87.6, waist: 93.4 } }, height: 187, age: 46, goalWeight: 81.9 });
    expect(JSON.stringify(sync.buildRow(d, 'x', start))).not.toMatch(/87\.6|93\.4|187|46|81\.9/);
    expect([bodyLogVisible(d), bodyLogVisible({ ...d, age: 15 }), bodyLogVisible({ ...d, mode: 'barn' })]).toEqual([true, false, false]);
  });
  it('ger jämna skalsteg som täcker värdena', () => {
    expect(scale([98, 115.7])).toEqual([95, 100, 105, 110, 115, 120]);
    expect(scale([80])).toEqual([80, 80.5, 81]);
  });
});

describe('diplom och hejarop', () => {
  it('ges inte för en säsong där inget är loggat', () => {
    const idle = data({ season: 3, startDate: addDays(start, 60), history: [
      { season: 1, startDate: start, points: 100, passes: 1 }, { season: 2, startDate: addDays(start, 30), points: 0, passes: 0 },
    ] });
    expect(finishedSeasons(idle, addDays(start, 61))).toEqual([1]);
  });
  const pass = { pass: { kind: 'pass' as const, mode: 'vuxen' as const, at: '' } };
  it('finns när dag 30 är genomförd eller har passerat', () => {
    const last = { [addDays(start, 29)]: pass };
    expect(finishedSeasons(data({ days: last }), addDays(start, 28))).toEqual([]);
    expect(finishedSeasons(data(), addDays(start, 29))).toEqual([]);
    expect(finishedSeasons(data({ days: last, mode: 'barn' }), addDays(start, 29))).toEqual([1]);
  });
  it('räknar bara den valda säsongen', () => {
    const second = addDays(start, 30);
    const fitness = { 1: { values: [10, 1, 1, 1, 1, 1], savedAt: '' }, 30: { values: [15, 1, 1, 1, 1, 1], savedAt: '' } };
    const d = data({
      season: 2, startDate: second, history: [{ season: 1, startDate: start, points: 300, passes: 3, fitness }],
      days: { [addDays(start, 1)]: { ...pass, steps: 10000 }, [second]: { ...pass, steps: 20000 } },
    });
    const result = diplomaData(d, 1);
    expect(result.state).toMatchObject({ points: 350, passes: 3 });
    expect(result.stats.totalSteps).toBe(10000);
    expect(result.tests!.map((t) => t.values[0])).toEqual([10, 15]);
  });
  it('visar Heja bara för den som missade gårdagen utan sjukdag', () => {
    const at = (days: AppData['days'], n: number) => sync.missedYesterday(sync.buildRow(data({ days }), 'x', addDays(start, n)), addDays(start, n));
    expect(at({}, 0)).toBe(false);
    expect(at({}, 1)).toBe(true);
    expect(at({ [start]: pass }, 1)).toBe(false);
    expect(at({ [start]: { sick: true } }, 1)).toBe(false);
    // Raden kan vara gammal om personen inte har öppnat appen.
    const old = sync.buildRow(data({ days: { [start]: pass } }), 'x', start);
    expect([sync.missedYesterday(old, addDays(start, 1)), sync.missedYesterday(old, addDays(start, 2))]).toEqual([false, true]);
  });
});

describe('säkerhetskopia', () => {
  it('ger en kod som går att skriva av', () => {
    const code = newCode();
    expect(formatCode(code)).toMatch(/^([A-HJ-NP-Z2-9]{5}-){3}[A-HJ-NP-Z2-9]{5}$/);
    expect(readCode(` ${formatCode(code).toLowerCase()} `)).toBe(code);
    expect([readCode('ABC'), readCode('0'.repeat(20))]).toEqual([null, null]);
  });
  it('krypterar så att bara rätt kod öppnar kopian', async () => {
    const [code, other] = [newCode(), newCode()];
    const text = serialize(data({ name: 'Åsa', body: { [start]: { weight: 87.6 } } }));
    const payload = await encrypt(text, code);
    expect(payload).not.toContain('87.6');
    expect(await decrypt(payload, code)).toBe(text);
    await expect(decrypt(payload, other)).rejects.toThrow();
    expect(await storageKey(code)).toMatch(/^[0-9a-f]{64}$/);
    expect(await storageKey(code)).not.toContain(code.toLowerCase());
  });
  it('återställer allt men behåller inte koden eller notiserna i kopian', () => {
    const a = lib.actions;
    a.clearDevice();
    a.setName('Anna');
    a.saveBody(lib.getData().startDate, { weight: 80 });
    a.setPush({ on: true });
    a.setAccount({ user: 'anna', code: 'X'.repeat(20), rev: 1, savedAt: '' });
    const before = lib.getData();
    const file = serialize(before);
    expect(file).not.toContain('XXXXX');
    a.clearDevice();
    a.restore(parse(file)!, null);
    expect(lib.getData()).toEqual({ ...before, account: null, push: { ...before.push, on: false } });
  });
  it('läser äldre kopior och avvisar annat', () => {
    const old = { version: 1, deviceId: 'a', secret: 'b', startDate: start, days: {}, fitness: {} };
    lib.actions.restore(parse(JSON.stringify({ app: 'form30', data: old }))!, null);
    expect(lib.getData()).toMatchObject({ deviceId: 'a', passbank: [], push: { reminder: true } });
    for (const bad of ['', '{}', '[]', '{"app":"form30","data":{}}', JSON.stringify({ app: 'form30', data: { ...old, days: [] } })]) expect(parse(bad)).toBeNull();
  });
});

describe('konto och synk mellan enheter', () => {
  const base = { steps: 1, days: { a: { steps: 1 }, b: { pass: { at: 'x' } } }, passbank: [{ id: '1' }, { id: '2' }], medals: ['m1'] };
  it('behåller det som har ändrats på båda enheterna', () => {
    const mine = { ...base, days: { ...base.days, a: { steps: 1, sick: true } }, passbank: [{ id: '1' }, { id: '2' }, { id: '3' }], medals: ['m1', 'm2'] };
    const theirs = { ...base, days: { ...base.days, a: { steps: 900 }, c: { steps: 5 } }, passbank: [{ id: '2' }], medals: ['m1', 'm3'] };
    expect(merge(base, mine, theirs)).toEqual({
      steps: 1, days: { a: { steps: 900, sick: true }, b: { pass: { at: 'x' } }, c: { steps: 5 } },
      passbank: [{ id: '2' }, { id: '3' }], medals: ['m1', 'm3', 'm2'],
    });
  });
  it('raderar det som raderats på den ena enheten men aldrig en nyare ändring', () => {
    const { b: _b, ...days } = base.days;
    expect(merge(base, { ...base, days }, { ...base, steps: 2 })).toEqual({ ...base, steps: 2, days });
    expect(merge({ a: { n: 1 } }, {}, { a: { n: 2 } })).toEqual({ a: { n: 2 } });
    expect(merge(undefined, { a: 1 }, { a: 2, okant: 3 })).toEqual({ a: 1, okant: 3 });
  });
  it('blir lika på båda enheterna och stannar där', () => {
    const [m, t] = [{ ...base, steps: 7 }, { ...base, days: { ...base.days, d: { steps: 3 } } }];
    const first = merge(base, m, t);
    expect(same(merge(t, first, first), first)).toBe(true);
    expect(same(merge(base, t, first), first)).toBe(true);
    expect(same({ a: 1, b: [1] }, { b: [1], a: 1 })).toBe(true);
  });
  it('blandar aldrig två resultat från samma fystest eller två pass samma dag', () => {
    const test = (first: number, late?: number) => ({ values: [first, 1, 1, 1, 1, 0, 1], savedAt: `t${first}`, ...(late && { late }) });
    expect(merge({ fitness: {} }, { fitness: { 1: test(44) } }, { fitness: { 1: test(39, 2) } })).toEqual({ fitness: { 1: test(44) } });
    const pass = (at: string, late?: number) => ({ kind: 'pass', mode: 'vuxen', at, ...(late && { late }) });
    expect(merge({ days: {} }, { days: { d: { pass: pass('a') } } }, { days: { d: { steps: 5, pass: pass('b', 1) } } })).toEqual({ days: { d: { steps: 5, pass: pass('a') } } });
  });
  it('lägger allt i rätt säsong när en enhet byter innan den har hunnit synka', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-02-03T08:00:00'));
    const result = { values: [20, 20, 60, 30, 30, 0, 10], savedAt: 'x' };
    const done = (from: number, to: number) => Object.fromEntries(Array.from({ length: to - from + 1 }, (_, i) =>
      [addDays(start, from + i - 1), { pass: { kind: 'pass', mode: 'vuxen', at: 'x' } as const }]));
    const shared = data({ name: 'A', fitness: { 1: result }, days: done(2, 9), account: { user: 'a', code: 'K', rev: 1, savedAt: '' } });
    // Telefonen har använts varje dag. Surfplattan har legat sedan dag 9 och öppnas först på dag 31.
    const phone = { ...shared, fitness: { 1: result, 15: result, 30: result }, days: { ...done(2, 14), ...done(16, 29) } };
    lib.actions.restore(shared, shared.account);
    expect(lib.getData()).toMatchObject({ season: 2, history: [{ season: 1, passes: 9 }] });
    lib.actions.mergeCloud(parse(serialize(shared)), parse(serialize(phone))!, 2);
    const merged = lib.getData();
    expect(merged).toMatchObject({ season: 2, startDate: '2027-02-03', fitness: {} });
    expect(merged.history).toEqual([{ season: 1, startDate: start, points: 3000, passes: 30, fitness: { 1: result, 15: result, 30: result } }]);
    vi.useRealTimers();
  });
  it('räknar fram skilda nycklar ur lösenordet', async () => {
    const [one, two, wrong] = await Promise.all([derive('hemligt123', 'salt'), derive('hemligt123', 'annat'), derive('hemligt124', 'salt')]);
    expect(one.proof).toMatch(/^[0-9a-f]{64}$/);
    expect(new Set([one.proof, one.key, two.proof, wrong.proof, wrong.key]).size).toBe(5);
    const code = newCode();
    expect(await decrypt(await encrypt(code, one.key), one.key)).toBe(code);
  });
  it('godtar bara rimliga konton', () => {
    expect(loginName('  Åsa   Berg ')).toBe('åsa berg');
    expect(checkSignup('Anna', 'langtlosen')).toBeNull();
    expect([checkSignup('A', 'langtlosen'), checkSignup('Anna', 'kort'), checkSignup('Annabella', 'annabella')].every(Boolean)).toBe(true);
  });
  it('visar kontot med stora och små bokstäver som de skrevs, även när en äldre version sparade det med små', () => {
    expect(typedName('  MJ   get fit ')).toBe('MJ get fit');
    const account = { user: 'mj get fit', code: 'K', rev: 1, savedAt: '' };
    const user = (d: object) => lib.read(JSON.stringify({ ...lib.defaultData(), account, ...d })).account?.user;
    expect(user({ name: 'MJ get fit' })).toBe('MJ get fit');
    // Ett annat namn i topplistan påverkar inte kontot.
    expect(user({ name: 'Maja' })).toBe('mj get fit');
    // En trasig uppgift om kontot får aldrig göra att resten går förlorat.
    for (const broken of [5, {}, { user: 7 }, []]) expect(lib.read(JSON.stringify({ ...lib.defaultData(), name: 'Maja', account: broken }))).toMatchObject({ name: 'Maja' });
    const a = lib.actions;
    a.clearDevice();
    a.setName('Åsa Berg');
    a.setAccount({ ...account, user: 'åsa berg' });
    expect(lib.getData().account?.user).toBe('Åsa Berg');
    // Byts namnet i topplistan ligger kontots namn kvar.
    a.setName('Åsa B');
    expect(lib.getData().account?.user).toBe('Åsa Berg');
    // Inloggning på en ny telefon med små bokstäver.
    a.restore({ name: 'Åsa Berg' }, { ...account, user: 'åsa berg' });
    expect(lib.getData().account?.user).toBe('Åsa Berg');
    a.clearDevice();
  });
  it('byter identitet vid utloggning och behåller enhetens egna val vid synk', () => {
    const a = lib.actions;
    a.clearDevice();
    a.setPush({ on: true });
    a.setAccount({ user: 'anna', code: 'X'.repeat(20), rev: 1, savedAt: '' });
    const before = lib.getData();
    a.mergeCloud(parse(serialize(before)), parse(serialize({ ...before, name: 'Anna', push: { ...before.push, cheer: false } }))!, 4);
    expect(lib.getData()).toMatchObject({ name: 'Anna', push: { on: true, cheer: false }, account: { rev: 4, user: 'anna' } });
    a.clearDevice();
    expect(lib.getData()).toMatchObject({ name: '', account: null, seenWelcome: false });
    expect(lib.getData().deviceId).not.toBe(before.deviceId);
  });
  it('nollställer allt som är loggat vid ny start men behåller konto och inställningar', () => {
    const a = lib.actions;
    a.clearDevice();
    a.setStartDate(todayKey());
    a.setName('Anna');
    a.markWelcomeSeen();
    a.setVoice(false);
    a.setEasier(['armhavningar'], true);
    a.setAccount({ user: 'anna', code: 'X'.repeat(20), rev: 3, savedAt: '' });
    const old = lib.getData();
    a.completePass(old.startDate, 'vuxen');
    a.saveSteps(old.startDate, 9000);
    a.saveFitness(1, [1, 2, 3, 4, 5, 6]);
    a.addActivity({ name: 'Löpning', minutes: 24 });
    const logged = lib.getData();
    const later = addDays(todayKey(), 5);
    a.applyRound(1, later);
    const fresh = lib.getData();
    expect(fresh).toMatchObject({ name: 'Anna', voice: false, easier: ['armhavningar'], startDate: later, round: 1, days: {}, fitness: {}, activities: [], seenWelcome: true, deviceId: old.deviceId, account: { user: 'Anna' } });
    // En annan telefon med gamla uppgifter får inte fylla på dem igen, och den nya vinner åt andra hållet.
    a.mergeCloud(parse(serialize(logged)), parse(serialize(logged))!, 9);
    expect(lib.getData()).toMatchObject({ days: {}, round: 1, account: { rev: 9 } });
    a.restore(parse(serialize(logged))!, logged.account);
    a.mergeCloud(parse(serialize(logged)), parse(serialize(fresh))!, 10);
    expect(lib.getData()).toMatchObject({ days: {}, fitness: {}, round: 1, startDate: later });
  });
  it('ger alla gruppens dag 1 till och med första veckan, och föreslår därefter dagens datum', () => {
    vi.useFakeTimers();
    const at = (time: string) => {
      vi.setSystemTime(new Date(time));
      return lib.defaultData().startDate;
    };
    expect(['2026-12-31T10:00:00', '2027-01-03T23:59:00', '2027-01-04T00:01:00', '2027-01-10T23:59:00', '2027-01-11T00:01:00'].map(at))
      .toEqual([GROUP_START, GROUP_START, GROUP_START, GROUP_START, '2027-01-11']);
    // Gruppens omgång från databasen: en start som redan har varit ger den förvalda dagen, en kommande gäller.
    const joining = (time: string, round: string) => {
      vi.setSystemTime(new Date(time));
      lib.actions.clearDevice();
      lib.actions.applyRound(1, round);
      return lib.getData().startDate;
    };
    expect(joining('2026-12-31T10:00:00', '2026-12-28')).toBe(GROUP_START);
    expect(joining('2027-01-03T20:00:00', GROUP_START)).toBe(GROUP_START);
    expect(joining('2027-01-06T10:00:00', GROUP_START)).toBe(GROUP_START);
    expect(joining('2027-01-20T10:00:00', GROUP_START)).toBe('2027-01-20');
    expect(joining('2027-01-20T10:00:00', '2027-02-08')).toBe('2027-02-08');
    // Länken kan ha öppnats första gången för flera dagar sedan. En startdag längre fram och det som är loggat ligger kvar.
    const back = (time: string, stored: string, log = () => {}) => {
      vi.setSystemTime(new Date(`${stored}T10:00:00`));
      lib.actions.clearDevice();
      lib.actions.setStartDate(stored);
      log();
      vi.setSystemTime(new Date(time));
      lib.actions.suggestStart();
      return lib.getData().startDate;
    };
    expect(back('2026-12-31T10:00:00', '2026-12-29')).toBe(GROUP_START);
    expect(back('2027-01-06T10:00:00', GROUP_START)).toBe(GROUP_START);
    expect(back('2027-01-12T10:00:00', GROUP_START)).toBe('2027-01-12');
    expect(back('2026-12-31T10:00:00', '2027-02-08')).toBe('2027-02-08');
    expect(back('2026-12-31T10:00:00', '2026-12-29', () => lib.actions.saveSteps('2026-12-29', 5000))).toBe('2026-12-29');
    expect(back('2026-12-31T10:00:00', '2026-12-29', () => lib.actions.saveFitness(1, [1, 1, 1, 1, 1, 1]))).toBe('2026-12-29');
    expect(back('2026-12-31T10:00:00', '2026-12-29', () => lib.actions.markWelcomeSeen())).toBe('2026-12-29');
    vi.useRealTimers();
  });
  it('nollställer allt som är gjort på prov när gruppens dag 1 är här, även utan nät', () => {
    vi.useFakeTimers();
    const a = lib.actions;
    const now = (time: string) => vi.setSystemTime(new Date(time));
    const empty = { startDate: GROUP_START, days: {}, fitness: {}, body: {}, activities: [], extras: [], stepWins: [], goalWeeks: [], seenMedals: [], history: [], season: 1 };
    now('2026-12-31T10:00:00');
    a.clearDevice();
    a.setName('Anna');
    a.setAccount({ user: 'Anna', code: 'X'.repeat(20), rev: 1, savedAt: '', password: 'hemligt-123', salt: 'ab' });
    a.setMode('vuxen');
    a.markWelcomeSeen();
    expect(lib.getData().startDate).toBe(GROUP_START);
    // Prova appen: en vanlig omgång från i dag, med poäng.
    a.setStartDate(todayKey());
    a.saveFitness(1, [10, 20, 30, 20, 10, 5]);
    a.saveSteps('2026-12-31', 10_000);
    a.completePass('2027-01-01', 'vuxen');
    a.saveBody('2026-12-31', { weight: 80 });
    a.addExtra('situps', 40);
    a.markMedals(['pass:1']);
    expect(computeSeason(lib.getData(), todayKey())).toMatchObject({ today: 1, points: 250, passes: 2 });
    now('2027-01-03T23:59:30');
    expect(a.continueSeason(todayKey())).toBe(false);
    expect(computeSeason(lib.getData(), todayKey())).toMatchObject({ today: 4, points: 250 });
    now('2027-01-04T00:00:10');
    expect(a.continueSeason(todayKey())).toBe(true);
    expect(lib.getData()).toMatchObject({ ...empty, name: 'Anna', round: 0, seenWelcome: true, account: { user: 'Anna', password: 'hemligt-123' } });
    expect(computeSeason(lib.getData(), todayKey())).toMatchObject({ today: 1, points: 0, passes: 0, streak: 0 });
    expect(a.continueSeason(todayKey())).toBe(false);
    // Det som loggas på dag 1 ligger kvar när nystarten kommer från databasen, även om det händer flera gånger.
    a.saveFitness(1, [12, 20, 30, 20, 10, 5]);
    a.saveSteps(GROUP_START, 5_000);
    for (const round of [1, 1, 2]) expect(a.applyRound(round, GROUP_START)).toBe(false);
    expect(lib.getData()).toMatchObject({ round: 2, startDate: GROUP_START, fitness: { 1: { values: [12, 20, 30, 20, 10, 5] } }, days: { [GROUP_START]: { steps: 5_000 } } });
    // En startdag före gruppens går inte att välja efteråt. Annars skulle allt nollställas igen.
    a.setStartDate('2027-01-03');
    expect(lib.getData().startDate).toBe(GROUP_START);
    a.setStartDate('2027-01-05');
    expect(lib.getData().startDate).toBe('2027-01-05');
    vi.useRealTimers();
  });
  it('räknar aldrig ett fystest från före gruppens dag 1', () => {
    vi.useFakeTimers();
    const a = lib.actions;
    const values = [10, 20, 30, 20, 10, 5];
    const join = () => {
      vi.setSystemTime(new Date('2027-01-02T15:00:00'));
      a.clearDevice();
      a.setName('Ny');
      a.markWelcomeSeen();
    };
    // Ett test och ett pass i förväg, som i versionen den 30 december kl. 11.
    join();
    a.saveFitness(1, values);
    a.completePass(addDays(GROUP_START, 1), 'vuxen');
    a.addActivity({ name: 'Löpning', minutes: 30 });
    vi.setSystemTime(new Date('2027-01-04T07:00:00'));
    a.saveSteps(GROUP_START, 3_000);
    expect(a.applyRound(1, GROUP_START)).toBe(true);
    expect(lib.getData()).toMatchObject({ startDate: GROUP_START, round: 1, fitness: {}, activities: [], days: { [GROUP_START]: { steps: 3_000 } } });
    expect(Object.keys(lib.getData().days)).toEqual([GROUP_START]);
    // Gränsen är midnatt.
    const tested = (time: string) => {
      join();
      vi.setSystemTime(new Date(time));
      a.saveFitness(1, values);
      vi.setSystemTime(new Date('2027-01-04T08:00:00'));
      a.applyRound(1, GROUP_START);
      return !!lib.getData().fitness[1];
    };
    expect([tested('2027-01-03T23:59:59'), tested('2027-01-04T00:00:01')]).toEqual([false, true]);
    // En egen startdag framåt i tiden blir gruppens. En provomgång som pågår får vara kvar till dess.
    const own = (startDate: string) => {
      join();
      a.setStartDate(startDate);
      expect(a.continueSeason(todayKey())).toBe(false);
      return lib.getData().startDate;
    };
    expect(['2027-01-03', '2027-01-06', '2027-02-08', '2027-01-02', '2026-12-28'].map(own)).toEqual([GROUP_START, GROUP_START, GROUP_START, '2027-01-02', '2026-12-28']);
    // Väljer den ansvarige en annan dag gäller den, även när den förvalda dagen passerar.
    join();
    expect(a.applyRound(1, '2027-01-11')).toBe(true);
    for (const time of ['2027-01-02T16:00:00', '2027-01-05T08:00:00']) {
      vi.setSystemTime(new Date(time));
      a.continueSeason(todayKey());
      expect(lib.getData()).toMatchObject({ startDate: '2027-01-11', round: 1 });
    }
    vi.setSystemTime(new Date('2027-01-02T15:00:00'));
    // Den som inte har provat märker inget. Den som har en annan startdag får gruppens.
    join();
    expect(a.applyRound(1, GROUP_START)).toBe(false);
    join();
    a.setStartDate('2027-01-06');
    expect(a.applyRound(1, GROUP_START)).toBe(true);
    expect(lib.getData().startDate).toBe(GROUP_START);
    vi.useRealTimers();
  });
  it('slår ihop två enheter efter nystarten utan att provperioden kommer tillbaka', () => {
    vi.useFakeTimers();
    const a = lib.actions;
    vi.setSystemTime(new Date('2026-12-31T10:00:00'));
    a.clearDevice();
    a.setName('Anna');
    a.markWelcomeSeen();
    a.setStartDate(todayKey());
    a.saveFitness(1, [10, 20, 30, 20, 10, 5]);
    a.saveSteps('2026-12-31', 9_000);
    const trial = parse(serialize(lib.getData()))!;
    // Måndag: den här enheten har loggat steg. Den andra har gjort testet, men databasen har inte hunnit starta om.
    vi.setSystemTime(new Date('2027-01-04T18:00:00'));
    a.continueSeason(todayKey());
    a.saveSteps(GROUP_START, 8_000);
    const other = { ...trial, startDate: GROUP_START, days: {}, fitness: { 1: { values: [15, 25, 35, 25, 15, 8], savedAt: '2027-01-04T06:00:00.000Z' } } };
    a.mergeCloud(trial, other, 5);
    const merged = { startDate: GROUP_START, days: { [GROUP_START]: { steps: 8_000 } }, fitness: { 1: { values: [15, 25, 35, 25, 15, 8] } } };
    expect(lib.getData()).toMatchObject(merged);
    expect(Object.keys(lib.getData().days)).toEqual([GROUP_START]);
    // Den andra enheten har inte öppnats sedan provperioden. Den får inte lägga tillbaka något.
    a.mergeCloud(parse(serialize(lib.getData()))!, trial, 6);
    expect(Object.keys(lib.getData().days)).not.toContain('2026-12-31');
    expect(lib.getData().startDate).toBe(GROUP_START);
    vi.useRealTimers();
  });
  it('döljer den som saknar poäng och inte har öppnat appen på tre dagar, utan att flytta någon annan', () => {
    const person = (id: string, points: number, patch: Partial<Participant> = {}): Participant => ({
      id, name: id, points, passes: 0, streak: 0, streakDate: null, weekSteps: {}, average: 0, averageSteps: 0, since: GROUP_START, medals: 0,
      weeks: points ? { '2027-W01': { points, passes: 1, done: 1 } } : {}, weekExtras: {}, month: { points, passes: 0, steps: 0 }, ...patch,
    });
    const rows = [
      person('etta', 400, { seen: '2027-01-04' }), person('aktiv utan poäng', 0, { seen: '2027-01-07' }), person('i går', 0, { seen: '2027-01-06' }), person('två dagar', 0, { seen: '2027-01-05' }),
      person('tre dagar', 0, { seen: '2027-01-04' }), person('aldrig öppnad efter nystarten', 0, { month: undefined }), person('börjar senare', 0, { seen: '2027-01-04', since: '2027-01-11' }),
      person('äldre version', 0, { since: '' }), person('trea', 100, { seen: '2027-01-04' }),
    ];
    const hidden = (today: string, metric: 'Poäng' | 'Pass' | 'Steg' = 'Poäng') => rank(rows, metric, '2027-W01').filter((item) => isIdle(item, today)).map((item) => item.row.id).sort();
    expect(hidden('2027-01-06')).toEqual([]);
    expect(hidden('2027-01-07')).toEqual(['aldrig öppnad efter nystarten', 'tre dagar']);
    expect(hidden('2027-01-08')).toEqual(['aldrig öppnad efter nystarten', 'tre dagar', 'två dagar']);
    for (const metric of ['Pass', 'Steg'] as const) expect(hidden('2027-01-07', metric)).toEqual(hidden('2027-01-07'));
    // Placeringarna är desamma med och utan de dolda.
    const places = (list: Participant[]) => rank(list, 'Poäng', '2027-W01').filter((item) => item.value > 0).map((item) => [item.row.id, item.place]);
    expect(places(rows.filter((row) => !hidden('2027-01-08').includes(row.id)))).toEqual(places(rows));
    // Raden säger när appen senast öppnades. Det är det enda nya som skickas.
    expect(sync.buildRow(data(), 'x', '2027-01-09').seen).toBe('2027-01-09');
  });
  it('håller lösenordet kvar i telefonen', () => {
    const a = lib.actions;
    a.clearDevice();
    a.setName('Anna');
    a.setAccount({ user: 'anna', code: 'X'.repeat(20), rev: 1, savedAt: '', password: 'hemligt-123', salt: 'ab' });
    a.markWelcomeSeen();
    a.markSaved(2);
    expect(lib.getData().account).toMatchObject({ user: 'Anna', rev: 2, password: 'hemligt-123', salt: 'ab' });
    // Varken kontots kopia, filen eller raden i topplistan får innehålla det.
    expect(serialize(lib.getData())).not.toContain('hemligt-123');
    expect(JSON.stringify(sync.buildRow(lib.getData(), 'x'))).not.toContain('hemligt-123');
    a.mergeCloud(null, parse(serialize(lib.getData()))!, 3);
    a.startOver(todayKey());
    expect(lib.getData().account).toMatchObject({ rev: 3, password: 'hemligt-123' });
    a.rememberPassword({});
    expect(localStorage.getItem('form30:v1')).not.toContain('hemligt-123');
    a.rememberPassword({ password: 'nytt-hemligt', salt: 'cd' });
    a.clearDevice();
    expect(localStorage.getItem('form30:v1')).not.toContain('nytt-hemligt');
    a.rememberPassword({ password: 'utan-konto', salt: 'ef' });
    expect(lib.getData().account).toBeNull();
  });
  it('låter en person börja om utan att andras omgång ändras', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-01-20T10:00:00'));
    const a = lib.actions;
    a.clearDevice();
    a.applyRound(2, todayKey());
    a.setName('Anna');
    a.markWelcomeSeen();
    a.setBodyFacts({ height: 170, age: 40, goalWeight: null });
    a.completePass(todayKey(), 'vuxen');
    a.markCheersSeen(['berit:2027-01-02']);
    const old = lib.getData();
    a.startOver(addDays(todayKey(), 1));
    const fresh = lib.getData();
    // Hejaropen ligger kvar i databasen i två veckor. De som redan har visats ska inte dyka upp igen.
    expect(fresh.seenCheers).toEqual(['berit:2027-01-02']);
    expect(fresh).toMatchObject({ name: 'Anna', height: 170, days: {}, round: 2, restart: 1, startDate: addDays(todayKey(), 1), seenWelcome: true, deviceId: old.deviceId });
    // Den gemensamma starten körs inte en gång till, och gamla pass från en annan telefon kommer inte tillbaka.
    a.applyRound(2, todayKey());
    a.mergeCloud(parse(serialize(old)), parse(serialize({ ...old, name: 'Annan' }))!, 5);
    expect(lib.getData()).toMatchObject({ days: {}, restart: 1, startDate: addDays(todayKey(), 1) });
    a.restore(parse(serialize(old))!, null);
    a.mergeCloud(parse(serialize(old)), parse(serialize(fresh))!, 6);
    expect(lib.getData()).toMatchObject({ days: {}, restart: 1 });
    vi.useRealTimers();
  });
  it('rangordnar lika poäng efter steg och räknar de senaste 30 dagarna', () => {
    const pass = { pass: { kind: 'pass' as const, mode: 'vuxen' as const, at: '' } };
    const person = (name: string, n: number, walked: number) =>
      sync.buildRow(data({ name, days: Object.fromEntries(Array.from({ length: n }, (_, i) => [addDays(start, i + 1), { ...pass, steps: walked }])) }), name, addDays(start, 5));
    const rows = [person('Anna', 3, 4100), person('Bo', 3, 4900), person('Cia', 4, 0), person('Dan', 3, 4900)];
    const order = (metric: 'Poäng' | 'Pass' | 'Steg', week: string | null) => rank(rows, metric, week).map((r) => `${r.place} ${r.row.name}`);
    expect(order('Poäng', '2027-W01')).toEqual(['1 Cia', '2 Bo', '2 Dan', '4 Anna']);
    expect(order('Pass', null)).toEqual(['1 Cia', '2 Bo', '2 Dan', '4 Anna']);
    expect(order('Steg', null)[0]).toBe('1 Bo');
    // Dag 40: bara de 30 senaste dagarna räknas. En rad från en äldre version faller tillbaka på hela omgången.
    const long = data({ season: 2, startDate: addDays(start, 30), history: [{ season: 1, startDate: start, points: 0, passes: 0 }],
      days: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [addDays(start, i), { ...pass, steps: 10_000 }])) });
    const row = sync.buildRow(long, 'x', addDays(start, 39));
    expect(row.month).toEqual({ points: 4500, passes: 30, steps: 10_000 });
    expect(rank([{ ...row, month: undefined }], 'Pass', null)[0].value).toBe(row.passes);
    expect(JSON.stringify({ since: row.since, steps: row.averageSteps, medals: row.medals, weeks: row.weeks, month: row.month }).length).toBeLessThan(400);
  });
});

describe('pågående pass när telefonen stänger appen', () => {
  it('finns kvar en stund, längre om det var pausat', async () => {
    store.clear();
    const drafts = await import('../src/utils/drafts');
    const phases = buildPhases(getWorkout('vuxen', 2));
    const at = 1_800_000_000_000;
    const clockAt = vi.spyOn(Date, 'now');
    const later = (minutes: number) => clockAt.mockReturnValue(at + minutes * 60_000);
    later(0);
    const running = timer.startTimer(phases, at);
    drafts.saveRunning({ session: { id: 7 }, warmup: false, timer: running });
    later(9);
    const kept = drafts.readRunning<{ id: number }>()!;
    expect(kept.session.id).toBe(7);
    // Klockan har gått vidare hela tiden: nio minuter in i passet, med tio sekunders förberedelse.
    const now = timer.tick(phases, kept.timer, Date.now());
    const done = phases.slice(0, now.index).reduce((sum, p) => sum + p.seconds, 0) + phases[now.index].seconds - now.remaining / 1000;
    expect(done).toBe(9 * 60);
    later(11);
    expect(drafts.readRunning()).toBeNull();
    later(0);
    drafts.saveRunning({ session: { id: 7 }, warmup: false, timer: timer.pause(running, at + 4_000) });
    later(45);
    expect(timer.tick(phases, drafts.readRunning()!.timer, Date.now()).remaining).toBe(6_000);
    later(61);
    expect(drafts.readRunning()).toBeNull();
    later(1);
    drafts.clearDrafts();
    expect(drafts.readRunning()).toBeNull();
    clockAt.mockRestore();
  });
});

describe('två fönster på samma telefon', () => {
  const today = todayKey();
  const open = async () => {
    vi.resetModules();
    return import('../src/state/store');
  };
  it('låter aldrig ett gammalt fönster skriva över det som sparats i det andra', async () => {
    store.clear();
    const [app, tab] = [await open(), await open()];
    app.actions.setName('Anna');
    app.actions.setAccount({ user: 'anna', code: 'X'.repeat(20), rev: 1, savedAt: '' });
    app.actions.saveSteps(today, 8000);
    let told = 0;
    tab.subscribe(() => { told++; });
    tab.actions.markWelcomeSeen();
    expect(tab.getData()).toMatchObject({ name: 'Anna', seenWelcome: true, account: { user: 'Anna' }, days: { [today]: { steps: 8000 } } });
    app.actions.completePass(today, 'vuxen');
    tab.actions.markMedals(['a']);
    app.actions.removeOption('finns inte');
    expect(app.getData()).toMatchObject({ seenWelcome: true, seenMedals: ['a'], days: { [today]: { steps: 8000, pass: { kind: 'pass' } } } });
    expect(told).toBe(2);
    app.actions.clearDevice();
    tab.actions.setVoice(true);
    expect(tab.getData()).toMatchObject({ account: null, days: {}, name: '' });
  });
  it('fortsätter i minnet när lagringen är full', async () => {
    store.clear();
    const app = await open();
    app.actions.setName('Anna');
    const real = localStorage.setItem;
    localStorage.setItem = () => { throw new Error('fullt'); };
    app.actions.saveSteps(today, 5000);
    app.actions.setVoice(false);
    localStorage.setItem = real;
    expect(app.getData()).toMatchObject({ name: 'Anna', voice: false, days: { [today]: { steps: 5000 } } });
    app.actions.setBeeps(false);
    expect((await open()).getData()).toMatchObject({ voice: false, beeps: false, days: { [today]: { steps: 5000 } } });
  });
});
