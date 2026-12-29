/*
 * Tillbakaknappen på Android. Utan det här stänger den appen.
 *
 * Varje tryck på tillbaka förbrukar ett steg i webbläsarens historik. Chrome hoppar över steg som har
 * lagts till utan att någon har rört skärmen, och alla som läggs till efter ett tillbaka innan nästa
 * tryck. Därför fylls förrådet på när man trycker i appen, aldrig när man backar.
 */
import { isAndroid, PREVIEW } from './platform';

const STEPS = 12;
const position = (): number => (history.state as { form30?: number } | null)?.form30 ?? 0;

/** Den översta öppna rutan. Ligger flera på samma nivå är den som kommer sist i sidan överst. */
export function topDialog(): HTMLElement | null {
  const level = (el: HTMLElement) => Number(getComputedStyle(el.closest('.fixed') ?? el).zIndex) || 0;
  return [...document.querySelectorAll<HTMLElement>('[role="dialog"], [role="alertdialog"]')]
    .sort((a, b) => level(a) - level(b)).at(-1) ?? null;
}

/** goBack svarar false när det inte finns något att backa till. Då stänger nästa tryck appen. leaves: tillbaka lämnar sidan direkt. */
export function startBackButton(goBack: () => boolean, onLeave: () => void, leaves: () => boolean): () => void {
  if (!isAndroid || PREVIEW) return () => {};
  let at = position();
  let leaving = false;

  const fill = (event: Event) => {
    // Rutorna stängs med ett tryck från koden nedan. Det räknas inte.
    if (!event.isTrusted || leaves()) return;
    for (at = position(); at < STEPS;) history.pushState({ form30: ++at }, '');
  };
  const onPop = () => {
    const back = position() < at;
    at = position();
    if (leaving || !back) {
      leaving = false;
      return;
    }
    if (goBack()) return;
    if (at > 0) {
      leaving = true;
      history.go(-at);
    }
    onLeave();
  };
  addEventListener('click', fill, true);
  addEventListener('popstate', onPop);
  return () => {
    removeEventListener('click', fill, true);
    removeEventListener('popstate', onPop);
  };
}
