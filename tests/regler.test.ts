import { beforeAll, describe, expect, it, vi } from 'vitest';
import { EXERCISES, BY_ID, CALM, EASIER, easierId, WARMUP } from '../src/data/exercises';
import { teamTotals, weekExtras } from '../src/logic/team';
import { buildPhases, COOLDOWN, getExtraWorkout, getWorkout, isFitnessDay, structureLabel, testDays, totalSeconds, type Workout } from '../src/logic/program';
import { stepPoints, canRecord, computeSeason, standing } from '../src/logic/scoring';
import { addDays, calendarDates, isoWeek, periodTitle, weekdayIndex, todayKey } from '../src/logic/date';
import { weeklyStepAverages } from '../src/logic/steps';
import { passLabel } from '../src/data/activities';
import { FAQ } from '../src/data/faq';
import { KINDS, MOMENTS, TEST_REST_SECONDS, TEST_WORK_SECONDS } from '../src/data/fitness';
import { MOVES } from '../src/data/moves';
import { describe as describeDevice } from '../src/utils/device';
import { BONES, size, sub, type Limb, type V } from '../src/logic/figure';
import { baseline, improvement, withBaseline } from '../src/logic/fitness';
import { computeStats, weekSummaries } from '../src/logic/stats';
import { earnedMedals } from '../src/data/medals';
import { bmi, bodyLogVisible, bodySeries, parseNumber, scale } from '../src/logic/body';
import { diplomaData, finishedSeasons } from '../src/logic/diploma';
import { decrypt, encrypt, formatCode, newCode, parse, readCode, serialize, storageKey } from '../src/logic/backup';
import { checkSignup, derive, loginName } from '../src/logic/account';
import { merge, same } from '../src/logic/merge';
import * as timer from '../src/logic/timer';
import { rank } from '../src/logic/ranking';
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

const start = '2027-01-04';
const data = (patch: Partial<AppData> = {}): AppData => ({ ...lib.defaultData(), startDate: start, ...patch });
const steps = (list: number[]) => Object.fromEntries(list.map((n, i) => [addDays(start, i), { steps: n }]));

