/*
 * Visningsläget: den som har fått länken kan titta runt i appen utan konto. Inget sparas, passen går inte att starta
 * och topplistan hämtas inte. Läget gäller fliken i webbläsaren och ligger kvar om sidan laddas om.
 */
import { useSyncExternalStore } from 'react';

const KEY = 'form30:visning';
/** asking: rutan som säger att det behövs ett konto är öppen. */
interface State { on: boolean; asking: boolean }

function remembered(): boolean {
  try {
    return sessionStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

let state: State = { on: remembered(), asking: false };
const listeners = new Set<() => void>();
function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function choose(on: boolean) {
  try {
    if (on) sessionStorage.setItem(KEY, '1');
    else sessionStorage.removeItem(KEY);
  } catch { /* Spärrad lagring: läget gäller tills sidan laddas om. */ }
  set({ on, asking: false });
}
export const startViewing = () => choose(true);
export const stopViewing = () => { if (state.on) choose(false); };
export const closeQuestion = () => set({ asking: false });

/** Sant i visningsläget. Då visas samtidigt frågan om att skapa ett konto, och det man tryckte på görs inte. */
export function needsAccount(): boolean {
  if (state.on) set({ asking: true });
  return state.on;
}

export const useViewing = () =>
  useSyncExternalStore((l) => { listeners.add(l); return () => void listeners.delete(l); }, () => state);
