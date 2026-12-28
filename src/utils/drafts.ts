import type { TimerState } from '../logic/timer';

/** Ett genomfört pass som varken har sparats eller valts bort. Frågan kommer tillbaka om telefonen stänger appen. */
const FINISHED = 'form30:klart';
const FINISHED_HOURS = 72;
export function saveFinished(session: object) {
  try {
    localStorage.setItem(FINISHED, JSON.stringify({ at: Date.now(), session }));
  } catch { /* Lagringen är spärrad. */ }
}
export function readFinished<T extends object>(): T | null {
  try {
    const saved = JSON.parse(localStorage.getItem(FINISHED) ?? 'null') as { at: number; session: T } | null;
    return saved && Date.now() - saved.at < FINISHED_HOURS * 3_600_000 ? saved.session : null;
  } catch {
    return null;
  }
}
export function clearFinished() {
  try {
    localStorage.removeItem(FINISHED);
  } catch { /* Lagringen är spärrad. */ }
}

/** Ett pågående pass. Stänger telefonen appen medan man är i en annan app fortsätter passet där klockan är när man är tillbaka. */
const RUNNING = 'form30:pagar';
/** Så många minuter får appen ha varit stängd. Därefter räknas passet som avbrutet. */
const AWAY_MINUTES = 10;
const PAUSED_MINUTES = 60;
export interface Running<T> { session: T; warmup: boolean; timer: TimerState }
export function saveRunning(running: Running<object>) {
  try {
    localStorage.setItem(RUNNING, JSON.stringify({ at: Date.now(), ...running }));
  } catch { /* Lagringen är spärrad. */ }
}
export function readRunning<T extends object>(): Running<T> | null {
  try {
    const saved = JSON.parse(localStorage.getItem(RUNNING) ?? 'null') as (Running<T> & { at: number }) | null;
    return saved && Date.now() - saved.at < (saved.timer.paused ? PAUSED_MINUTES : AWAY_MINUTES) * 60_000 ? saved : null;
  } catch {
    return null;
  }
}
export function clearRunning() {
  try {
    localStorage.removeItem(RUNNING);
  } catch { /* Lagringen är spärrad. */ }
}

/** Rensar påbörjade fystest och pass. Används när allt annat nollställs. */
export function clearDrafts() {
  clearFinished();
  clearRunning();
  try {
    Object.keys(localStorage).filter((k) => k.startsWith('form30:fystest:')).forEach((k) => localStorage.removeItem(k));
  } catch { /* Lagringen är spärrad. */ }
}

/** Texten ligger kvar om man lämnar appen för att ta en skärmbild. */
const FEEDBACK = 'form30:feedback';
export function readFeedbackDraft(): string {
  try {
    return localStorage.getItem(FEEDBACK) ?? '';
  } catch {
    return '';
  }
}
export function saveFeedbackDraft(text: string) {
  try {
    localStorage.setItem(FEEDBACK, text);
  } catch { /* Lagringen är spärrad. */ }
}
export function clearFeedbackDraft() {
  try {
    localStorage.removeItem(FEEDBACK);
  } catch { /* Lagringen är spärrad. */ }
}
