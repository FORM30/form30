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

/** Rensar påbörjade fystest och pass. Används när allt annat nollställs. */
export function clearDrafts() {
  clearFinished();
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
