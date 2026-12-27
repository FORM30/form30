import type { ReactNode } from 'react';
import { X } from 'lucide-react';

/** Helskärmsvy ovanpå flikarna. */
export function Sheet({ title, onClose, footer, children }: { title: string; onClose(): void; footer?: ReactNode; children: ReactNode }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="app-height fixed inset-x-0 top-0 z-40 flex flex-col bg-bg">
      <div className="safe-top mx-auto flex w-full max-w-[460px] items-center justify-between gap-3 px-4 pb-3">
        <h2 className="text-xl font-bold tracking-tight">{title}</h2>
        <button aria-label="Stäng" onClick={onClose} className="card grid size-11 shrink-0 place-items-center">
          <X size={20} strokeWidth={1.75} />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto overscroll-contain px-4">
        <div className={`${footer ? 'pb-4' : 'safe-bottom'} mx-auto w-full max-w-[460px]`}>{children}</div>
      </div>
      {footer && (
        <div className="safe-bottom border-t border-line px-4 pt-3">
          <div className="mx-auto w-full max-w-[460px]">{footer}</div>
        </div>
      )}
    </div>
  );
}
