import type { ReactNode } from 'react';
import { X } from 'lucide-react';

/** Helskärmsvy ovanpå flikarna. top ligger kvar under rubriken när innehållet rullas. */
export function Sheet({ title, eyebrow, onClose, top, children }: { title: string; eyebrow?: string; onClose(): void; top?: ReactNode; children: ReactNode }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="app-height fixed inset-x-0 top-0 z-40 flex flex-col bg-bg">
      <div className="safe-top mx-auto flex w-full max-w-[492px] items-center justify-between gap-3 px-4 pb-3">
        <div className="min-w-0">
          {eyebrow && <p className="text-[13px] leading-tight font-bold text-accent-text">{eyebrow}</p>}
          <h2 className="text-xl font-bold tracking-tight">{title}</h2>
        </div>
        <button data-back aria-label="Stäng" onClick={onClose} className="card grid size-11 shrink-0 place-items-center">
          <X size={20} strokeWidth={1.75} />
        </button>
      </div>
      {top && <div className="px-4 pb-2"><div className="mx-auto w-full max-w-[460px]">{top}</div></div>}
      <div className="flex-1 overflow-y-auto overscroll-contain px-4">
        <div className="safe-bottom mx-auto w-full max-w-[460px]">{children}</div>
      </div>
    </div>
  );
}
