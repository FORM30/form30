/* För- och efternamn för konton från tiden innan det fylldes i när kontot skapades. Kommer när appen öppnas, tills namnet är sparat. */
import { useState, type FormEvent } from 'react';
import { UserRound } from 'lucide-react';
import { checkFullName } from '../logic/account';
import { saveFullName } from '../sync/account';
import { showSaved } from './overlays';

export function FullNameDialog({ onClose }: { onClose(): void }) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  const save = async (event: FormEvent) => {
    event.preventDefault();
    const problem = checkFullName(name);
    if (problem) return setError(problem);
    setWorking(true);
    if (await saveFullName(name)) {
      showSaved();
      return onClose();
    }
    setWorking(false);
    setError('Namnet kunde inte sparas. Kontrollera uppkopplingen och försök igen.');
  };
  return (
    <div className="app-height fixed inset-x-0 top-0 z-50 grid place-items-center overflow-y-auto bg-black/60 p-6">
      <div role="dialog" aria-modal="true" aria-label="Vad heter du?" className="card w-full max-w-sm p-6 text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-accent/12 text-accent"><UserRound size={28} strokeWidth={1.5} /></span>
        <h2 className="mt-4 text-xl font-extrabold">Vad heter du?</h2>
        <p className="mt-1 text-sm text-muted">Övriga deltagare ser bara ditt användarnamn.</p>
        <form onSubmit={save}>
          <label className="mt-4 block text-left text-sm font-semibold">För- och efternamn
            <input name="fullname" autoComplete="name" autoCapitalize="words" autoCorrect="off" spellCheck={false} maxLength={60} value={name} aria-invalid={!!error}
              onChange={(e) => { setName(e.target.value); setError(''); }} className="mt-1 h-13 w-full rounded-2xl bg-field px-4" />
          </label>
          <p role="alert" className={`mt-2 text-left text-sm font-semibold text-red-600 dark:text-red-400 ${error ? '' : 'hidden'}`}>{error}</p>
          <button type="submit" disabled={working || !name.trim()} className="mt-4 h-12 w-full rounded-2xl bg-accent font-semibold text-white disabled:opacity-50">Spara</button>
          <button type="button" data-back onClick={onClose} className="mt-1 h-11 w-full text-sm font-semibold text-muted">Inte nu</button>
        </form>
      </div>
    </div>
  );
}
