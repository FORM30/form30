/* När man trycker på en notis om ny feedback öppnas inkorgen. Adressen och meddelandet sätts i public/sw.js. */
const FEEDBACK = '#feedback';

/** Sant när appen har öppnats från notisen. Adressen städas direkt, så att en omladdning inte öppnar inkorgen igen. */
export const wantsFeedback = typeof location !== 'undefined' && location.hash === FEEDBACK;
if (wantsFeedback) history.replaceState(history.state, '', location.pathname + location.search);

/** Appen var redan öppen när notisen trycktes. */
export function onOpenFeedback(open: () => void): () => void {
  if (!('serviceWorker' in navigator)) return () => {};
  const listen = (event: MessageEvent) => {
    if (event.data === FEEDBACK) open();
  };
  navigator.serviceWorker.addEventListener('message', listen);
  return () => navigator.serviceWorker.removeEventListener('message', listen);
}
