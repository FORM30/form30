import { Flame } from 'lucide-react';

export function TopBar({ streak }: { streak: number }) {
  return (
    <header className="flex items-center justify-between gap-2 pb-3 short:pb-2">
      <div className="min-w-0">
        <p className="text-[22px] leading-none font-extrabold tracking-tight">
          Fys<span className="text-accent">stark</span>
        </p>
        <p className="mt-1.5 truncate text-xs text-muted max-[359px]:text-[10.5px]">30 dagar · Kroppsvikt &amp; Förbränning</p>
      </div>
      <p aria-label={`Streak: ${streak} ${streak === 1 ? 'dag' : 'dagar'}`} className="card flex shrink-0 items-center gap-1 px-2.5 py-1.5 text-[13px] font-semibold tabular-nums">
        <Flame size={15} strokeWidth={1.75} className="text-accent" />
        {streak} {streak === 1 ? 'dag' : 'dagar'}
      </p>
    </header>
  );
}
