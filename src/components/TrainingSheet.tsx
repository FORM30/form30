/* Extra träning: ett Extra pass eller en egen aktivitet. Räknas i statistik och utmärkelser men ger inga poäng. */
import { useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { ACTIVITIES, EXTRA_NAME, standardMinutes } from '../data/activities';
import { formatDate, todayKey } from '../logic/date';
import { getExtraWorkout, structureLabel } from '../logic/program';
import { extraSessions, locate } from '../logic/stats';
import { actions, useAppData } from '../state/store';
import type { ActivityOption, LoggedActivity } from '../types';
import { needsAccount } from '../utils/viewing';
import { askConfirm, showSaved } from './overlays';
import { Sheet } from './Sheet';

const action = 'flex h-11 shrink-0 items-center gap-1.5 rounded-2xl px-3 text-sm font-semibold';

export function TrainingSheet({ onClose, onOpenExtra }: { onClose(): void; onOpenExtra(): void }) {
  const data = useAppData();
  const today = locate(data, todayKey());
  // Det som täckte en dag under tiden med Passbank hör till den dagen och raderas där.
  const used = new Set(Object.values(data.days).map((d) => d.pass?.reserve?.id));
  const logged = extraSessions(data).filter((s) => !used.has(s.id)).reverse();
  const [name, setName] = useState('');
  const [minutes, setMinutes] = useState('');

  const remove = async (item: LoggedActivity) => {
    const ok = await askConfirm({ title: 'Radera träningen?', body: `${item.name} ${item.minutes} min, ${formatDate(item.date)}, tas bort.`, action: 'Radera' });
    if (ok) actions.removeActivity(item.id);
  };

  const removeOption = async (option: ActivityOption) => {
    const ok = await askConfirm({
      title: 'Ta bort alternativet?', body: `${option.name} ${option.minutes} min tas bort ur listan.`, action: 'Ta bort',
    });
    if (ok) actions.removeOption(option.id);
  };

  const add = (option: ActivityOption) => {
    if (needsAccount()) return;
    actions.addActivity(option);
    showSaved();
  };

  const create = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !Number(minutes) || needsAccount()) return;
    actions.addOption(name, Number(minutes));
    setName('');
    setMinutes('');
    (document.activeElement as HTMLElement | null)?.blur();
    showSaved();
  };

  return (
    <Sheet title="Extra träning" onClose={onClose}>
      <p className="mb-3 text-sm text-muted">Räknas i statistik och utmärkelser, men ger inga poäng.</p>
      <ul className="card divide-y divide-line">
        <li className="flex items-center justify-between gap-3 p-3 pl-4">
          <div className="min-w-0">
            <p className="font-semibold">{EXTRA_NAME} {standardMinutes(data.mode)} min</p>
            <p className="text-xs text-muted">{structureLabel(getExtraWorkout(data.mode, today.day, today.season))}</p>
          </div>
          <button onClick={onOpenExtra} className={`${action} bg-accent text-white`}>Öppna</button>
        </li>
        {[...ACTIVITIES, ...data.options].map((option) => (
          <li key={option.id} className="flex items-center justify-between gap-2 p-3 pl-4">
            <p className="min-w-0 flex-1 font-semibold">{option.name} {option.minutes} min</p>
            {data.options.includes(option) && (
              <button aria-label={`Ta bort alternativet ${option.name}`} onClick={() => removeOption(option)}
                className="grid size-11 shrink-0 place-items-center rounded-2xl text-muted">
                <Trash2 size={16} strokeWidth={1.75} />
              </button>
            )}
            <button onClick={() => add(option)} className={`${action} bg-field`}><Plus size={16} strokeWidth={2} /> Logga</button>
          </li>
        ))}
      </ul>

      <form onSubmit={create} className="card mt-3 p-4">
        <h3 className="text-sm font-bold">Eget alternativ</h3>
        <div className="mt-2 flex gap-2">
          <input aria-label="Aktivitet" placeholder="Aktivitet" value={name} maxLength={30}
            onChange={(e) => setName(e.target.value)} className="h-12 min-w-0 flex-1 rounded-2xl bg-field px-4" />
          <input aria-label="Minuter" placeholder="Min" inputMode="numeric" pattern="[0-9]*" value={minutes}
            onChange={(e) => setMinutes(e.target.value.replace(/\D/g, '').slice(0, 3))}
            className="h-12 w-20 rounded-2xl bg-field px-3 text-center tabular-nums" />
        </div>
        <button type="submit" disabled={!name.trim() || !Number(minutes)}
          className="mt-2 h-12 w-full rounded-2xl bg-ink font-semibold text-bg disabled:opacity-35">
          Spara alternativ
        </button>
      </form>

      {logged.length > 0 && (
        <>
          <h3 className="mt-5 mb-2 font-bold">Loggat</h3>
          <ul className="card divide-y divide-line">
            {logged.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 py-1.5 pr-2 pl-4 text-sm">
                <span><b>{a.name} {a.minutes} min</b> <span className="text-muted">· {formatDate(a.date)}</span></span>
                <button aria-label={`Radera ${a.name}`} onClick={() => remove(a)} className="grid size-11 shrink-0 place-items-center text-muted">
                  <Trash2 size={16} strokeWidth={1.75} />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Sheet>
  );
}
