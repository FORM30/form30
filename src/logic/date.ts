const pad = (n: number) => String(n).padStart(2, '0');

export function todayKey(now = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Räknar i UTC så att sommartidsbyten inte förskjuter dagar. */
function utc(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function addDays(key: string, n: number): string {
  return new Date(utc(key) + n * 86_400_000).toISOString().slice(0, 10);
}

export function diffDays(from: string, to: string): number {
  return Math.round((utc(to) - utc(from)) / 86_400_000);
}

export function formatDate(key: string): string {
  return new Intl.DateTimeFormat('sv-SE', { day: 'numeric', month: 'short', timeZone: 'UTC' })
    .format(new Date(utc(key)))
    .replace('.', '');
}

/** Veckodag med måndag = 0 och söndag = 6. */
export const weekdayIndex = (key: string): number => (new Date(utc(key)).getUTCDay() + 6) % 7;

/** Hela veckor, måndag till söndag, som täcker perioden. */
export function calendarDates(start: string, length: number): string[] {
  const lead = weekdayIndex(start);
  const cells = Math.ceil((lead + length) / 7) * 7;
  return Array.from({ length: cells }, (_, i) => addDays(start, i - lead));
}

export function formatMonth(key: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('sv-SE', { ...options, timeZone: 'UTC' }).format(new Date(utc(key))).replace('.', '');
}

/** Till exempel "December 2026 – januari 2027". */
export function periodTitle(from: string, to: string): string {
  const long = (key: string) => formatMonth(key, { month: 'long', year: 'numeric' });
  const title = from.slice(0, 7) === to.slice(0, 7) ? long(from)
    : from.slice(0, 4) === to.slice(0, 4) ? `${formatMonth(from, { month: 'long' })} – ${long(to)}`
    : `${long(from)} – ${long(to)}`;
  return title.charAt(0).toUpperCase() + title.slice(1);
}

/** Veckonummer enligt ISO 8601, måndag till söndag. */
export function isoWeek(key: string): { id: string; week: number; monday: string } {
  const monday = addDays(key, -weekdayIndex(key));
  const thursday = addDays(monday, 3);
  const year = thursday.slice(0, 4);
  const week = Math.floor(diffDays(`${year}-01-01`, thursday) / 7) + 1;
  return { id: `${year}-W${pad(week)}`, week, monday };
}
