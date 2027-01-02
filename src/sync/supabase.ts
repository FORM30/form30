import { GROUP_CODE, SUPABASE_KEY, SUPABASE_URL } from '../config/database';
import { storageKey } from '../logic/backup';
import { getData } from '../state/store';
import type { Cheer, Participant, SyncAdapter } from './types';

export const connected = !!SUPABASE_URL && !!SUPABASE_KEY;

export async function rpc<T>(fn: string, body: object, patience = 8000): Promise<T> {
  const headers: Record<string, string> = { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' };
  // Äldre anon-nycklar är JWT och skickas även som Bearer. Nyare publicerbara nycklar är det inte.
  if (SUPABASE_KEY.startsWith('eyJ')) headers.Authorization = `Bearer ${SUPABASE_KEY}`;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(patience),
  });
  if (!res.ok) throw new Error(`Databasen svarade ${res.status}: ${(await res.text().catch(() => '')).slice(0, 300)}`);
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

interface Row {
  id: string; name: string; points: number; passes: number; streak: number; streak_date: string | null;
  week_steps: Record<string, unknown> | null; average: number | string | null; week_extras: Record<string, unknown> | null;
  stats: { since?: unknown; seen?: unknown; steps?: unknown; medals?: unknown; pointMedal?: unknown; weeks?: Record<string, unknown>; month?: unknown } | null;
}

/** Andras värden är opålitliga: behåll endast rimliga tal. */
const numbers = (value: unknown): Record<string, number> =>
  Object.fromEntries(Object.entries(value && typeof value === 'object' ? value : {})
    .filter((e): e is [string, number] => Number.isFinite(e[1]) && e[1] >= 0 && e[1] <= 200_000));

export function supabaseAdapter(): SyncAdapter | null {
  if (!connected) return null;
  return {
    get selfId() {
      return getData().deviceId;
    },
    async publish(p: Participant) {
      const { account, secret } = getData();
      await rpc('form30_save', {
        p_id: p.id, p_secret: secret,
        p_row: {
          // Kopplar raden till kontot, så att båda kan raderas tillsammans.
          ...(account && { key: await storageKey(account.code) }),
          round: p.round, name: p.name, points: p.points, passes: p.passes, streak: p.streak, streak_date: p.streakDate,
          week_steps: p.weekSteps, average: p.average, week_extras: p.weekExtras,
          stats: { since: p.since, seen: p.seen, steps: p.averageSteps, medals: p.medals, pointMedal: p.pointMedal, weeks: p.weeks, month: p.month },
        },
      });
    },
    async list() {
      const rows = await rpc<Row[]>('form30_list', { p_group: GROUP_CODE });
      return rows.map(({ streak_date, week_steps, week_extras, average, stats, ...r }) => ({
        ...r,
        streakDate: streak_date,
        average: Number(average) || 0,
        averageSteps: numbers(stats).steps ?? 0,
        since: typeof stats?.since === 'string' ? stats.since : '',
        seen: typeof stats?.seen === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(stats.seen) ? stats.seen : undefined,
        medals: numbers(stats).medals ?? 0,
        pointMedal: numbers(stats).pointMedal ?? 0,
        month: stats?.month ? { points: 0, passes: 0, steps: 0, ...numbers(stats.month) } : undefined,
        weeks: Object.fromEntries(Object.entries(stats?.weeks ?? {}).map(([week, value]) =>
          [week, { points: 0, passes: 0, done: 0, ...numbers(value) }])),
        weekSteps: numbers(week_steps),
        weekExtras: Object.fromEntries(Object.entries(week_extras ?? {}).map(([week, value]) => [week, numbers(value)])),
      }));
    },
    async cheer(to: string) {
      await rpc('form30_cheer', { p_id: getData().deviceId, p_secret: getData().secret, p_to: to });
    },
    async cheers() {
      const rows = await rpc<{ from_id: string; name: string; day: string }[]>('form30_cheers', { p_id: getData().deviceId, p_secret: getData().secret });
      return rows.map((r): Cheer => ({ from: r.from_id, name: r.name, day: r.day }));
    },
  };
}
