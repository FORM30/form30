/* Dagens steg: skriv in, ändra eller radera. Samma under Träna och Schema. */
import { useRef, useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { actions } from '../state/store';
import { formatDate } from '../logic/date';
import { stepPoints } from '../logic/scoring';
import { needsAccount } from '../utils/viewing';
import { askConfirm, showMessage, showSaved } from './overlays';

interface Props {
  /** Utan dag går inget att skriva in, till exempel före start. */
  date?: string;
  /** Det som är sparat för dagen. */
  logged?: number;
  label?: string;
  focus?: boolean;
}

const field = 'h-12 min-w-0 flex-1 rounded-2xl bg-field px-4 font-semibold tabular-nums short:h-11';
const button = 'h-12 shrink-0 rounded-2xl px-5 font-semibold short:h-11';

export function StepsForm({ date, logged, label, focus = false }: Props) {
  const [value, setValue] = useState('');
  const [editing, setEditing] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  if (date && logged !== undefined && !editing) {
    const remove = async () => {
      const points = stepPoints(logged);
      const ok = await askConfirm({
        title: 'Radera stegen?',
        body: `${logged.toLocaleString('sv-SE')} steg den ${formatDate(date)} raderas${points ? `, och ${points} p dras av` : ''}. Du kan skriva in nya direkt.`,
        action: 'Radera',
      });
      if (!ok) return;
      actions.removeSteps(date);
      setValue('');
      showMessage('Stegen är raderade.');
    };
    const change = () => {
      setValue(String(logged));
      setEditing(true);
      // Hela talet markeras, så att det bara är att skriva det rätta.
      setTimeout(() => input.current?.select());
    };
    return (
      <div className="mt-3 flex gap-2 short:mt-2">
        <p className={`${field} flex items-center`}>{logged.toLocaleString('sv-SE')}</p>
        <button type="button" onClick={change} className={`${button} bg-field max-[359px]:px-4`}>Ändra</button>
        <button type="button" onClick={remove} aria-label="Radera stegen" className="grid size-12 shrink-0 place-items-center rounded-2xl bg-field text-muted short:size-11">
          <Trash2 size={18} strokeWidth={1.75} />
        </button>
      </div>
    );
  }

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!date || value === '' || needsAccount()) return;
    setEditing(false);
    input.current?.blur();
    if (Number(value) === logged) return;
    actions.saveSteps(date, Number(value));
    showSaved();
  };
  return (
    <form onSubmit={save} className="mt-3 flex gap-2 short:mt-2">
      <input ref={input} id="steps" aria-label={label} inputMode="numeric" pattern="[0-9]*" autoComplete="off" enterKeyHint="done" autoFocus={focus || editing}
        placeholder="Ange antal steg" value={value} disabled={!date}
        onChange={(e) => setValue(e.target.value.replace(/\D/g, '').slice(0, 6))} className={`${field} disabled:opacity-50`} />
      <button type="submit" disabled={!date || value === ''} className={`${button} bg-ink text-bg disabled:opacity-35`}>Spara</button>
    </form>
  );
}