const all: [Mode, number, Workout][] = (['vuxen', 'barn'] as Mode[]).flatMap((mode) => [
  ...Array.from({ length: 30 }, (_, i) => i + 1)
    .filter((day) => !isFitnessDay(mode, day))
    .map((day): [Mode, number, Workout] => [mode, day, getWorkout(mode, day)]),
  [mode, 0, getExtraWorkout(mode)] as [Mode, number, Workout],
]);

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
  it('följer veckornas tider', () => {
    expect(structureLabel(getWorkout('vuxen', 2))).toBe('3 varv × 5 övningar · 40s / 20s · 15:00');
    expect(structureLabel(getWorkout('vuxen', 8))).toBe('2 varv × 7 övningar · 45s / 20s · 15:00');
    expect(structureLabel(getWorkout('vuxen', 16))).toBe('2 varv × 7 övningar · 50s / 15s · 15:00');
    expect(structureLabel(getWorkout('vuxen', 23))).toBe('4 varv × 4 övningar · 45s / 10s · 15:00');
    expect(structureLabel(getWorkout('barn', 15))).toBe('2 varv × 5 övningar · 40s / 20s · 10:00');
    expect(structureLabel(getWorkout('barn', 16))).toBe('2 varv × 6 övningar · 35s / 15s · 10:00');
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
    const hard = ['knabojshopp', 'utfallshopp', 'hela-burpees'];
    const days = Array.from({ length: 13 }, (_, i) => i + 16).filter((day) => !getWorkout('vuxen', day).calm);
    expect(days).toHaveLength(12);
    expect(days.filter((day) => getWorkout('vuxen', day).exercises.some((id) => hard.includes(id)))).toEqual([17, 20, 23, 25, 26, 28]);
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
    expect(getWorkout('barn', 1, 2)).toEqual(getWorkout('barn', 1));
    expect(getWorkout('vuxen', 2, 2)).toEqual(getWorkout('vuxen', 2));
  });
  it('har ingen vila efter sista övningen', () => {
    expect(buildPhases(getWorkout('vuxen', 2)).at(-1)!.kind).toBe('work');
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

describe('poäng och stegbank', () => {
  it('ger 5 p per helt tusental steg, avrundat nedåt, med tak vid 10 000', () => {
    const s = computeSeason(data({ days: steps([5000]) }), start);
    expect(s.days[0].stepPoints).toBe(25);
    expect([0, 999, 1000, 4999, 7900, 9999, 10_000, 30_000].map(stepPoints)).toEqual([0, 0, 5, 20, 35, 45, 50, 50]);
    expect(computeSeason(data({ days: steps([20000]) }), start).days[0].stepPoints).toBe(50);
  });
  it('fyller svagare dagar inom samma vecka men inte nästa', () => {
    const list = [3000, 14000, 0, 0, 0, 0, 12000, 1000];
    const s = computeSeason(data({ days: steps(list) }), addDays(start, 7));
    // Överskott vecka 1: 4 000 + 2 000 = 6 000
    expect(s.days.slice(0, 8).map((d) => d.counted)).toEqual([9000, 10000, 0, 0, 0, 0, 10000, 1000]);
    expect(s.stepBank).toBe(0);
  });
  it('lägger Stegbankens steg där de räcker längst', () => {
    // Överskott 700: 100 till 9 900, 300 till 7 700 och 300 till 6 700. Inget flyttas utan att ge poäng.
    const days = computeSeason(data({ days: steps([10700, 9900, 7700, 6700, 5000]) }), addDays(start, 4));
    expect(days.days.slice(0, 5).map((d) => d.counted)).toEqual([10000, 10000, 8000, 7000, 5000]);
    expect(days.stepBank).toBe(0);
    const left = computeSeason(data({ days: steps([10400, 5500]) }), addDays(start, 1));
    expect(left.days[1]).toMatchObject({ counted: 5500, fromBank: 0 });
    expect(left.stepBank).toBe(400);
  });
  it('fyller aldrig framtida dagar', () => {
    const s = computeSeason(data({ days: steps([20000]) }), start);
    expect(s.days[1].points).toBe(0);
    expect(s.stepBank).toBe(10000);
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
    expect(Object.keys(row).sort()).toEqual(['average', 'averageSteps', 'id', 'medals', 'month', 'name', 'passes', 'points', 'round', 'since', 'streak', 'streakDate', 'weekExtras', 'weekSteps', 'weeks']);
  });
});

describe('streak och passbank', () => {
  it('bryts inte av sjukdag eller av att dagens pass återstår', () => {
    const pass = { pass: { kind: 'pass' as const, mode: 'vuxen' as const, at: '' } };
    const days = { [addDays(start, 0)]: pass, [addDays(start, 1)]: { sick: true }, [addDays(start, 2)]: pass };
    expect(computeSeason(data({ days }), addDays(start, 3)).streak).toBe(2);
    expect(computeSeason(data({ days }), addDays(start, 4)).streak).toBe(0);
  });
  it('rymmer högst 3 reservpass, kan raderas, användas och ångras', () => {
    const a = lib.actions;
    a.clearDevice();
    for (let i = 0; i < 5; i++) a.addReserve('vuxen');
    expect(lib.getData().passbank).toHaveLength(3);
    a.removeReserve(lib.getData().passbank[0].id);
    expect(lib.getData().passbank).toHaveLength(2);
    a.useReserve(lib.getData().startDate);
    expect(lib.getData().passbank).toHaveLength(1);
    expect(computeSeason(lib.getData(), lib.getData().startDate).points).toBe(100);
    a.undoReserve(lib.getData().startDate);
    expect(lib.getData().passbank).toHaveLength(2);
    expect(computeSeason(lib.getData(), lib.getData().startDate).points).toBe(0);
  });
  it('sparar aktiviteter och egna alternativ i Passbanken', () => {
    const a = lib.actions;
    a.clearDevice();
    a.addOption('  Simning  ', 45);
    expect(lib.getData().options).toMatchObject([{ name: 'Simning', minutes: 45 }]);
    a.addReserve('vuxen', lib.getData().options[0]);
    a.addReserve('barn');
    expect(lib.getData().passbank.map(passLabel)).toEqual(['Simning 45 min', 'Extra pass Standard 10 min']);
    a.removeOption(lib.getData().options[0].id);
    expect(lib.getData().options).toEqual([]);
    a.useReserve(lib.getData().startDate);
    expect(lib.getData().days[lib.getData().startDate].pass?.reserve?.name).toBe('Simning');
  });
  it('fortsätter med nästa säsong av sig själv efter dag 30 och behåller allt', () => {
    const a = lib.actions;
    a.clearDevice();
    const first = lib.getData().startDate;
    a.completePass(addDays(first, 1), 'vuxen');
    a.saveFitness(1, [10, 20, 60, 30, 30, 8]);
    a.addReserve('vuxen');
    const before = lib.getData();
    a.continueSeason(addDays(first, 29));
    expect(lib.getData()).toBe(before);
    a.continueSeason(addDays(first, 30));
    const after = lib.getData();
    expect(after).toMatchObject({ season: 2, startDate: addDays(first, 30), days: before.days, passbank: before.passbank, fitness: {} });
    expect(standing(after, computeSeason(after, after.startDate))).toEqual({ points: 200, passes: 2, average: 6.7 });
    expect(computeStats(after, after.startDate)).toMatchObject({ passes: 2, bestPushUps: 10, bestStreak: 2 });
    a.continueSeason(addDays(first, 95));
    expect(lib.getData()).toMatchObject({ season: 4, startDate: addDays(first, 90) });
  });
  it('låter streaken och veckans Stegbank fortsätta när en ny säsong börjar mitt i veckan', () => {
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
    // 2 500 steg från måndagen fyller på onsdagen, och 500 ligger kvar.
    expect([morning.days[0].counted, morning.days[0].fromBank, morning.stepBank]).toEqual([9000, 2000, 500]);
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
    expect(length({ since: row.since, steps: row.averageSteps, medals: row.medals, weeks: row.weeks, month: row.month })).toBeLessThan(800);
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
    const today = lib.getData().startDate;
    a.setStartDate(addDays(today, -30));
    expect(lib.getData().startDate).toBe(today);
    a.setStartDate(addDays(today, -29));
    expect(lib.getData().startDate).toBe(addDays(today, -29));
  });
  it('loggar aktiviteter även när Passbanken är full och räknar dem en gång', () => {
    const a = lib.actions;
    a.clearDevice();
    const today = lib.getData().startDate;
    const run = { name: 'Löpning', minutes: 24 };
    for (let i = 0; i < 4; i++) a.addReserve('vuxen', run);
    a.addReserve('vuxen');
    expect(lib.getData().passbank).toHaveLength(3);
    a.useReserve(today);
    expect(computeStats(lib.getData(), today).activity('Löpning')).toBe(4);
    expect(computeStats(lib.getData(), today).minutes).toBe(96);
    a.removeReserve(lib.getData().activities.at(-1)!.id);
    expect(computeStats(lib.getData(), today).activity('Löpning')).toBe(3);
  });
  it('kan radera ett sparat pass och ett fystest', () => {
    const a = lib.actions;
    a.clearDevice();
    const today = lib.getData().startDate;
    a.completePass(today, 'barn');
    a.removePass(today);
    a.saveFitness(1, [1, 1, 1, 1, 1, 1]);
    a.removeFitness(1);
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

describe('fystest och kalender', () => {
  it('säger när man ska räkna själv och har två minuters frivillig vila', () => {
    expect(MOMENTS.map((m) => `${m.short}: ${KINDS[m.kind].note}`)).toEqual([
      'Armhävningar: Antal', 'Sit-ups: Antal', 'Planka: Tid', 'Knäböj: Antal på 60 s', 'Utfall: Antal på 60 s', 'Halva burpees: Antal på 60 s',
    ]);
    // Bara plankan mäts i sekunder. I de andra räknar man.
    expect(MOMENTS.filter((m) => m.unit === 's').map((m) => m.kind)).toEqual(['tid']);
    expect([TEST_REST_SECONDS, TEST_WORK_SECONDS]).toEqual([120, 60]);
    const text = FAQ.find((item) => item.icon === 'test')!.body.join(' ');
    expect(text).toContain('**2 minuter**');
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
  it('tar snittet av faktiska steg utan tak och utan Stegbank', () => {
    const d = data({ days: steps([14000, 0, 4000, 0, 0, 0, 0, 9000]) });
    expect(weeklyStepAverages(d, addDays(start, 7))).toEqual({ '2027-W01': 2571, '2027-W02': 9000 });
  });
  it('räknar inte dagens steg förrän de är sparade', () => {
    const d = data({ days: steps([6000]) });
    expect(weeklyStepAverages(d, addDays(start, 1))).toEqual({ '2027-W01': 6000 });
    expect(weeklyStepAverages(d, addDays(start, 2))).toEqual({ '2027-W01': 3000 });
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

describe('pass i förväg och Säsong 2', () => {
  const pass = { pass: { kind: 'pass' as const, mode: 'vuxen' as const, at: '' } };
  it('kan göras på dagen och upp till två dagar i förväg', () => {
    expect([4, 5, 6, 7, 8].map((day) => canRecord(day, 5))).toEqual([false, true, true, true, false]);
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
  it('håller Stegbanken inom måndag till söndag även när omgången börjar mitt i veckan', () => {
    const friday = '2027-01-08';
    const days = Object.fromEntries([12000, 0, 6000, 3000].map((n, i) => [addDays(friday, i), { steps: n }]));
    const s = computeSeason(data({ startDate: friday, days }), addDays(friday, 3));
    expect(s.days.slice(0, 4).map((d) => d.counted)).toEqual([10000, 2000, 6000, 3000]);
    expect(s.days.slice(0, 4).map((d) => d.fromBank)).toEqual([0, 2000, 0, 0]);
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
    const stats = computeStats(data({ days }), addDays(start, 8));
    expect(stats).toMatchObject({ bestStreak: 7, perfectWeeks: 1, early: 1, comebacks: 1, completion: 89 });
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
    a.setName('Anna');
    a.markWelcomeSeen();
    a.setVoice(false);
    a.setEasier(['armhavningar'], true);
    a.setAccount({ user: 'anna', code: 'X'.repeat(20), rev: 3, savedAt: '' });
    const old = lib.getData();
    a.completePass(old.startDate, 'vuxen');
    a.saveSteps(old.startDate, 9000);
    a.saveFitness(1, [1, 2, 3, 4, 5, 6]);
    a.addReserve('vuxen');
    const logged = lib.getData();
    const later = addDays(todayKey(), 5);
    a.applyRound(1, later);
    const fresh = lib.getData();
    expect(fresh).toMatchObject({ name: 'Anna', voice: false, easier: ['armhavningar'], startDate: later, round: 1, days: {}, fitness: {}, passbank: [], seenWelcome: true, deviceId: old.deviceId, account: { user: 'anna' } });
    // En annan telefon med gamla uppgifter får inte fylla på dem igen, och den nya vinner åt andra hållet.
    a.mergeCloud(parse(serialize(logged)), parse(serialize(logged))!, 9);
    expect(lib.getData()).toMatchObject({ days: {}, round: 1, account: { rev: 9 } });
    a.restore(parse(serialize(logged))!, logged.account);
    a.mergeCloud(parse(serialize(logged)), parse(serialize(fresh))!, 10);
    expect(lib.getData()).toMatchObject({ days: {}, fitness: {}, round: 1, startDate: later });
  });
  it('låter en person börja om utan att andras omgång ändras', () => {
    const a = lib.actions;
    a.clearDevice();
    a.applyRound(2, todayKey());
    a.setName('Anna');
    a.markWelcomeSeen();
    a.setBodyFacts({ height: 170, age: 40, goalWeight: null });
    a.completePass(todayKey(), 'vuxen');
    const old = lib.getData();
    a.startOver(addDays(todayKey(), 1));
    const fresh = lib.getData();
    expect(fresh).toMatchObject({ name: 'Anna', height: 170, days: {}, round: 2, restart: 1, startDate: addDays(todayKey(), 1), seenWelcome: true, deviceId: old.deviceId });
    // Den gemensamma starten körs inte en gång till, och gamla pass från en annan telefon kommer inte tillbaka.
    a.applyRound(2, todayKey());
    a.mergeCloud(parse(serialize(old)), parse(serialize({ ...old, name: 'Annan' }))!, 5);
    expect(lib.getData()).toMatchObject({ days: {}, restart: 1, startDate: addDays(todayKey(), 1) });
    a.restore(parse(serialize(old))!, null);
    a.mergeCloud(parse(serialize(old)), parse(serialize(fresh))!, 6);
    expect(lib.getData()).toMatchObject({ days: {}, restart: 1 });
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
