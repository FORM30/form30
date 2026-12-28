import { useSyncExternalStore } from 'react';
import type { Account, AppData, BodyEntry, Mode, PushSettings, TestDay, Theme } from '../types';
import { addDays, diffDays, todayKey } from '../logic/date';
import { PROGRAM_DAYS } from '../logic/program';
import { computeSeason, PASSBANK_MAX } from '../logic/scoring';
import { merge } from '../logic/merge';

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
    mode: 'vuxen',
    theme: 'ljust',
    voice: true,
    beeps: true,
    warmup: true,
    startDate: todayKey(),
    season: 1,
    days: {},
    fitness: {},
    passbank: [],
    options: [],
    history: [],
    extras: [],
    activities: [],
    goalWeeks: [],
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

function persist(data: AppData) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    /* Privat läge eller fullt lagringsutrymme: appen fungerar vidare i minnet. */
  }
}

function load(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...defaultData(), ...(JSON.parse(raw) as Partial<AppData>) };
  } catch {
    /* Trasig eller spärrad lagring: börja om med tomma data. */
  }
  const fresh = defaultData();
  persist(fresh);
  return fresh;
}

let data = load();
const listeners = new Set<() => void>();

export const getData = () => data;

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function update(change: (d: AppData) => AppData) {
  const next = change(data);
  if (next === data) return;
  data = next;
  persist(data);
  listeners.forEach((l) => l());
}

export const useAppData = () => useSyncExternalStore(subscribe, getData);

const patchDay = (d: AppData, date: string, patch: AppData['days'][string]): AppData =>
  ({ ...d, days: { ...d.days, [date]: { ...d.days[date], ...patch } } });

/** Fylls steg i efter säsongsbytet räknas den avslutade säsongens poäng om. */
const recount = (d: AppData, date: string): AppData => (date >= d.startDate ? d : {
  ...d, history: d.history.map((h) => {
    const next = addDays(h.startDate, PROGRAM_DAYS);
    if (date < h.startDate || date >= next) return h;
    const { points, passes } = computeSeason({ ...d, startDate: h.startDate, fitness: h.fitness ?? {} }, next);
    return { ...h, points, passes };
  }),
});

export const earliestStart = () => addDays(todayKey(), 1 - PROGRAM_DAYS);

/** Tömmer allt som är loggat. Kontot, namnet och inställningarna ligger kvar. */
function emptied(d: AppData): AppData {
  const { account, name, mode, theme, voice, beeps, warmup, vibration, push, weekReport, reminderTime, height, age, goalWeight, options, easier, seenWelcome, seenHealth, seenReminder, round, restart } = d;
  return {
    ...defaultData(d), account, name, mode, theme, voice, beeps, warmup, vibration, push, weekReport, reminderTime,
    height, age, goalWeight, options, easier, seenWelcome, seenHealth, seenReminder, round, restart,
  };
}

/** Ökar när uppgifter har kommit utifrån, så att formulär visar de nya värdena. */
let restored = 0;
export const restoreCount = () => restored;

