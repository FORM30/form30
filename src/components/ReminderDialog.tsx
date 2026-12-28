/* Visas en gång, efter det första genomförda passet eller fystestet. */
import { useState } from 'react';
import { Bell } from 'lucide-react';
import { actions, useAppData } from '../state/store';
import { enablePush } from '../utils/push';
import { showMessage } from './overlays';

export function ReminderDialog() {
  const { reminderTime } = useAppData();
  const [working, setWorking] = useState(false);
  const accept = async () => {
    setWorking(true);
    actions.setPush({ reminder: true });
    const ok = await enablePush();
    if (ok) actions.setPush({ on: true });
    showMessage(ok ? `Klart. Påminnelsen kommer kl. ${reminderTime}.` : 'Notiserna kunde inte slås på. Försök igen under Profil, Notiser.');
    actions.markReminderSeen();
  };
  return (
    <div className="app-height fixed inset-x-0 top-0 z-50 grid place-items-center bg-black/60 p-6">
      <div role="dialog" aria-modal="true" aria-label="Daglig påminnelse" className="card w-full max-w-sm p-6 text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-accent/12 text-accent"><Bell size={28} strokeWidth={1.5} /></span>
        <h2 className="mt-4 text-xl font-extrabold">Vill du ha en påminnelse?</h2>
        <p className="mt-1 text-sm text-muted">En notis om dagens pass inte är gjort. Du får också hejarop och veckans vinnare.</p>
        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-field py-1.5 pr-1.5 pl-4">
          <label htmlFor="ask-remind" className="text-sm font-semibold">Tid</label>
          <input id="ask-remind" type="time" value={reminderTime} onChange={(e) => e.target.value && actions.setReminderTime(e.target.value)}
            className="h-11 rounded-xl bg-card px-3 font-semibold" />
        </div>
        <button onClick={accept} disabled={working} className="mt-4 h-12 w-full rounded-2xl bg-accent font-semibold text-white disabled:opacity-50">Slå på påminnelse</button>
        <button data-back onClick={actions.markReminderSeen} disabled={working} className="mt-1 h-11 w-full text-sm font-semibold text-muted">Inte nu</button>
        <p className="mt-1 text-xs text-muted">Kan ändras under Profil, Notiser.</p>
      </div>
    </div>
  );
}
