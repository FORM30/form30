/* Pushnotiser. Kräver databasen, HTTPS och en service worker. */
import { useSyncExternalStore } from 'react';
import { storageKey } from '../logic/backup';
import { getData } from '../state/store';
import { connected, rpc } from '../sync/supabase';
import { syncNow } from '../sync/sync';
import { PREVIEW, isApple, isInstalled } from './platform';

const PUBLIC_KEY: string = import.meta.env.VITE_VAPID_PUBLIC_KEY ?? '';

export type PushSupport = 'redo' | 'testversion' | 'databas' | 'hemskarm' | 'nekad' | 'saknas';

export function pushSupport(): PushSupport {
  if (PREVIEW) return 'testversion';
  if (!connected || !PUBLIC_KEY) return 'databas';
  if (isApple && !isInstalled()) return 'hemskarm';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'saknas';
  return Notification.permission === 'denied' ? 'nekad' : 'redo';
}

function followPermission(listener: () => void): () => void {
  let status: PermissionStatus | undefined;
  let closed = false;
  document.addEventListener('visibilitychange', listener);
  navigator.permissions?.query({ name: 'notifications' }).then((found) => {
    if (closed) return;
    status = found;
    status.addEventListener('change', listener);
    listener();
  }, () => {});
  return () => {
    closed = true;
    document.removeEventListener('visibilitychange', listener);
    status?.removeEventListener('change', listener);
  };
}
/**
 * Telefonens eget svar, som gäller före valet i appen. Android glömmer det när appen tas bort och installeras på nytt.
 * Valet i appen finns då kvar, men inga notiser kommer.
 */
export const usePermission = (): NotificationPermission =>
  useSyncExternalStore(followPermission, () => ('Notification' in window ? Notification.permission : 'denied'));

const decode = (key: string) =>
  Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** Frågan i appen och bytet av tillstånd kan be om en prenumeration samtidigt. Då räcker det med en. */
let creating: Promise<PushSubscription> | null = null;
async function subscription(create: boolean): Promise<PushSubscription | null> {
  const { pushManager } = await navigator.serviceWorker.ready;
  const found = await pushManager.getSubscription();
  if (found || !create) return found;
  creating ??= pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decode(PUBLIC_KEY) }).finally(() => { creating = null; });
  return creating;
}

const ASKED = 'form30:notiser';
/** Har frågan om notiser ställts i den här installationen? Svaret följer inte med kontot, för det gör inte telefonens tillstånd. */
export function askedHere(): boolean {
  try {
    return localStorage.getItem(ASKED) !== null;
  } catch {
    return true;
  }
}
export function markAsked() {
  try {
    localStorage.setItem(ASKED, '1');
  } catch { /* Lagringen är spärrad. Då ställs frågan inte alls, se ovan. */ }
}
/** Vid utloggning stängs notiserna av. Den som sedan loggar in får frågan på nytt. */
export function forgetAsked() {
  try {
    localStorage.removeItem(ASKED);
  } catch { /* Se ovan. */ }
}

/** Skickar prenumerationen och valen till databasen. */
export async function savePush(create = false): Promise<boolean> {
  try {
    const { deviceId, secret, push, reminderTime, account } = getData();
    const sub = await subscription(create);
    const keys = sub?.toJSON().keys;
    if (!sub || !keys) return false;
    await rpc('form30_push_save', {
      p_id: deviceId, p_secret: secret, p_endpoint: sub.endpoint, p_p256dh: keys.p256dh, p_auth: keys.auth,
      p_settings: { remind_at: push.reminder ? reminderTime : null, cheer: push.cheer, weekly: push.weekly },
    });
    // Databasen bortser från det här för alla utom den som ansvarar för gruppen.
    if (account) await rpc('form30_push_feedback', { p_key: await storageKey(account.code), p_endpoint: sub.endpoint, p_on: push.feedback !== false }).catch(() => {});
    return true;
  } catch {
    return false;
  }
}

/** Notiserna hör till raden i topplistan. Ett nytt konto får sin rad någon sekund efter att det skapades, så den väntas in. */
async function saveNew(): Promise<boolean> {
  for (let i = 0; i < 5; i++) {
    if (await savePush(true)) return true;
    if (!navigator.onLine) return false;
    await syncNow();
    await new Promise((done) => setTimeout(done, 700));
  }
  return false;
}

/** Måste anropas från ett tryck, annars visas inte telefonens fråga. */
export async function enablePush(): Promise<boolean> {
  if ((await Notification.requestPermission()) !== 'granted') return false;
  // Utan nät kan telefonens notistjänst låta bli att svara. Lyckas det för sent tas prenumerationen bort igen.
  let late = false;
  const work = saveNew().then((ok) => {
    if (ok && late) void disablePush();
    return ok;
  });
  return Promise.race([work, new Promise<boolean>((done) => setTimeout(() => { late = true; done(false); }, 15_000))]);
}

export async function disablePush(): Promise<void> {
  try {
    const sub = await subscription(false);
    if (!sub) return;
    // Telefonen först, så att inget mer kommer även när nätet är borta. Utskicket rensar då adressen nästa gång.
    await sub.unsubscribe();
    await rpc('form30_push_remove', { p_endpoint: sub.endpoint });
  } catch { /* Se ovan. */ }
}
