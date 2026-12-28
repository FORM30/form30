/** Rensar påbörjade fystest. Används när allt annat nollställs. */
export function clearDrafts() {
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
