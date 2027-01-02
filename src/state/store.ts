import { useSyncExternalStore } from 'react';
import type { Account, AppData, BodyEntry, Mode, PushSettings, SeasonSummary, TestDay, TestRef, Theme } from '../types';
import { addDays, diffDays, todayKey } from '../logic/date';
import { testDate } from '../logic/fitness';
import { beforeGroupStart, GROUP_START, groupSeason, PROGRAM_DAYS } from '../logic/program';
import { asSeason, computeSeason } from '../logic/scoring';
import { computeStats, missedDays } from '../logic/stats';
import { rescued } from '../logic/today';
import { merge } from '../logic/merge';
import { withTypedUser } from '../logic/account';
import { earnedMedals, isPointMedal } from '../data/medals';

export const STORAGE_KEY = 'form30:v1';

function randomId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) =>
    (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16));
}

export function defaultData(identity?: Pick<AppData, 'deviceId' | 'secret'>): AppData {
  return {
    version: 1,
    deviceId: identity?.deviceId ?? randomId(),
    secret: identity?.secret ?? randomId(),
    name: '',
    fullName: '',
    mode: 'vuxen',
    theme: 'ljust',
    voice: true,
    beeps: true,
    warmup: true,
    startDate: GROUP_START,
    season: 1,
    joined: '',
    days: {},
    fitness: {},
    passbank: [],
    options: [],
    history: [],
    extras: [],
    activities: [],
    goalWeeks: [],
    stepWins: [],
    seenMedals: [],
    reminderTime: '18:00',
    height: null,
    age: null,
    goalWeight: null,
    body: {},
    sentCheers: {},
    seenCheers: [],
    seenDiplomas: [],
    vibration: true,
    push: { on: false, reminder: true, cheer: true, weekly: true },
    weekReport: true,
    seenWeek: '',
    easier: [],
    round: 0,
    restart: 0,
    seenWelcome: false,
    seenHealth: false,
    seenReminder: false,
    account: null,
  };
}

/** Innehållet i lagringen så som det senast lästes eller skrevs härifrån. */
let stored: string | null = null;

/**
 * Den som installerar får gruppens schema, så att alla har samma pass samma dag. Den som kommer med efter gruppens dag 1
 * får dessutom en egen startdag, se startDay.
 */
const newcomer = (d: AppData, first: string, today: string): AppData => ({ ...d, ...groupSeason(first, today), joined: today > first ? today : '' });

function persist(next: AppData) {
  const text = JSON.stringify(next);
  try {
    localStorage.setItem(STORAGE_KEY, text);
    stored = text;
  } catch {
    /* Privat läge eller fullt lagringsutrymme: appen fungerar vidare i minnet. */
  }
}

/** Fält som saknas eller har fel form får sitt tomma värde, så att en trasig uppgift inte stoppar appen. */
export function read(raw: string): AppData {
  const empty = defaultData();
  const form = (v: unknown) => (Array.isArray(v) ? 'lista' : v === null ? 'inget' : typeof v);
  const found = Object.entries(JSON.parse(raw) as Partial<AppData>).filter(([key, value]) => {
    const own = empty[key as keyof AppData];
    return own === undefined || own === null || form(value) === form(own);
  });
  const next = { ...empty, ...Object.fromEntries(found) } as AppData;
  const whole = <T,>(list: Record<string, T>) => Object.fromEntries(Object.entries(list).filter(([, value]) => value)) as Record<string, T>;
  return withTypedUser({ ...next, days: whole(next.days), body: whole(next.body), startDate: Number.isNaN(diffDays(next.startDate, empty.startDate)) ? empty.startDate : next.startDate });
}

function load(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const found = read(raw);
      stored = raw;
      return found;
    }
  } catch {
    /* Trasig eller spärrad lagring: börja om med tomma data. */
  }
  const fresh = newcomer(defaultData(), GROUP_START, todayKey());
  persist(fresh);
  return fresh;
}

let data = load();
/** Ökar när uppgifter har kommit utifrån, så att formulär visar de nya värdena. */
let restored = 0;
export const restoreCount = () => restored;
const listeners = new Set<() => void>();

export const getData = () => data;

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

const notify = () => listeners.forEach((l) => l());

/**
 * På Android delar appen på startskärmen lagring med webbläsaren den installerades från. Har det andra
 * fönstret sparat sedan sist hämtas det först, så att ett gammalt fönster aldrig skriver över något.
 */
