import { Flame } from 'lucide-react';
import { formatDate } from '../logic/date';
import { GROUP_START } from '../logic/program';

/** trial: provomgång före gruppens dag 1. */
export function TopBar({ streak, trial }: { streak: number; trial: boolean }) {
  return (
    <header className="flex items-center justify-between gap-2 pb-3 short:pb-2">
      <div className="min-w-0">
        <p className="text-[22px] leading-none font-extrabold tracking-tight">
          Fys<span className="text-accent">stark</span>
        </p>
        <p className="mt-1.5 truncate text-xs text-muted max-[359px]:text-[10.5px]">{trial ? `Provperiod · Allt nollställs ${formatDate(GROUP_START)}` : '30 dagar · Kroppsvikt & Förbränning'}</p>
      </div>
      <p aria-label={`Streak: ${streak} ${streak === 1 ? 'dag' : 'dagar'}`} className="card flex shrink-0 items-center gap-1 px-2.5 py-1.5 text-[13px] font-semibold tabular-nums">
        <Flame size={15} strokeWidth={1.75} className="text-accent" />
        {streak} {streak === 1 ? 'dag' : 'dagar'}
      </p>
    </header>
  );
}
