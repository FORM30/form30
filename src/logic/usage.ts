/* Hur ofta appen används. Visas bara för den som ansvarar för gruppen. */
import { addDays, diffDays, formatDate, todayKey } from './date';

/** Ett dygn då appen har öppnats. En ny gång räknas efter en halvtimmes uppehåll. */
export interface VisitDay { day: string; visits: number }
export interface Usage {
  username: string;
  /** Namnet i topplistan. */
  name: string;
  /** För- och efternamn, eller null om personen inte har skrivit det än. */
  full_name?: string | null;
  last_at: string;
  /** De senaste sju dagarna. */
  days: VisitDay[];
}

const WEEK = 7;
const dayOf = (iso: string) => todayKey(new Date(iso));
const clock = (iso: string) => new Date(iso).toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' });
export const times = (n: number) => `${n} ${n === 1 ? 'gång' : 'gånger'}`;

/** Till exempel "i dag 09:33" eller "28 dec 20:22". */
export function moment(iso: string, today: string): string {
  const ago = diffDays(dayOf(iso), today);
  return `${ago === 0 ? 'i dag' : ago === 1 ? 'i går' : formatDate(dayOf(iso))} ${clock(iso)}`;
}

/** Hur många som har öppnat appen i dag och de senaste sju dagarna. */
export function groupUsage(people: Usage[], today: string) {
  const within = (days: number) => people.filter((p) => diffDays(dayOf(p.last_at), today) < days).length;
  return { today: within(1), week: within(WEEK) };
}

/** De senaste sju dagarna för en person. dots har en prick per dag, dagens sist. */
export function weekUsage(person: Usage, today: string) {
  const first = addDays(today, 1 - WEEK);
  const days = person.days.filter((d) => d.day >= first && d.day <= today);
  const dots = Array.from({ length: WEEK }, (_, i) => days.some((d) => d.day === addDays(first, i)));
  return { days: days.length, visits: days.reduce((sum, d) => sum + d.visits, 0), dots };
}