export const actions = {
  setName: (name: string) => update((d) => ({ ...d, name: name.trim().slice(0, 40) })),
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
  setAccount: (account: Account | null) => update((d) => ({ ...d, account, seenWelcome: !!account && d.seenWelcome })),
  markSaved: (rev: number) => update((d) => (d.account ? { ...d, account: { ...d.account, rev, savedAt: new Date().toISOString() } } : d)),
  /** Byter ut allt mot en kopia. Notiser måste slås på igen på en ny telefon. */
  restore: (copy: Partial<AppData>, account: Account | null) => {
    restored++;
    update(() => {
      const next = { ...defaultData(), ...copy, account };
      return { ...next, push: { ...defaultData().push, ...copy.push, on: false } };
    });
    actions.continueSeason(todayKey());
  },
  setEasier: (ids: string[], on: boolean) =>
    update((d) => ({ ...d, easier: on ? [...new Set([...d.easier, ...ids])] : d.easier.filter((id) => !ids.includes(id)) })),
  /** Gemensam omstart: alla får samma startdag. */
  applyRound: (round: number, startDate: string) => {
    if (getData().round >= round) return;
    restored++;
    // Den som inte har börjat än får dagens datum om den gemensamma starten redan har varit.
    update((d) => ({ ...emptied(d), round, startDate: !d.seenWelcome && startDate < todayKey() ? todayKey() : startDate }));
    actions.continueSeason(todayKey());
  },
  /** Egen omstart. Gäller bara den här personen, på alla dennes enheter. */
  startOver: (startDate: string) => {
    restored++;
    update((d) => ({ ...emptied(d), restart: d.restart + 1, startDate }));
  },
  /** Lägger in det som har ändrats på en annan enhet, utan att röra det som bara gäller här. */
  mergeCloud: (base: Partial<AppData> | null, theirs: Partial<AppData>, rev: number) => {
    restored++;
    update((d) => {
      const { account, push, ...mine } = d;
      // Efter en omstart gäller den sida som har nollställts, utan sammanslagning.
      const newer = (theirs.round ?? 0) - d.round || (theirs.restart ?? 0) - d.restart;
      if (newer < 0) return { ...d, account: account && { ...account, rev } };
      const next = newer > 0 ? { ...defaultData(), ...theirs } : merge(base, { ...mine, push: { ...push, on: false } }, theirs) as AppData;
      return {
        ...d, ...next, push: { ...push, ...next.push, on: push.on }, passbank: next.passbank.slice(0, PASSBANK_MAX),
        account: account && { ...account, rev },
      };
    });
    actions.continueSeason(todayKey());
  },
  /** Utloggning: tömmer enheten. Nästa person får en egen rad i topplistan. */
  clearDevice: () => { restored++; update((d) => ({ ...defaultData(), theme: d.theme })); },
  setBeeps: (beeps: boolean) => update((d) => ({ ...d, beeps })),
  /** Högst 29 dagar bakåt, så att omgången fortfarande pågår. */
  setStartDate: (startDate: string) => update((d) => (startDate >= earliestStart() ? { ...d, startDate } : d)),
  setReminderTime: (reminderTime: string) => update((d) => ({ ...d, reminderTime })),

  saveSteps: (date: string, steps: number) => update((d) => recount(patchDay(d, date, { steps }), date)),

  completePass: (date: string, mode: Mode) =>
    update((d) => patchDay(d, date, { sick: false, pass: { kind: 'pass', mode, at: new Date().toISOString() } })),

  removePass: (date: string) =>
    update((d) => (d.days[date]?.pass?.kind === 'pass' ? patchDay(d, date, { pass: undefined }) : d)),

  removeFitness: (day: TestDay) =>
    update((d) => ({ ...d, fitness: Object.fromEntries(Object.entries(d.fitness).filter(([key]) => Number(key) !== day)) })),

  addExtra: (kind: string, amount: number) =>
    update((d) => ({ ...d, extras: [...d.extras, { id: randomId(), date: todayKey(), kind, amount }] })),

  removeExtra: (id: string) => update((d) => ({ ...d, extras: d.extras.filter((e) => e.id !== id) })),

  addReserve: (mode: Mode, activity?: { name: string; minutes: number }) =>
    update((d) => {
      const full = d.passbank.length >= PASSBANK_MAX;
      if (full && !activity) return d;
      const pass = { id: randomId(), createdAt: new Date().toISOString(), mode };
      const named = activity && { name: activity.name, minutes: activity.minutes };
      return {
        ...d,
        passbank: full ? d.passbank : [...d.passbank, { ...pass, ...named }],
        activities: named ? [...d.activities, { id: pass.id, date: todayKey(), ...named }] : d.activities,
      };
    }),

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

  /** Tar bort passet ur Passbanken och aktiviteten ur loggen. */
  removeReserve: (id: string) =>
    update((d) => ({ ...d, passbank: d.passbank.filter((p) => p.id !== id), activities: d.activities.filter((a) => a.id !== id) })),

  addGoalWeek: (week: string) => update((d) => (d.goalWeeks.includes(week) ? d : { ...d, goalWeeks: [...d.goalWeeks, week] })),

  markMedals: (ids: string[]) => update((d) => ({ ...d, seenMedals: [...new Set([...d.seenMedals, ...ids])] })),

  useReserve: (date: string) =>
    update((d) => {
      const [reserve, ...rest] = d.passbank;
      if (!reserve || d.days[date]?.pass) return d;
      const pass = { kind: 'reserve' as const, mode: reserve.mode, at: new Date().toISOString(), reserve };
      return { ...patchDay(d, date, { sick: false, pass }), passbank: rest };
    }),

  undoReserve: (date: string) =>
    update((d) => {
      const reserve = d.days[date]?.pass?.reserve;
      if (!reserve || d.passbank.length >= PASSBANK_MAX) return d;
      return { ...patchDay(d, date, { pass: undefined }), passbank: [...d.passbank, reserve] };
    }),

  toggleSick: (date: string) => update((d) => patchDay(d, date, { sick: !d.days[date]?.sick })),

  saveFitness: (day: TestDay, values: number[]) =>
    update((d) => ({ ...d, fitness: { ...d.fitness, [day]: { values, savedAt: new Date().toISOString() } } })),

  /**
   * När 30 dagar har passerat fortsätter nästa omgång av sig själv med samma upplägg.
   * Dagar, steg, poäng och reservpass ligger kvar.
   */
  continueSeason: (today: string) =>
    update((d) => {
      let next = d;
      while (diffDays(next.startDate, today) >= PROGRAM_DAYS) {
        const startDate = addDays(next.startDate, PROGRAM_DAYS);
        const { points, passes } = computeSeason(next, startDate);
        const summary = { season: next.season, startDate: next.startDate, points, passes, fitness: next.fitness };
        next = { ...next, season: next.season + 1, startDate, fitness: {}, history: [...next.history, summary] };
      }
      return next;
    }),
};