function adopt(): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw || raw === stored) return false;
    data = read(raw);
    stored = raw;
    restored++;
    return true;
  } catch {
    return false;
  }
}
if (typeof window !== 'undefined') {
  const follow = () => { if (adopt()) notify(); };
  window.addEventListener('storage', follow);
  document.addEventListener('visibilitychange', follow);
}

function update(change: (d: AppData) => AppData) {
  const adopted = adopt();
  const next = change(data);
  if (next !== data) {
    data = next;
    persist(data);
  } else if (!adopted) return;
  notify();
}

export const useAppData = () => useSyncExternalStore(subscribe, getData);

const patchDay = (d: AppData, date: string, patch: AppData['days'][string]): AppData =>
  ({ ...d, days: { ...d.days, [date]: { ...d.days[date], ...patch } } });

/** En avslutad säsong med poäng och pass räknade på nytt ur det som är loggat. */
const settled = (d: AppData, h: SeasonSummary): SeasonSummary => {
  const { points, passes } = computeSeason(asSeason(d, h), addDays(h.startDate, PROGRAM_DAYS));
  return { ...h, points, passes };
};

/** Fylls steg i eller tas ett pass igen efter säsongsbytet räknas den avslutade säsongens poäng om. */
const recount = (d: AppData, date: string): AppData => (date >= d.startDate ? d : {
  ...d, history: d.history.map((h) => (date < h.startDate || date >= addDays(h.startDate, PROGRAM_DAYS) ? h : settled(d, h))),
});

/** Uppgifterna med passet genomfört. Används också för att visa vad det ger innan det sparas. */
export const withPass = (d: AppData, date: string, mode: Mode, late = 0): AppData => recount(patchDay(d, date, {
  sick: false, pass: { kind: 'pass', mode, at: new Date().toISOString(), ...(late > 0 && { late }) },
}), date);

/** Så lång blir streaken om det äldsta missade passet tas igen. 0 när det inte räcker för att rädda den. */
export function rescue(d: AppData, today: string): { date: string; streak: number } | null {
  const [missed] = missedDays(d, today);
  if (!missed || missed.test) return null;
  const streak = rescued(d, withPass(d, missed.date, d.mode, diffDays(missed.date, today)), today);
  return streak ? { date: missed.date, streak } : null;
}

/** Nya, ändrade eller raderade steg. En stegutmärkelse eller poängmedalj som byggde på fel siffra firas när den verkligen är uppnådd. */
function withSteps(d: AppData, date: string, steps: number | undefined): AppData {
  const next = recount(patchDay(d, date, { steps }), date);
  const earned = earnedMedals(computeStats(next, todayKey()));
  return { ...next, seenMedals: next.seenMedals.filter((id) => !(id.startsWith('steg') || isPointMedal(id)) || earned.includes(id)) };
}

/** Provperioden är slut när gruppens dag 1 är här. Har den ansvarige redan startat om alla är det databasens datum som gäller. */
const trialOver = (d: AppData, today: string) => d.round === 0 && today >= GROUP_START && d.startDate < GROUP_START;

/** Alla börjar på gruppens dag 1. Det som är gjort på prov nollställs då, i telefonen, så att det fungerar utan nät. */
function together(d: AppData, today: string): AppData {
  if (trialOver(d, today)) return { ...emptied(d), startDate: GROUP_START, season: 1 };
  // Ingen annan startdag framåt i tiden så länge gruppen inte har börjat.
  return d.round === 0 && today < GROUP_START && d.startDate > today && d.startDate !== GROUP_START ? { ...d, startDate: GROUP_START } : d;
}

/** När 30 dagar har passerat fortsätter nästa säsong av sig själv med samma upplägg. Dagar, steg och poäng ligger kvar. */
function continued(d: AppData, today: string): AppData {
  let next = together(d, today);
  while (diffDays(next.startDate, today) >= PROGRAM_DAYS) {
    const { season, startDate, fitness } = next;
    const moved = { ...next, season: season + 1, startDate: addDays(startDate, PROGRAM_DAYS), fitness: {} };
    // Den som inte har börjat än har ingen säsong att summera, och kommer med i nästa i stället.
    next = logged(next) === 0 ? { ...moved, joined: next.joined && moved.startDate } : { ...moved, history: [...next.history, settled(next, { season, startDate, points: 0, passes: 0, fitness })] };
  }
  return next;
}

