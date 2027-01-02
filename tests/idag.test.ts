import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { earnedMedals, levelOf, MEDALS, POINT_MEDAL } from '../src/data/medals';
import { TRAIL, TRAIL_KM } from '../src/data/trail';
import { walk } from '../src/logic/trail';
import { addDays } from '../src/logic/date';
import { computeSeason } from '../src/logic/scoring';
import { computeStats } from '../src/logic/stats';
import { gains, sinceStart, thenNow } from '../src/logic/fitness';
import { doneToday, groupLine, links, nearest, overtaken, passLine, reward, seasonOf } from '../src/logic/today';
import type { Participant } from '../src/sync/types';
import type { AppData, FitnessResult } from '../src/types';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });

let lib: typeof import('../src/state/store');
let sync: typeof import('../src/sync/sync');
beforeAll(async () => {
  lib = await import('../src/state/store');
  sync = await import('../src/sync/sync');
});
// Torsdag i vecka 2, dag 11.
const start = '2027-01-04';
const today = '2027-01-14';
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${today}T18:00:00`));
});
afterEach(() => void vi.useRealTimers());

const test = (values: number[]): FitnessResult => ({ values, savedAt: `${start}T17:00:00.000Z` });
/** Alla dagar före i dag är gjorda utom de som anges. */
const data = (missed: number[] = [], sick: number[] = [], patch: Partial<AppData> = {}): AppData => ({
  ...lib.defaultData(), startDate: start, seenWelcome: true, name: 'Jag', fitness: { 1: test([18, 24, 62, 35, 28, 0, 11]) },
  days: Object.fromEntries(Array.from({ length: 9 }, (_, i) => i + 2).filter((n) => !missed.includes(n)).map((n) => [addDays(start, n - 1),
    sick.includes(n) ? { sick: true } : { pass: { kind: 'pass', mode: 'vuxen', at: `${addDays(start, n - 1)}T17:00:00.000Z` } }])),
  ...patch,
});
const other = (name: string, points: number, done: number, patch: Partial<Participant> = {}): Participant => ({
  id: name, name, points, passes: 8, streak: 3, streakDate: today, weekSteps: {}, weekExtras: {}, round: 0, since: start, seen: today, month: { points, passes: 8, steps: 0 },
  averageSteps: 0, medals: 0, weeks: { '2027-W02': { points, passes: 3, done } }, ...patch,
} as Participant);
const thursday = 0b1000;

describe('de 30 länkarna', () => {
  const at = (d: AppData) => {
    const season = computeSeason(d, today);
    return links(season.days, season.today);
  };
  it('visar gjort, sjukdag, i dag, det som kan tas igen och det som är kvar', () => {
    const list = at(data([4, 10], [5]));
    expect(list).toHaveLength(30);
    expect(list.slice(0, 12)).toEqual(['klar', 'klar', 'klar', 'missad', 'sjuk', 'klar', 'klar', 'klar', 'klar', 'kan', 'idag', 'kvar']);
    expect(at(lib.withPass(data(), today, 'vuxen'))[10]).toBe('klar');
  });
  it('räknar inte dagar före den egna startdagen som missade', () => {
    const late = at(data([2, 3, 4, 5, 6, 7, 8, 9, 10], [], { joined: today, fitness: {} }));
    expect(late.slice(0, 10).every((l) => l === 'kvar')).toBe(true);
  });
  it('hittar säsongen som dagen hör till', () => {
    const d = data([], [], { startDate: addDays(start, 30), season: 2, history: [{ season: 1, startDate: start, points: 0, passes: 0, fitness: {} }] });
    expect(seasonOf(d, addDays(start, 29), addDays(start, 31)).days[0].date).toBe(start);
    expect(seasonOf(d, addDays(start, 30), addDays(start, 31)).days[0].date).toBe(addDays(start, 30));
  });
});

describe('läget i gruppen', () => {
  const line = (others: Participant[], mine = false, started = true) => groupLine(others, mine, started, today)?.text ?? null;
  const [a, b, c] = [other('Susanne', 500, thursday), other('Natha', 400, thursday), other('Erik', 100, 0b11)];
  it('säger vilka som är klara i dag', () => {
    expect(line([c])).toBe('Ingen är klar i dag. Bli först.');
    expect(line([c], true)).toBe('Du är först klar i dag');
    expect(line([a, c])).toBe('Susanne är klar i dag');
    expect(line([a, c], true)).toBe('Du och Susanne är klara i dag');
    expect(line([a, b, c])).toBe('Susanne och Natha är klara i dag');
    expect(line([a, b, c], true)).toBe('Du och 2 till är klara i dag');
    expect(line([a, b], true)).toBe('Alla är klara i dag');
    // Är de andra bara två nämns de vid namn.
    expect(line([a, b])).toBe('Susanne och Natha är klara i dag');
    expect(line([a, b, other('Erik', 7, thursday)])).toBe('Alla andra är klara i dag');
  });
  it('byter till ett antal när namnen är långa, och säger hur många som är med före start', () => {
    expect(line([other('Jacquelinethegreatest', 9, thursday), other('Natha the one', 8, thursday), c])).toBe('2 av 4 är klara i dag');
    expect(line([a, b, c], false, false)).toBe('4 är med i gruppen');
  });
  it('räknar inte den som inte använder appen, och säger inget när man är ensam', () => {
    const gone = other('Borta', 0, 0, { seen: '2027-01-05', month: { points: 0, passes: 0, steps: 0 }, weeks: {} });
    expect(doneToday([a, gone], today)).toEqual({ names: ['Susanne'], total: 1 });
    expect(line([gone])).toBeNull();
    expect(line([])).toBeNull();
  });
});

describe('vad ett pass ger', () => {
  const row = (d: AppData) => sync.buildRow(d, 'jag', today);
  /** Alla valörer är redan visade, så att bara det andra märks. */
  const seenMedals = MEDALS.flatMap((m) => m.levels.map((_, i) => `${m.id}:${i + 1}`));
  const say = (before: AppData, others: Participant[], date = today, late = 0) => {
    const after = lib.withPass(before, date, 'vuxen', late);
    return passLine(before, after, date, today, overtaken(others, row(before), row(after), today), others);
  };
  it('nämner den man går om, och ingen annan', () => {
    const before = data([], [], { seenMedals });
    const mine = row(before).weeks['2027-W02'].points;
    const near = other('Nära', mine + 50, 0b11);
    const far = other('Långt fram', mine + 500, thursday);
    const behind = other('Bakom', mine - 50, thursday);
    expect(overtaken([near, far, behind], row(before), row(lib.withPass(before, today, 'vuxen')), today)).toEqual(['Nära']);
    expect(say(before, [near, far, behind])).toBe('Du går om Nära i veckans topplista.');
  });
  it('säger till om en ny utmärkelse utan att avslöja vilken', () => {
    // Pass nummer 10 ger silver.
    expect(say(data([9], [], { seenMedals: [] }), [])).toBe('Du får en ny utmärkelse när du sparar.');
  });
  it('räddar en streak', () => {
    const before = data([10]);
    expect(computeSeason(before, today).streak).toBe(0);
    expect(lib.rescue(before, today)).toEqual({ date: '2027-01-13', streak: 10 });
    expect(say({ ...before, seenMedals }, [], '2027-01-13', 1)).toBe('Din streak är räddad.');
    // Två missade dagar i rad räddas inte av ett pass.
    expect(lib.rescue(data([9, 10]), today)).toBeNull();
    expect(lib.rescue(data(), today)).toBeNull();
  });
  it('är aldrig tom', () => {
    for (const others of [[], [other('Susanne', 5000, thursday)], [other('Erik', 5000, 0)]]) {
      for (const missed of [[], [3], [3, 6], [2, 3, 4, 5]]) expect(say(data(missed), others).length).toBeGreaterThan(5);
    }
  });
});

describe('vad dagens pass skulle ge', () => {
  const seenMedals = MEDALS.flatMap((m) => m.levels.map((_, i) => `${m.id}:${i + 1}`));
  const say = (before: AppData, others: Participant[], day = today) => {
    const after = lib.withPass(before, day, 'vuxen');
    return reward(before, after, day, others, sync.buildRow(before, 'jag', day), sync.buildRow(after, 'jag', day))?.text ?? null;
  };
  it('säger vem man går om, eller att man tar ledningen', () => {
    const before = data([], [], { seenMedals });
    const mine = sync.buildRow(before, 'jag', today).weeks['2027-W02'].points;
    const near = other('Nära', mine + 50, 0b11);
    const far = other('Långt fram', mine + 500, thursday);
    expect(say(before, [near, far])).toBe('Nu kan du gå om Nära.');
    expect(say(before, [near, other('Snart', mine + 60, 0b11), far])).toBe('Nu kan du gå om Snart och Nära.');
    expect(say(before, [near, other('Snart', mine + 60, 0b11), other('Tre', mine + 70, 0b11), far])).toBe('Nu kan du gå om 3 personer.');
    expect(say(before, [near])).toBe('Nu kan du ta första platsen.');
    // Den som redan leder, eller inte når fram, får ingen rad.
    expect(say(before, [other('Bakom', mine - 50, 0b11)])).toBeNull();
    expect(say(before, [far])).toBeNull();
    expect(say(before, [])).toBeNull();
  });
  it('kortar långa namn', () => {
    const before = data([], [], { seenMedals });
    const mine = sync.buildRow(before, 'jag', today).weeks['2027-W02'].points;
    const far = other('Långt fram', mine + 500, thursday);
    expect(say(before, [other('Jacquelinethegreatest', mine + 50, 0b11), far])).toBe('Nu kan du gå om Jacquelinethegreatest.');
    expect(say(before, [other('Jacquelinethegreatest', mine + 50, 0b11), other('Danne Arborist', mine + 40, 0b11), far])).toBe('Nu kan du gå om 2 personer.');
    expect(say(before, [other('Ett namn med precis fyrtio tecken i sig!', mine + 50, 0b11), far])).toBe('Nu kan du gå om en person.');
  });
  it('lockar med första platsen när veckan är ny och ingen har börjat', () => {
    const monday = '2027-01-11';
    vi.setSystemTime(new Date(`${monday}T07:00:00`));
    const before = { ...data([8, 9, 10], [], { seenMedals }) };
    const zero = (name: string) => other(name, 0, 0, { seen: monday, weeks: {} });
    expect(say(before, [zero('Susanne'), zero('Natha')], monday)).toBe('Nu kan du ta första platsen.');
    expect(say(before, [other('Susanne', 150, 1), zero('Natha')], monday)).toBeNull();
  });
  it('säger till om en ny utmärkelse när ingen passeras', () => {
    expect(say(data([9], [], { seenMedals: [] }), [])).toBe('Nu kan du få en ny utmärkelse.');
  });
});

describe('närmast nästa valör', () => {
  it('sorterar efter hur stor del av vägen som är klar och tar inte med det som inte har börjat', () => {
    const list = nearest(computeStats(data(), today));
    expect(list.every((m, i) => m.share > 0 && m.share < 1 && (i === 0 || list[i - 1].share >= m.share))).toBe(true);
    expect(list.find((m) => m.medal.id === 'armhavningar')).toMatchObject({ level: 1, next: 20, left: 2 });
    expect(list.some((m) => m.medal.id === 'lopning')).toBe(false);
  });
});

describe('förbättring i fystestet', () => {
  it('visar det som har gått framåt, störst förbättring i procent först', () => {
    const fitness = { 1: test([18, 24, 62, 35, 28, 0, 11]), 15: test([22, 24, 80, 30, 33, 0, 14]) };
    expect(gains(fitness, 15).map((g) => [g.moment, g.more])).toEqual([[2, 18], [6, 3], [0, 4], [4, 5]]);
    expect(gains(fitness, 1)).toEqual([]);
    // Jämförs med det senaste testet, även när dag 15 saknas.
    expect(gains({ 1: test([10, 10, 10, 10, 10, 0, 10]), 30: test([12, 10, 10, 10, 10, 0, 10]) }, 30)).toEqual([{ moment: 0, more: 2 }]);
  });
});

describe('utvecklingen över säsongerna', () => {
  const [one, two, three] = [test([18, 24, 62, 35, 28, 0, 11]), test([30, 20, 90, 40, 30, 0, 12]), test([26, 28, 80, 0, 30, 0, 15])];
  const season = (n: number, fitness: AppData['fitness']) => ({ season: n, startDate: addDays(start, 30 * (n - 1)), points: 100, passes: 1, fitness });
  it('visas inte under den första säsongen', () => {
    expect(sinceStart(data())).toEqual([]);
    expect(sinceStart(data([], [], { fitness: { 1: one, 15: two, 30: three } }))).toEqual([]);
    // Ett enda test räcker inte för en jämförelse.
    expect(sinceStart(data([], [], { season: 2, history: [season(1, { 30: one })], fitness: {} }))).toEqual([]);
  });
  it('visar första, bästa och senaste resultatet i testets ordning', () => {
    const rows = sinceStart(data([], [], { season: 3, history: [season(2, { 30: two }), season(1, { 1: one })], fitness: { 15: three } }));
    expect(rows.map((r) => r.moment)).toEqual([0, 1, 3, 2, 4, 6]);
    expect(rows[0]).toEqual({ moment: 0, first: 18, best: 30, last: 26 });
    expect(rows[2]).toEqual({ moment: 3, first: 35, best: 40, last: 0 });
    // En övning som inte fanns i det första testet börjar räknas när den finns.
    expect(sinceStart(data([], [], { season: 2, history: [season(1, { 1: test([18, 24]), 30: two })], fitness: {} })).map((r) => [r.moment, r.first])).toEqual([[0, 18], [1, 24], [3, 40], [2, 90], [4, 30], [6, 12]]);
    // Dagen efter säsong 1, innan något test är gjort i säsong 2.
    expect(sinceStart(data([], [], { season: 2, history: [season(1, { 1: one, 30: three })], fitness: {} }))[0]).toEqual({ moment: 0, first: 18, best: 26, last: 26 });
  });
});

describe('Då och nu under Fystest', () => {
  const test = (...values: number[]) => ({ values, savedAt: '' });
  const one = test(12, 22, 45, 31, 18, 0, 8), two = test(17, 20, 65, 31, 23, 0, 11);
  it('jämför säsongens första test med det senaste', () => {
    expect(thenNow(data([], [], { fitness: {} })).rows).toEqual([]);
    expect(thenNow(data([], [], { fitness: { 1: one } }))).toMatchObject({ from: 'Dag 1', to: undefined });
    const both = thenNow(data([], [], { fitness: { 1: one, 15: two } }));
    expect(both).toMatchObject({ from: 'Dag 1', to: 'dag 15' });
    expect(both.rows.map((r) => [r.moment, r.now - r.then])).toEqual([[0, 5], [1, -2], [3, 0], [2, 20], [4, 5], [6, 3]]);
    expect(thenNow(data([], [], { fitness: { 15: one, 30: two } }))).toMatchObject({ from: 'Dag 15', to: 'dag 30' });
  });
  it('utgår från förra säsongens sista test, och hoppar över övningar som saknas där', () => {
    const now = thenNow(data([], [], { season: 2, history: [{ season: 1, startDate: '2027-01-04', points: 0, passes: 0, fitness: { 30: test(10, 20, 30) } }], fitness: { 15: two } }));
    expect(now).toMatchObject({ from: 'Start', to: 'dag 15' });
    expect(now.rows.map((r) => r.moment)).toEqual([0, 1, 2]);
  });
});

describe('Poängmedaljen', () => {
  const won = (points: number, over = {}) => computeStats(data([], [], { days: {}, history: [{ season: 1, startDate: '2026-11-01', points, passes: 0 }], season: 2, ...over }), '2027-01-04');
  it('ges för den bästa säsongen', () => {
    expect([999, 1000, 2000, 3999, 4000].map((p) => levelOf(POINT_MEDAL, won(p)))).toEqual([0, 1, 2, 3, 4]);
    expect(earnedMedals(won(2100)).filter((id) => id.startsWith('poang'))).toEqual(['poang:1', 'poang:2']);
  });
  it('räknas inte bland de andra utmärkelserna', () => expect(MEDALS).not.toContain(POINT_MEDAL));
});

describe('Slingan på Skåneleden', () => {
  const steps = (km: number) => (km * 1000) / 0.75;
  it('är 221 km och sluten', () => {
    expect(TRAIL_KM).toBe(221);
    expect(TRAIL).toHaveLength(19);
    TRAIL.forEach((stage, i) => {
      const [x, y] = stage.points[stage.points.length - 1];
      const [nx, ny] = TRAIL[(i + 1) % TRAIL.length].points[0];
      expect(Math.hypot(nx - x, ny - y)).toBeLessThan(1.5);
    });
  });
  it('visar nästa stopp och vad som är kvar dit', () => {
    expect(walk(0)).toMatchObject({ km: 0, lap: 1, next: { name: 'Bjeveröd', left: 17 } });
    expect(walk(steps(20)).next).toMatchObject({ name: 'Ekeröd' });
    expect(walk(steps(20)).next.left).toBeCloseTo(9);
    expect(walk(steps(17)).next.name).toBe('Ekeröd');
  });
  it('går runt på 30 dagar med 10 000 steg per dag, och börjar sedan på nästa varv', () => {
    expect(walk(290_000).lap).toBe(1);
    expect(walk(300_000)).toMatchObject({ km: 225, lap: 2, next: { name: 'Bjeveröd' } });
  });
});
