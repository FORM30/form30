/* Gemensam omstart: den som ansvarar för gruppen kan låta alla börja om samma dag. */
import { actions, getData } from '../state/store';
import { formatDate } from '../logic/date';
import { storageKey } from '../logic/backup';
import { showInfo } from '../components/overlays';
import { rpc } from './supabase';

/** Nollställer telefonen om gruppen har börjat om sedan sist. */
export async function syncRound(): Promise<void> {
  const row = await rpc<{ round: number; start: string } | null>('form30_round', {});
  if (!row || row.round <= getData().round) return;
  const known = getData().seenWelcome && !!getData().account;
  actions.applyRound(row.round, row.start);
  try {
    Object.keys(localStorage).filter((k) => k.startsWith('form30:fystest:')).forEach((k) => localStorage.removeItem(k));
  } catch { /* Lagringen är spärrad. */ }
  if (known) showInfo('Ny start för alla', [`Dag 1 är ${formatDate(getData().startDate)}. Pass, steg och poäng är nollställda.`, 'Ditt konto, namn och dina inställningar ligger kvar.']);
}

/** Visar valet bara för den som ansvarar för gruppen. Databasen kontrollerar det igen. */
export async function isLeader(): Promise<boolean> {
  const { account } = getData();
  return !!account && rpc<boolean>('form30_leader', { p_key: await storageKey(account.code) }).catch(() => false);
}

export async function restartAll(start: string): Promise<boolean> {
  const { account } = getData();
  if (!account) return false;
  try {
    await rpc('form30_restart', { p_key: await storageKey(account.code), p_start: start });
    await syncRound();
    return true;
  } catch {
    return false;
  }
}