/** Högst 29 dagar bakåt, så att omgången fortfarande pågår, och aldrig före gruppens dag 1 när den har varit. */
export const earliestStart = () => {
  const oldest = addDays(todayKey(), 1 - PROGRAM_DAYS);
  return todayKey() >= GROUP_START && oldest < GROUP_START ? GROUP_START : oldest;
};

/** Gruppens allra första dag, räknat från den pågående säsongen. */
const firstDay = (d: AppData) => addDays(d.startDate, -PROGRAM_DAYS * (d.season - 1));

/**
 * Nollställd med en ny dag 1. Har personen redan samma dag 1 ligger det som är loggat från och med den dagen kvar, till
 * exempel om telefonen var utan nät när nystarten skedde. Det som är gjort före dag 1 räknas aldrig.
 */
function restarted(d: AppData, startDate: string): AppData {
  const fresh = { ...emptied(d), startDate, season: 1 };
  if (firstDay(d) !== startDate) return fresh;
  // Redan i en senare säsong räknat från samma dag 1.
  if (d.season > 1) return d;
  const inTime = (time: string) => todayKey(new Date(time)) >= startDate;
  const recent = <T extends { date: string }>(list: T[]) => list.filter((item) => item.date >= startDate);
  const dated = <T,>(log: Record<string, T>, keep: (value: T) => boolean = () => true) =>
    Object.fromEntries(Object.entries(log).filter(([date, value]) => date >= startDate && keep(value)));
  return {
    ...fresh, joined: d.joined, activities: recent(d.activities), extras: recent(d.extras), body: dated(d.body),
    days: dated(d.days, ({ pass }) => !pass || inTime(pass.at)),
    fitness: Object.fromEntries(Object.entries(d.fitness).filter(([, test]) => inTime(test.savedAt))),
  };
}

/** Samma objekt om startdagen redan stämmer, så att inget sparas i onödan. */
const settle = (d: AppData, next: AppData): AppData =>
  (d.startDate === next.startDate && d.season === next.season && d.joined === next.joined && d.round === next.round ? d : next);

/** Så mycket är loggat. */
const logged = (d: AppData) => [d.days, d.fitness, d.body, d.activities, d.extras].reduce((sum, log) => sum + Object.keys(log).length, 0);
/** Håller på att installera. Den som får kontot raderat men har något loggat behåller sitt. */
const isInstalling = (d: AppData) => !d.seenWelcome && d.history.length === 0 && logged(d) === 0;

/** Tömmer allt som är loggat. Kontot, namnet och inställningarna ligger kvar. */
function emptied(d: AppData): AppData {
  const { account, name, fullName, mode, theme, voice, beeps, warmup, vibration, push, weekReport, reminderTime, height, age, goalWeight, options, easier, sentCheers, seenCheers, seenWelcome, seenHealth, seenReminder, round, restart } = d;
  return {
    ...defaultData(d), account, name, fullName, mode, theme, voice, beeps, warmup, vibration, push, weekReport, reminderTime,
    height, age, goalWeight, options, easier, sentCheers, seenCheers, seenWelcome, seenHealth, seenReminder, round, restart,
  };
}

