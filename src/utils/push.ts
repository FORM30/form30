/* Pushnotiser. Kräver databasen, HTTPS och en service worker. */
import { storageKey } from '../logic/backup';
import { getData } from '../state/store';
import { connected, rpc } from '../sync/supabase';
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

const decode = (key: string) =>
  Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function subscription(create: boolean): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.ready;
  return (await registration.pushManager.getSubscription())
    ?? (create ? registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decode(PUBLIC_KEY) }) : null);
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

/** Måste anropas från ett tryck, annars visas inte telefonens fråga. */
export async function enablePush(): Promise<boolean> {
  if ((await Notification.requestPermission()) !== 'granted') return false;
  // Utan nät kan telefonens notistjänst låta bli att svara. Lyckas det för sent tas prenumerationen bort igen.
  let late = false;
  const work = savePush(true).then((ok) => {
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
