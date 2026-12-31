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
/**
 * Appen bytte namn den 29 december 2026. På iPhone står det gamla namnet kvar under ikonen tills appen läggs till på nytt.
 * Den som installerar från fysstark.se har aldrig haft det gamla namnet.
 */
export const OLD_NAME = typeof location !== 'undefined' && location.hostname === 'fysstark.se' ? '' : ' Den kan ha kvar sitt gamla namn, FORM 30.';
export const HAVE_APP = `Har du redan appen? Öppna den från hemskärmen.${OLD_NAME}`;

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
/** Safaris huvudversion, 0 i andra webbläsare. I 26 ligger Dela bakom tre prickar, från 27 i sidmenyn till vänster om adressen. Systemets egen siffra är låst vid 18. */
export const safariVersion = (userAgent: string): number =>
  /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|GSA\//.test(userAgent) ? 0 : Number(/Version\/(\d+)/.exec(userAgent)?.[1] ?? 0);

export const INSTALL = 'installera';
/** Kommer från appen på den gamla adressen, se components/Moved.tsx. */
export const FROM_OLD = 'flytt';
/** Länkar från en annan apps webbläsare. Med app ett namn på Chrome, utan öppnar Android själva appen om den finns på telefonen. */
export function outsideLink(address: string, target: 'safari' | 'chrome' | 'app', reason = target === 'app' ? '' : INSTALL): string {
  const [, place] = address.split('://');
  if (target === 'safari') return `x-safari-https://${place}?${reason}`;
  return `intent://${place}${target === 'chrome' ? `?${reason}` : ''}#Intent;scheme=https;action=android.intent.action.VIEW;`
    + `${target === 'chrome' ? 'package=com.android.chrome;' : ''}S.browser_fallback_url=${encodeURIComponent(reason ? `${address}?${reason}` : address)};end`;
}
export const ADDRESS = typeof location === 'undefined' ? '' : location.origin + location.pathname;
/** Adressen städas så att en omladdning blir som vanligt. */
const arrivedWith = (name: string): boolean => {
  if (typeof location === 'undefined') return false;
  const query = new URLSearchParams(location.search);
  const found = query.has(name);
  // Den som bara får logga in ska komma tillbaka till samma sida efter en omladdning.
  if (found) history.replaceState(history.state, '', location.pathname + (query.has('logga-in') ? '?logga-in' : ''));
  return found;
};
/** Kommer man från en annan apps webbläsare visas installationen även för den som förut valde webbläsaren. */
const wantsInstall = arrivedWith(INSTALL);
export const fromOld = arrivedWith(FROM_OLD);
/**
 * Öppnar appen från webbläsaren, i ett nytt fönster och utan avsändare. Annars behåller Chrome länken i webbläsaren.
 * Laddas sidan ändå där gick det inte att öppna appen, och då visas hur man gör själv.
 */
const OPEN = 'oppna';
export const APP_LINK = `${ADDRESS}?${OPEN}`;
export const failedToOpen = arrivedWith(OPEN) && !isInstalled();
arrivedWith('inbjudan');

const STAY = 'form30:webblasare';
/** Första sidan på en telefon är installationen, tills appen är öppnad från hemskärmen eller man har valt webbläsaren. */
export function asksInstall(): boolean {
  if (!isPhone || PREVIEW || insideApp || isInstalled()) return false;
  try {
    return wantsInstall || fromOld || failedToOpen || !localStorage.getItem(STAY);
  } catch {
    return true;
  }
}
export function stayInBrowser() {
  try {
    localStorage.setItem(STAY, '1');
  } catch { /* Lagringen är spärrad. Då kommer frågan tillbaka nästa gång. */ }
}

/** Android och datorer kan visa en egen fråga om installation. iPhone saknar den. */
interface InstallPrompt extends Event { prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }> }
/** installed: valt i den här fliken eller hittad på telefonen. ready: installationen är klar, så att appen går att öppna. */
interface InstallState { prompt: InstallPrompt | null; installed: 'nu' | 'redan' | null; ready: boolean }
let installState: InstallState = { prompt: null, installed: null, ready: false };
const listeners = new Set<() => void>();
const setInstall = (patch: Partial<InstallState>) => { installState = { ...installState, ...patch }; listeners.forEach((l) => l()); };

/** Bara Chrome kan svara på om appen finns på telefonen. */
const related = typeof navigator === 'undefined' ? undefined
  : (navigator as { getInstalledRelatedApps?(): Promise<unknown[]> }).getInstalledRelatedApps?.bind(navigator);
const isFound = async (): Promise<boolean> => !!related && (await related().catch(() => [])).length > 0;

/** Chrome säger till redan när installationen börjar. Oftast är den klar efter några sekunder, ibland efter en minut. */
async function followInstall() {
  if (installState.installed) return;
  setInstall({ prompt: null, installed: 'nu' });
  for (let i = 0; i < (related ? 30 : 12) && !(await isFound()); i++) await new Promise((done) => setTimeout(done, 1000));
  setInstall({ ready: true });
}
/** Appen kan ha installerats på ett annat sätt medan sidan låg i bakgrunden. */
async function lookForApp() {
  if (document.visibilityState === 'visible' && !installState.installed && (await isFound()) && !installState.installed) {
    setInstall({ installed: 'redan', ready: true });
  }
}
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); setInstall({ prompt: event as InstallPrompt }); });
  window.addEventListener('appinstalled', () => void followInstall());
  if (isAndroid && !isInstalled()) {
    void lookForApp();
    document.addEventListener('visibilitychange', () => void lookForApp());
  }
}
export const useInstall = () =>
  useSyncExternalStore((l) => { listeners.add(l); return () => void listeners.delete(l); }, () => installState);
export async function install(event: InstallPrompt) {
  const { outcome } = await event.prompt();
  // Säger man nej skickar Chrome en ny fråga som går att använda nästa gång.
  if (outcome === 'accepted') void followInstall();
  else setInstall({ prompt: null });
}

export const canVibrate = typeof navigator !== 'undefined' && 'vibrate' in navigator && !isApple;
