import { useSyncExternalStore } from 'react';
import { getData, subscribe } from '../state/store';
import { addDays, isoWeek, todayKey } from '../logic/date';
import { computeSeason, standing, startDay } from '../logic/scoring';
import { earnedMedals, isPointMedal, levelOf, POINT_MEDAL } from '../data/medals';
import { computeStats, monthSummary, timeline, weekSummaries } from '../logic/stats';
import { weekExtras } from '../logic/team';
import { weeklyStepAverages } from '../logic/steps';
import type { AppData } from '../types';
import { supabaseAdapter } from './supabase';
import type { Cheer, Participant, SyncAdapter } from './types';

export interface SyncState {
  status: 'ansluter' | 'synkar' | 'synkad' | 'fel' | 'ejAnsluten';
  rows: Participant[];
  selfId: string;
  updatedAt: Date | null;
  cheers: Cheer[];
}

export function buildRow(data: AppData, id: string, today = todayKey()): Participant {
  const state = computeSeason(data, today);
  const stats = computeStats(data, today);
  const days = timeline(data, today);
  const summaries = weekSummaries(days);
  // Bara de senaste sex veckorna, så att raden aldrig växer över databasens gräns.
  const oldest = isoWeek(addDays(today, -35)).id;
  const weekSteps = Object.fromEntries(Object.entries(weeklyStepAverages(data, today)).filter(([week]) => week >= oldest));
  const recent = [addDays(today, -7), today].map((d) => isoWeek(d).id).filter((week) => summaries[week]);
  return {
    id, name: data.name, ...standing(data, state), streak: state.streak,
    streakDate: state.streakDate, weekSteps, weekExtras: weekExtras(data, today),
    round: data.round,
    since: startDay(data, today),
    seen: today,
    month: monthSummary(days, today),
    averageSteps: stats.averageSteps, medals: earnedMedals(stats).filter((id) => !isPointMedal(id)).length, pointMedal: levelOf(POINT_MEDAL, stats),
    weeks: Object.fromEntries(recent.map((week) => [week, summaries[week]])),
  };
}

/** En streak som inte fyllts på sedan i går visas som bruten. */
export const liveStreak = (p: Participant, today = todayKey()): number =>
  p.streakDate && p.streakDate >= addDays(today, -1) ? p.streak : 0;

/** Gårdagen ingick i omgången men är varken genomförd eller markerad som sjukdag. */
export const missedYesterday = (p: Participant, today = todayKey()): boolean => {
  const yesterday = addDays(today, -1);
  return !!p.since && p.since <= yesterday && (p.streakDate ?? '') < yesterday;
};

export async function sendCheer(to: string): Promise<boolean> {
  if (!adapter) return false;
  return adapter.cheer(to).then(() => true, () => false);
}

let state: SyncState = { status: 'ansluter', rows: [], selfId: '', updatedAt: null, cheers: [] };
const listeners = new Set<() => void>();
const set = (patch: Partial<SyncState>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};

let adapter: SyncAdapter | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let sent = '';
let running = false;
let again = false;

export async function syncNow(): Promise<void> {
  if (!adapter) return;
  if (running) {
    again = true;
    return;
  }
  running = true;
  set({ status: 'synkar', selfId: adapter.selfId });
  try {
    const { account } = getData();
    const row = buildRow(getData(), adapter.selfId);
    // Med ett nytt konto skickas raden igen, även om den är likadan.
    const signature = JSON.stringify([account?.code, row]);
    let published = true;
    if (row.name && account && signature !== sent) {
      // Listan ska hämtas även om den egna raden inte kunde sparas.
      published = await adapter.publish(row).then(() => true, () => false);
      if (published) sent = signature;
    }
    // Utan konto är listan dold, även i visningsläget. Då hämtas den inte heller.
    set({ rows: account ? await adapter.list() : [], status: published ? 'synkad' : 'fel', updatedAt: new Date() });
    // Hejarop är en bekvämlighet: listan gäller även om de inte gick att hämta.
    if (row.name && account) set({ cheers: await adapter.cheers().catch(() => state.cheers) });
  } catch {
    set({ status: 'fel' });
  } finally {
    running = false;
    if (again) {
      again = false;
      void syncNow();
    }
  }
}

const schedule = () => {
  clearTimeout(timer);
  timer = setTimeout(() => void syncNow(), 1500);
};

/** Startas efter första renderingen och blockerar aldrig gränssnittet. */
export async function startSync(): Promise<void> {
  if (adapter) return;
  adapter = supabaseAdapter();
  if (!adapter) {
    set({ status: 'ejAnsluten' });
    return;
  }
  set({ selfId: adapter.selfId });
  subscribe(schedule);
  window.addEventListener('online', schedule);
  // Telefonen kan ha legat undan i timmar. Då hämtas topplistan och hejaropen på nytt.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') schedule(); });
  await syncNow();
}

export const useSync = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => state,
  );
