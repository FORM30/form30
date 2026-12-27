/* Nya versioner hämtas i bakgrunden och tas i bruk utan att någon behöver göra något. */
let waiting: ServiceWorker | null = null;
let reloading = false;

const TAB_KEY = 'form30:flik';
/** Fliken som var öppen när appen laddades om. */
export function takeTab(): string | null {
  try {
    const tab = sessionStorage.getItem(TAB_KEY);
    sessionStorage.removeItem(TAB_KEY);
    return tab;
  } catch {
    return null;
  }
}
let currentTab = 'trana';
export const rememberTab = (tab: string) => { currentTab = tab; };

/** Ett pass, en öppen vy eller en påbörjad inmatning får aldrig avbrytas. */
const busy = () => !!document.querySelector('[role="dialog"], [role="alertdialog"]') || document.activeElement instanceof HTMLInputElement;

function apply() {
  if (!waiting || reloading || busy()) return;
  reloading = true;
  try {
    sessionStorage.setItem(TAB_KEY, currentTab);
  } catch { /* Då öppnas Träna i stället. */ }
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  waiting.postMessage('uppdatera');
}

export async function startUpdates(): Promise<void> {
  try {
    const registration = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
    // En version som hämtades förra gången tas i bruk direkt vid start.
    if (registration.waiting && navigator.serviceWorker.controller) {
      waiting = registration.waiting;
      apply();
    }
    const found = () => {
      const worker = registration.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state !== 'installed' || !navigator.serviceWorker.controller) return;
        waiting = worker;
        if (document.visibilityState === 'hidden') apply();
      });
    };
    registration.addEventListener('updatefound', found);
    found();
    document.addEventListener('visibilitychange', () => {
      // Bytet sker när appen lämnas, så att det inte märks.
      if (document.visibilityState === 'hidden') apply();
      else void registration.update().catch(() => {});
    });
  } catch { /* Appen fungerar även utan service worker. */ }
}
