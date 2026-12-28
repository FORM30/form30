import { useSyncExternalStore } from 'react';

/** Testversionen i Claude: en enda fil utan service worker. */
export const PREVIEW = import.meta.env.MODE === 'preview';

const agent = typeof navigator === 'undefined' ? '' : navigator.userAgent;
/** iPhone och iPad. Nyare iPad uppger sig vara Mac men har pekskärm. */
export const isApple = /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);
/** Stora surfplattor uppger i Chrome och Samsungs webbläsare att de är Linux-datorer. Processorn och pekskärmen avslöjar dem. */
export const hiddenAndroid = (userAgent: string, platform: string, touchPoints: number): boolean =>
  /X11; Linux/.test(userAgent) && /^Linux (arm|aarch)/.test(platform) && touchPoints > 0;
export const isAndroid = /Android/.test(agent) || (!!agent && hiddenAndroid(agent, navigator.platform, navigator.maxTouchPoints));
export const isPhone = isApple || isAndroid;
/** Som platsen heter på telefonen. */
export const homeScreen = isAndroid ? 'startskärmen' : 'hemskärmen';

export const isInstalled = (): boolean =>
  matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

/** Appar som öppnar länkar i en egen webbläsare. På Android anger sig Messenger som Facebook, så där går de inte att skilja åt. */
const HOSTS: [RegExp, string][] = [
  [/Orca-Android|MessengerForiOS|MessengerLite/, 'Messenger'], [/Instagram/, 'Instagram'], [/FBAN|FBAV|FB_IAB/, 'Messenger eller Facebook'],
  [/WhatsApp/, 'WhatsApp'], [/Snapchat/, 'Snapchat'], [/TikTok|musical_ly|BytedanceWebview/, 'TikTok'], [/LinkedInApp/, 'LinkedIn'],
];
/** Appen som länken är öppen inne i, eller null i en vanlig webbläsare. Safari/ saknas även när appen är öppnad från hemskärmen. */
export function hostApp(userAgent: string, installed = false): string | null {
  if (installed) return null;
  const known = HOSTS.find(([pattern]) => pattern.test(userAgent))?.[1];
  if (known) return known;
  return /Android.*; wv\)/.test(userAgent) || (/iPhone|iPad|iPod/.test(userAgent) && !/Safari\//.test(userAgent)) ? 'en annan app' : null;
}
export const insideApp = typeof window === 'undefined' || PREVIEW ? null : hostApp(agent, isInstalled());

/** Android: Chrome själv, inte webbläsare som bygger på Chrome. */
export const isChrome = isAndroid && !insideApp && /Chrome\//.test(agent) && !/SamsungBrowser|EdgA|OPR|DuckDuckGo/.test(agent);

const INSTALL = 'installera';
/** Länkar från en annan apps webbläsare. Med app ett namn på Chrome, utan öppnar Android själva appen om den finns på telefonen. */
export function outsideLink(address: string, target: 'safari' | 'chrome' | 'app'): string {
  const [, place] = address.split('://');
  if (target === 'safari') return `x-safari-https://${place}?${INSTALL}`;
  return `intent://${place}${target === 'chrome' ? `?${INSTALL}` : ''}#Intent;scheme=https;action=android.intent.action.VIEW;`
    + `${target === 'chrome' ? 'package=com.android.chrome;' : ''}S.browser_fallback_url=${encodeURIComponent(address)};end`;
}
export const ADDRESS = typeof location === 'undefined' ? '' : location.origin + location.pathname;
/** Kommer man från en annan apps webbläsare visas installationen direkt. Adressen städas så att en omladdning blir som vanligt. */
export const wantsInstall = typeof location !== 'undefined' && new URLSearchParams(location.search).has(INSTALL);
if (wantsInstall) history.replaceState(history.state, '', location.pathname);

/** Android och datorer kan visa en egen fråga om installation. iPhone saknar den. */
interface InstallPrompt extends Event { prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }> }
/** installed: valt i den här fliken eller hittad på telefonen. Bara Chrome kan svara på det. */
interface InstallState { prompt: InstallPrompt | null; installed: 'nu' | 'redan' | null }
let installState: InstallState = { prompt: null, installed: null };
const listeners = new Set<() => void>();
const setInstall = (patch: Partial<InstallState>) => { installState = { ...installState, ...patch }; listeners.forEach((l) => l()); };
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); setInstall({ prompt: event as InstallPrompt }); });
  window.addEventListener('appinstalled', () => setInstall({ prompt: null, installed: 'nu' }));
  const related = (navigator as { getInstalledRelatedApps?(): Promise<unknown[]> }).getInstalledRelatedApps?.bind(navigator);
  if (isAndroid && !isInstalled()) void related?.().then((apps) => { if (apps.length) setInstall({ installed: 'redan' }); }, () => {});
}
export const useInstall = () =>
  useSyncExternalStore((l) => { listeners.add(l); return () => void listeners.delete(l); }, () => installState);
export async function install(event: InstallPrompt) {
  const { outcome } = await event.prompt();
  // Säger man nej skickar Chrome en ny fråga som går att använda nästa gång.
  setInstall(outcome === 'accepted' ? { prompt: null, installed: 'nu' } : { prompt: null });
}

export const canVibrate = typeof navigator !== 'undefined' && 'vibrate' in navigator && !isApple;
