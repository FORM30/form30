import { useEffect } from 'react';
import { RefreshCw } from 'lucide-react';
import type { AppData } from '../types';
import type { Nav } from '../nav';
import { GROUP_CODE } from '../config/database';
import { Leaderboard } from '../components/Leaderboard';
import { TeamGoals } from '../components/TeamGoals';
import { buildRow, syncNow, useSync, type SyncState } from '../sync/sync';

function statusText({ status, updatedAt }: SyncState): string {
  if (status === 'ejAnsluten') return 'Databasen är inte ansluten. Listan visar bara dig.';
  if (status === 'fel') return 'Ingen kontakt med databasen.';
  if (status === 'synkad' && updatedAt) {
    return `Uppdaterad ${updatedAt.toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' })}`;
  }
  return 'Synkroniserar';
}

export function ParticipantsTab({ data, nav }: { data: AppData; nav: Nav }) {
  const sync = useSync();
  useEffect(() => void syncNow(), []);

  const selfId = sync.selfId || data.deviceId;
  const self = buildRow(data, selfId);
  // Den egna raden visas alltid här, men delas först när ett namn är angivet.
  const rows = [...sync.rows.filter((r) => r.id !== selfId && r.name), self];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-extrabold">Deltagare</h1>
        <p className="card px-3 py-1.5 text-xs font-semibold">Gruppkod {GROUP_CODE}</p>
      </div>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted">{statusText(sync)}</p>
        {sync.status !== 'ejAnsluten' && (
          <button aria-label="Uppdatera listan" onClick={() => void syncNow()} className="card grid size-10 shrink-0 place-items-center">
            <RefreshCw size={16} strokeWidth={1.75} className={sync.status === 'synkar' ? 'animate-spin' : ''} />
          </button>
        )}
      </div>

      {!data.name && (
        <section className="card p-4">
          <p className="text-sm">Ange ett användarnamn för att synas för de andra.</p>
          <button onClick={() => nav.goTo('profil')} className="mt-3 h-12 w-full rounded-2xl bg-accent font-semibold text-white">Öppna Profil</button>
        </section>
      )}

      <Leaderboard rows={rows} selfId={selfId} />
      <TeamGoals rows={rows} self={self} reliable={sync.status === 'synkad' || sync.status === 'ejAnsluten'} />
    </div>
  );
}