export const actions = {
  setName: (name: string) => update((d) => ({ ...d, name: name.trim().slice(0, 40) })),
  setFullName: (fullName: string) => update((d) => ({ ...d, fullName })),
  setMode: (mode: Mode) => update((d) => ({ ...d, mode })),
  setTheme: (theme: Theme) => update((d) => ({ ...d, theme })),
  setVoice: (voice: boolean) => update((d) => ({ ...d, voice })),
  setWarmup: (warmup: boolean) => update((d) => ({ ...d, warmup })),
  setVibration: (vibration: boolean) => update((d) => ({ ...d, vibration })),
  setPush: (push: Partial<PushSettings>) => update((d) => ({ ...d, push: { ...d.push, ...push } })),
  setWeekReport: (weekReport: boolean) => update((d) => ({ ...d, weekReport })),
  markWeekSeen: (seenWeek: string) => update((d) => ({ ...d, seenWeek })),
  markHealthSeen: () => update((d) => ({ ...d, seenHealth: true })),
  markReminderSeen: () => update((d) => ({ ...d, seenReminder: true })),
  markWelcomeSeen: () => update((d) => ({ ...d, seenWelcome: true })),
  /** Utan konto visas välkomstguiden igen. */
  setAccount: (account: Account | null) => update((d) => withTypedUser({ ...d, account, seenWelcome: !!account && d.seenWelcome })),
  /** Lösenordet stannar i telefonen. Utan värden går det inte att visa. */
  rememberPassword: ({ password, salt }: Pick<Account, 'password' | 'salt'>) =>
    update((d) => (d.account ? { ...d, account: { ...d.account, password, salt } } : d)),
  markSaved: (rev: number) => update((d) => (d.account ? { ...d, account: { ...d.account, rev, savedAt: new Date().toISOString() } } : d)),
  /** Byter ut allt mot en kopia. Notiser måste slås på igen på en ny telefon. */
  restore: (copy: Partial<AppData>, account: Account | null) => {
    restored++;
    update(() => {
      const next = { ...defaultData(), ...copy, account };
      return withTypedUser({ ...next, push: { ...defaultData().push, ...copy.push, on: false } });
    });
    actions.continueSeason(todayKey());
  },
  setEasier: (ids: string[], on: boolean) =>
    update((d) => ({ ...d, easier: on ? [...new Set([...d.easier, ...ids])] : d.easier.filter((id) => !ids.includes(id)) })),
  /** Gemensam omstart: alla får samma startdag. Ger false om inget ändrades för den här personen. */
  applyRound: (round: number, startDate: string): boolean => {
    const d = getData();
    if (isInstalling(d)) {
      update((now) => settle(now, { ...newcomer(now, startDate, todayKey()), round }));
      return false;
    }
    if (d.round >= round) return false;
    const next = restarted(d, startDate);
    restored++;
    update((now) => ({ ...restarted(now, startDate), round }));
    actions.continueSeason(todayKey());
    return next.startDate !== d.startDate || logged(next) < logged(d);
  },
  /** Egen omstart. Gäller bara den här personen, på alla dennes enheter. Schemat är fortfarande gruppens. */
  startOver: () => {
    restored++;
    update((d) => ({ ...newcomer(emptied(d), beforeGroupStart() ? GROUP_START : firstDay(d), todayKey()), restart: d.restart + 1 }));
  },
  /** Lägger in det som har ändrats på en annan enhet, utan att röra det som bara gäller här. */
  mergeCloud: (base: Partial<AppData> | null, theirs: Partial<AppData>, rev: number) => {
    restored++;
    update((d) => {
      const { account, push, ...mine } = d;
      // Efter en omstart gäller den sida som har nollställts, utan sammanslagning.
      const newer = (theirs.round ?? 0) - d.round || (theirs.restart ?? 0) - d.restart;
      if (newer < 0) return { ...d, account: account && { ...account, rev } };
      // Alla går till samma säsong först. Annars hamnar fystest från en enhet som inte har bytt än i fel säsong.
      const level = (copy: Partial<AppData>) => continued({ ...defaultData(), ...copy }, todayKey());
      const next = newer > 0 ? { ...defaultData(), ...theirs }
        : merge(base && level(base), level({ ...mine, push: { ...push, on: false } }), level(theirs)) as AppData;
      next.history = next.history.filter((h) => h.season < next.season).sort((a, b) => a.season - b.season).map((h) => settled(next, h));
      return {
        ...d, ...next, push: { ...push, ...next.push, on: push.on },
        account: account && { ...account, rev },
      };
    });
    actions.continueSeason(todayKey());
  },
  /** Utloggning: tömmer enheten. Nästa person får en egen rad i topplistan. */
  clearDevice: () => { restored++; update((d) => ({ ...newcomer(defaultData(), GROUP_START, todayKey()), theme: d.theme })); },
  setBeeps: (beeps: boolean) => update((d) => ({ ...d, beeps })),
  /** Provomgången före gruppens dag 1. Därefter har alla samma schema. */
  setStartDate: (startDate: string) => update((d) => (startDate >= earliestStart() ? { ...d, startDate } : d)),
  /** Den som installerar kommer med i dag, även om länken öppnades första gången för flera dagar sedan. */
  suggestStart: () => update((d) => (isInstalling(d) ? settle(d, newcomer(d, d.round === 0 ? GROUP_START : firstDay(d), todayKey())) : d)),
  setReminderTime: (reminderTime: string) => update((d) => ({ ...d, reminderTime })),

  saveSteps: (date: string, steps: number) => update((d) => withSteps(d, date, steps)),
  removeSteps: (date: string) => update((d) => (d.days[date]?.steps === undefined ? d : withSteps(d, date, undefined))),

  /** late: antal dagar för sent när passet startades. */
  completePass: (date: string, mode: Mode, late = 0) => update((d) => withPass(d, date, mode, late)),

  removePass: (date: string) =>
    update((d) => (d.days[date]?.pass ? recount(patchDay(d, date, { pass: undefined }), date) : d)),

  removeFitness: ({ season, day }: TestRef) =>
    update((d) => {
      const without = (all: AppData['fitness'] = {}) => Object.fromEntries(Object.entries(all).filter(([key]) => Number(key) !== day));
      if (season === d.season) return { ...d, fitness: without(d.fitness) };
      const history = d.history.map((h) => (h.season === season ? { ...h, fitness: without(h.fitness) } : h));
      return recount({ ...d, history }, testDate(d, { season, day }));
    }),

  addExtra: (kind: string, amount: number) =>
    update((d) => ({ ...d, extras: [...d.extras, { id: randomId(), date: todayKey(), kind, amount }] })),

  removeExtra: (id: string) => update((d) => ({ ...d, extras: d.extras.filter((e) => e.id !== id) })),

  addActivity: ({ name, minutes }: { name: string; minutes: number }) =>
    update((d) => ({ ...d, activities: [...d.activities, { id: randomId(), date: todayKey(), name, minutes }] })),

  setBodyFacts: (facts: Pick<AppData, 'height' | 'age' | 'goalWeight'>) => update((d) => ({ ...d, ...facts })),
  /** Fyller på dagens post, så att vikt och midja kan sparas var för sig. */
  saveBody: (date: string, entry: BodyEntry) => update((d) => ({ ...d, body: { ...d.body, [date]: { ...d.body[date], ...entry } } })),
  removeBody: (date: string) =>
    update((d) => ({ ...d, body: Object.fromEntries(Object.entries(d.body).filter(([key]) => key !== date)) })),

  markCheerSent: (id: string) => update((d) => ({ ...d, sentCheers: { ...d.sentCheers, [id]: todayKey() } })),
  markCheersSeen: (ids: string[]) => update((d) => ({ ...d, seenCheers: [...new Set([...d.seenCheers, ...ids])].slice(-100) })),
  markDiplomaSeen: (season: number) => update((d) => (d.seenDiplomas.includes(season) ? d : { ...d, seenDiplomas: [...d.seenDiplomas, season] })),

  addOption: (name: string, minutes: number) =>
    update((d) => ({ ...d, options: [...d.options, { id: randomId(), name: name.trim().slice(0, 30), minutes }] })),

  removeOption: (id: string) => update((d) => ({ ...d, options: d.options.filter((o) => o.id !== id) })),

  removeActivity: (id: string) =>
    update((d) => ({ ...d, passbank: d.passbank.filter((p) => p.id !== id), activities: d.activities.filter((a) => a.id !== id) })),

  addGoalWeek: (week: string) => update((d) => (d.goalWeeks.includes(week) ? d : { ...d, goalWeeks: [...d.goalWeeks, week] })),

  /** Veckor då man hade flest steg i gruppen. Varje vecka räknas en gång. */
  addStepWins: (weeks: string[]) => update((d) => {
    const added = weeks.filter((id) => !d.stepWins.some((w) => w.id === id));
    return added.length ? { ...d, stepWins: [...d.stepWins, ...added.map((id) => ({ id }))] } : d;
  }),

  markMedals: (ids: string[]) => update((d) => ({ ...d, seenMedals: [...new Set([...d.seenMedals, ...ids])] })),

  toggleSick: (date: string) => update((d) => patchDay(d, date, { sick: !d.days[date]?.sick })),

  /**
   * Sparas ett test igen gäller det första tillfället. season behövs när dag 30 görs efter säsongsbytet.
   * date är dagen vars pass testet ersatte.
   */
  saveFitness: (day: TestDay, values: number[], late = 0, season = getData().season, date?: string) =>
    update((d) => {
      const save = (all: AppData['fitness'] = {}): AppData['fitness'] => {
        const first = all[day] ?? { late, date };
        return { ...all, [day]: { values, savedAt: new Date().toISOString(), ...(first.late && { late: first.late }), ...(first.date && { date: first.date }) } };
      };
      if (season === d.season) return { ...d, fitness: save(d.fitness) };
      const history = d.history.map((h) => (h.season === season ? { ...h, fitness: save(h.fitness) } : h));
      return recount({ ...d, history }, testDate(d, { season, day }));
    }),

  /** Ger true när provperioden just tog slut och det som gjordes då nollställdes. */
  continueSeason: (today: string): boolean => {
    const over = trialOver(getData(), today);
    if (over) restored++;
    update((d) => continued(d, today));
    return over;
  },
};
