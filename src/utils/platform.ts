import { useSyncExternalStore } from 'react';

/** Testversionen i Claude: en enda fil utan service worker. */
export const PREVIEW = import.meta.env.MODE === 'preview';

const agent = typeof navigator === 'undefined' ? '' : navigator.userAgent;
/** iPhone och iPad. Nyare iPad uppger sig vara Mac men har pekskärm. */
export const isApple = /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);
export const isAndroid = /Android/.test(agent);
export const isPhone = isApple || isAndroid;

export const isInstalled = (): boolean =>
  matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

/** Android och datorer kan visa en egen fråga om installation. iPhone saknar den. */
interface InstallPrompt extends Event { prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }> }
let installPrompt: InstallPrompt | null = null;
const listeners = new Set<() => void>();
const setPrompt = (event: InstallPrompt | null) => { installPrompt = event; listeners.forEach((l) => l()); };
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); setPrompt(event as InstallPrompt); });
  window.addEventListener('appinstalled', () => setPrompt(null));
}
export const useInstallPrompt = () =>
  useSyncExternalStore((l) => { listeners.add(l); return () => void listeners.delete(l); }, () => installPrompt);
export async function install(event: InstallPrompt) {
  await event.prompt();
  setPrompt(null);
}

export const canVibrate = typeof navigator !== 'undefined' && 'vibrate' in navigator && !isApple;
