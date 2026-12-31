/* Den som ansvarar för gruppen kan se kontona och radera ett i taget. Databasen kontrollerar rätten varje gång. */
import { getData } from '../state/store';
import { storageKey } from '../logic/backup';
import type { Usage } from '../logic/usage';
import { rpc } from './supabase';
import { syncNow } from './sync';

export interface Member {
  username: string;
  /** Namnet i topplistan. */
  name: string;
  /** För- och efternamn, eller null om personen inte har skrivit det än. */
  full_name?: string | null;
  leader: boolean;
  saved_at: string;
}

const key = async () => storageKey(getData().account!.code);

export const listMembers = async (): Promise<Member[]> => rpc('form30_members', { p_key: await key() });

/** Senast aktiv först. */
export const listUsage = async (): Promise<Usage[]> => rpc('form30_usage', { p_key: await key() });

export async function removeMember(username: string): Promise<boolean> {
  try {
    await rpc('form30_member_remove', { p_key: await key(), p_user: username });
  } catch {
    return false;
  }
  void syncNow();
  return true;
}
