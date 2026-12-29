/* Nya versioner hämtas i bakgrunden och tas i bruk utan att någon behöver göra något. */
let waiting: ServiceWorker | null = null;
let reloading = false;
/** Rörd sedan appen öppnades. Då väntar bytet tills den lämnas, så att inget händer under fingret. */
let touched = false;

const SWITCHED_KEY = 'form30:bytt';
/** Högst ett synligt byte per tio minuter, om webbservern en stund skulle svara med olika versioner. */
function switchedRecently(): boolean {
  try {
    return Date.now() - Number(sessionStorage.getItem(SWITCHED_KEY) ?? 0) < 600_000;
  } catch {
    return true;
  }
}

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

/** Ett pass, en öppen vy eller en påbörjad inmatning får aldrig avbrytas. På installationssidan finns inget att förlora. */
const busy = () => !!document.querySelector('[role="dialog"]:not([data-idle]), [role="alertdialog"]') || document.activeElement instanceof HTMLInputElement;

function apply() {
  if (!waiting || reloading || busy()) return;
  reloading = true;
  try {
    sessionStorage.setItem(TAB_KEY, currentTab);
    sessionStorage.setItem(SWITCHED_KEY, String(Date.now()));
  } catch { /* Då öppnas Träna i stället. */ }
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  waiting.postMessage('uppdatera');
}

/** Den som ännu inte har rört skärmen får den nya versionen direkt. Annars väntar den tills appen lämnas. */
function offer(worker: ServiceWorker) {
  waiting = worker;
  if (document.visibilityState === 'hidden' || (!touched && !switchedRecently())) apply();
}

export async function startUpdates(): Promise<void> {
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { touched = true; }, { capture: true, passive: true });
  try {
    const registration = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
    // Hämtad förra gången, eller nyss om nätet är långsamt.
    if (registration.waiting && navigator.serviceWorker.controller) offer(registration.waiting);
    const found = () => {
      const worker = registration.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) offer(worker);
      });
    };
    registration.addEventListener('updatefound', found);
    found();
    document.addEventListener('visibilitychange', () => {
      // Bytet sker när appen lämnas, så att det inte märks.
      if (document.visibilityState === 'hidden') return apply();
      touched = false;
      void registration.update().catch(() => {});
    });
  } catch { /* Appen fungerar även utan service worker. */ }
}
