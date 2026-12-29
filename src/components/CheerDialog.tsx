/* Visas när andra deltagare har hejat sedan appen senast öppnades. */
import { HandHeart } from 'lucide-react';

const list = new Intl.ListFormat('sv-SE', { type: 'conjunction' });

export function CheerDialog({ names, onClose }: { names: string[]; onClose(): void }) {
  return (
    <div className="app-height fixed inset-x-0 top-0 z-50 grid place-items-center overflow-y-auto bg-black/60 p-6">
      <div role="dialog" aria-modal="true" aria-label="Hejarop" className="card w-full max-w-sm p-6 text-center">
        <span className="mx-auto grid size-20 place-items-center rounded-full bg-accent/12 text-accent">
          <HandHeart size={36} strokeWidth={1.5} />
        </span>
        <h2 className="mt-4 text-xl font-extrabold">{list.format(names)} hejar på dig</h2>
        <p className="mt-1 text-sm text-muted">En missad dag är bara en dag. Nästa pass räknas.</p>
        <button data-back onClick={onClose} className="mt-6 h-12 w-full rounded-2xl bg-accent font-semibold text-white">Tack</button>
      </div>
    </div>
  );
}
