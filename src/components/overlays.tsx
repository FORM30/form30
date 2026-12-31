/* Spara-bekräftelse, bekräftelsedialog och korta meddelanden. */
import { useSyncExternalStore } from 'react';
import { Check, LoaderCircle } from 'lucide-react';
import { together } from '../utils/text';

interface ConfirmRequest {
  title: string;
  body: string;
  action: string;
  /** Inget raderas, så knappen är inte röd. */
  calm?: boolean;
  resolve(ok: boolean): void;
}

interface InfoText {
  title: string;
  lines: readonly string[];
}

interface State {
  save: 'idle' | 'saving' | 'saved';
  confirm: ConfirmRequest | null;
  message: string;
  info: InfoText | null;
}

let state: State = { save: 'idle', confirm: null, message: '', info: null };
const listeners = new Set<() => void>();
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};

let saveTimers: ReturnType<typeof setTimeout>[] = [];
export function showSaved() {
  saveTimers.forEach(clearTimeout);
  set({ save: 'saving' });
  saveTimers = [
    setTimeout(() => set({ save: 'saved' }), 500),
    setTimeout(() => set({ save: 'idle' }), 1400),
  ];
}

let messageTimer: ReturnType<typeof setTimeout>;
export function showMessage(message: string) {
  clearTimeout(messageTimer);
  set({ message });
  messageTimer = setTimeout(() => set({ message: '' }), 3500);
}

/** Kort förklaring som stängs med ett tryck. */
export const showInfo = (title: string, lines: readonly string[]) => set({ info: { title, lines } });

export const askConfirm = (request: Omit<ConfirmRequest, 'resolve'>) =>
  new Promise<boolean>((resolve) => set({ confirm: { ...request, resolve } }));

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** Sant medan "Sparas..." och "Sparat!" visas. Andra rutor väntar så länge. */
export const useSaving = () => useSyncExternalStore(subscribe, () => state.save !== 'idle');

/** Sant medan en kort förklaring visas, till exempel om nystarten. */
export const useInfoOpen = () => useSyncExternalStore(subscribe, () => state.info !== null);

export function Overlays() {
  const { save, confirm, message, info } = useSyncExternalStore(subscribe, () => state);
  const answer = (ok: boolean) => {
    confirm?.resolve(ok);
    set({ confirm: null });
  };

  return (
    <>
      {confirm && (
        <div className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-black/55 p-6">
          <div role="alertdialog" aria-modal="true" aria-label={confirm.title} className="card w-full max-w-sm p-5">
            <h2 className="text-lg font-bold">{confirm.title}</h2>
            <p className="mt-1 text-sm text-muted">{confirm.body}</p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button data-back className="h-12 rounded-2xl bg-field font-semibold" onClick={() => answer(false)}>Tillbaka</button>
              <button className={`h-12 rounded-2xl font-semibold text-white ${confirm.calm ? 'bg-accent' : 'bg-red-600'}`} onClick={() => answer(true)}>{confirm.action}</button>
            </div>
          </div>
        </div>
      )}
      {info && (
        <div className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-black/55 p-6" onClick={() => set({ info: null })}>
          <div role="dialog" aria-modal="true" aria-label={info.title} className="card w-full max-w-sm p-5">
            <h2 className="text-lg font-bold">{info.title}</h2>
            <div className="mt-2 space-y-1.5 text-sm">{info.lines.map((line) => <p key={line}>{together(line)}</p>)}</div>
            <button data-back className="mt-5 h-12 w-full rounded-2xl bg-field font-semibold">Stäng</button>
          </div>
        </div>
      )}
      <div aria-live="polite">
        {save !== 'idle' && (
          <div className="pointer-events-none fixed inset-0 z-[80] grid place-items-center">
            <div className="flex min-w-40 flex-col items-center gap-3 rounded-3xl bg-zinc-900/95 px-8 py-6 text-white shadow-2xl">
              {save === 'saving'
                ? <LoaderCircle size={34} strokeWidth={1.75} className="animate-spin text-zinc-300" />
                : <span className="grid size-[34px] place-items-center rounded-full bg-green-500"><Check size={22} strokeWidth={2.5} /></span>}
              <p className="font-semibold">{save === 'saving' ? 'Sparas...' : 'Sparat!'}</p>
            </div>
          </div>
        )}
        {message && (
          <p className="fixed inset-x-4 bottom-28 z-[75] mx-auto max-w-sm rounded-2xl bg-zinc-900 px-4 py-3 text-center text-sm text-white shadow-xl">
            {message}
          </p>
        )}
      </div>
    </>
  );
}
