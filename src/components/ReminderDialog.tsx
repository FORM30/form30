/* Visas en gång: direkt efter inloggningen i en nyinstallerad app, och i en webbläsare efter det första passet. Visas även när telefonen har glömt tillståndet, se usePermission. */
import { useState } from 'react';
import { Bell } from 'lucide-react';
import { actions, useAppData } from '../state/store';
import { enablePush, markAsked } from '../utils/push';
import { showMessage } from './overlays';

/** again: notiserna var på innan appen installerades på nytt. */
export function ReminderDialog({ again }: { again: boolean }) {
  const { reminderTime } = useAppData();
  const [working, setWorking] = useState(false);
  const close = () => {
    markAsked();
    actions.markReminderSeen();
  };
  const accept = async () => {
    setWorking(true);
    if (!again) actions.setPush({ reminder: true });
    const ok = await enablePush();
    actions.setPush({ on: ok });
    const done = again ? 'Klart. Notiserna är på igen.' : `Klart. Påminnelsen kommer kl. ${reminderTime}.`;
    showMessage(ok ? done : 'Notiserna kunde inte slås på. Försök igen under Profil, Notiser.');
    close();
  };
  const decline = () => {
    if (again) actions.setPush({ on: false });
    close();
  };
  return (
    <div className="app-height fixed inset-x-0 top-0 z-50 grid place-items-center overflow-y-auto bg-black/60 p-6">
      <div role="dialog" aria-modal="true" aria-label="Notiser" className="card w-full max-w-sm p-6 text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-accent/12 text-accent"><Bell size={28} strokeWidth={1.5} /></span>
        <h2 className="mt-4 text-xl font-extrabold">{again ? 'Slå på notiserna igen?' : 'Slå på notiser'}</h2>
        <p className="mt-1 text-sm text-muted">
          {again ? 'Telefonen stänger av dem när appen installeras på nytt. Dina val finns kvar.' : 'Du får en påminnelse om dagens pass inte är gjort, hejarop och veckans vinnare.'}
        </p>
        {!again && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-field py-1.5 pr-1.5 pl-4">
            <label htmlFor="ask-remind" className="text-sm font-semibold">Påminnelse kl.</label>
            <input id="ask-remind" type="time" value={reminderTime} onChange={(e) => e.target.value && actions.setReminderTime(e.target.value)}
              className="h-11 rounded-xl bg-card px-3 font-semibold" />
          </div>
        )}
        <button onClick={accept} disabled={working} className="mt-4 h-12 w-full rounded-2xl bg-accent font-semibold text-white disabled:opacity-50">Slå på notiser</button>
        <button data-back onClick={decline} className="mt-1 h-11 w-full text-sm font-semibold text-muted">Inte nu</button>
        <p className="mt-1 text-xs text-muted">Telefonen frågar en gång till. Tryck på Tillåt. Allt kan ändras under Profil, Notiser.</p>
      </div>
    </div>
  );
}
