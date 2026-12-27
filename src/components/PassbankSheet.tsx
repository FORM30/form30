import { useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { actions, useAppData } from '../state/store';
import { PASSBANK_MAX } from '../logic/scoring';
import { getExtraWorkout, structureLabel } from '../logic/program';
import { formatDate, todayKey } from '../logic/date';
import { ACTIVITIES, passLabel, standardMinutes } from '../data/activities';
import type { ActivityOption } from '../types';
import { askConfirm, showSaved } from './overlays';
import { Sheet } from './Sheet';

const action = 'flex h-11 shrink-0 items-center gap-1.5 rounded-2xl px-3 text-sm font-semibold disabled:opacity-40';

export function PassbankSheet({ onClose, onOpenExtra }: { onClose(): void; onOpenExtra(): void }) {
  const data = useAppData();
  const full = data.passbank.length >= PASSBANK_MAX;
  // Aktiviteter som varken ligger i Passbanken eller har använts.
  const reserves = new Set([...data.passbank, ...Object.values(data.days).flatMap((d) => d.pass?.reserve ?? [])].map((p) => p.id));
  const logged = data.activities.filter((a) => !reserves.has(a.id)).reverse();
  const [name, setName] = useState('');
  const [minutes, setMinutes] = useState('');

  const remove = async (id: string) => {
    const ok = await askConfirm({ title: 'Radera passet?', body: 'Passet tas bort och räknas inte längre.', action: 'Radera' });
    if (ok) actions.removeReserve(id);
  };

  const removeOption = async (option: ActivityOption) => {
    const ok = await askConfirm({
      title: 'Ta bort alternativet?', body: `${option.name} ${option.minutes} min tas bort ur listan.`, action: 'Ta bort',
    });
    if (ok) actions.removeOption(option.id);
  };

  const add = (option: ActivityOption) => {
    actions.addReserve(data.mode, option);
    showSaved();
  };

  const create = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !Number(minutes)) return;
    actions.addOption(name, Number(minutes));
    setName('');
    setMinutes('');
    (document.activeElement as HTMLElement | null)?.blur();
    showSaved();
  };

  return (
    <Sheet title="Passbank & Extrapass" onClose={onClose}>
      <p className="mb-3 text-sm text-muted">
        <b className="text-ink">{data.passbank.length} / {PASSBANK_MAX}</b> reservpass. Ett reservpass ger 100 p när det används.
      </p>
      <ul className="space-y-2">
        {data.passbank.map((pass) => (
          <li key={pass.id} className="card flex items-center justify-between gap-3 p-3 pl-4">
            <div className="min-w-0">
              <p className="font-semibold">{passLabel(pass)}</p>
              <p className="text-xs text-muted">Sparat {formatDate(todayKey(new Date(pass.createdAt)))}</p>
            </div>
            <button onClick={() => remove(pass.id)} className={`${action} bg-red-600/10 text-red-600 dark:text-red-400`}>
              <Trash2 size={16} strokeWidth={1.75} /> Radera
            </button>
          </li>
        ))}
        {data.passbank.length === 0 && <li className="card p-4 text-sm text-muted">Inga sparade pass.</li>}
      </ul>

      <h3 className="mt-5 font-bold">Lägg till pass</h3>
      <p className="mt-0.5 mb-2 text-xs text-muted">
        {full ? 'Passbanken är full. Nya aktiviteter loggas och räknas i statistik och utmärkelser, men ger inget reservpass.' : 'Lägg till en aktivitet när du har genomfört den.'}
      </p>
      <ul className="card divide-y divide-line">
        <li className="flex items-center justify-between gap-3 p-3 pl-4">
          <div className="min-w-0">
            <p className="font-semibold">Extra pass Standard {standardMinutes(data.mode)} min</p>
            <p className="text-xs text-muted">{structureLabel(getExtraWorkout(data.mode))}</p>
          </div>
          <button onClick={onOpenExtra} disabled={full} className={`${action} bg-accent text-white`}>Öppna</button>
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
            <button onClick={() => add(option)} className={`${action} bg-field`}>
              <Plus size={16} strokeWidth={2} /> {full ? 'Logga' : 'Lägg till'}
            </button>
          </li>
        ))}
      </ul>

      {logged.length > 0 && (
        <>
          <h3 className="mt-5 mb-2 font-bold">Loggade utan reservpass</h3>
          <ul className="card divide-y divide-line">
            {logged.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 py-1.5 pr-2 pl-4 text-sm">
                <span><b>{a.name} {a.minutes} min</b> <span className="text-muted">· {formatDate(a.date)}</span></span>
                <button aria-label={`Radera ${a.name}`} onClick={() => remove(a.id)} className="grid size-11 shrink-0 place-items-center text-muted">
                  <Trash2 size={16} strokeWidth={1.75} />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <form onSubmit={create} className="card mt-3 p-4">
        <h4 className="text-sm font-bold">Eget alternativ</h4>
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
    </Sheet>
  );
}
