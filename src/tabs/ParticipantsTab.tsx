import { useEffect } from 'react';
import { RefreshCw, UserPlus } from 'lucide-react';
import type { AppData } from '../types';
import type { Nav } from '../nav';
import { Leaderboard } from '../components/Leaderboard';
import { TeamGoals } from '../components/TeamGoals';
import { buildRow, syncNow, useSync, type SyncState } from '../sync/sync';
import { invite } from '../utils/invite';
import { showMessage } from '../components/overlays';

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

  const share = async () => {
    const result = await invite();
    if (result === 'kopierad') showMessage('Inbjudan är kopierad. Klistra in den i ett meddelande.');
    if (result === 'fel') showMessage('Det gick inte att dela härifrån.');
  };

  return (
    <div className="space-y-3 wide:columns-2 wide:gap-3 wide:*:break-inside-avoid">
      <div className="flex min-h-10 items-center gap-2 wide:[column-span:all]">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-extrabold">Deltagare</h1>
          <p className="text-xs text-muted">{statusText(sync)}</p>
        </div>
        {sync.status !== 'ejAnsluten' && (
          <>
            <button onClick={() => void share()} className="card flex h-10 shrink-0 items-center gap-1.5 px-3.5 text-[13px] font-semibold">
              <UserPlus size={16} strokeWidth={1.75} /> Bjud in
            </button>
            <button aria-label="Uppdatera listan" onClick={() => void syncNow()} className="card grid size-10 shrink-0 place-items-center">
              <RefreshCw size={16} strokeWidth={1.75} className={sync.status === 'synkar' ? 'animate-spin' : ''} />
            </button>
          </>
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
