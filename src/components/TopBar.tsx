import { Flame } from 'lucide-react';
import { formatDate } from '../logic/date';
import { GROUP_START } from '../logic/program';

/** trial: provomgång före gruppens dag 1. lit: dagens pass är gjort eller dagen är en sjukdag, och då tänds lågan. group: läget i gruppen i dag. */
export function TopBar({ streak, trial, lit, group, onGroup }: {
  streak: number; trial: boolean; lit: boolean; group: { text: string; someone: boolean } | null; onGroup(): void;
}) {
  const line = 'mt-1.5 truncate text-xs text-muted max-[359px]:text-[10.5px]';
  return (
    <header className="flex items-center justify-between gap-2 pb-3 short:pb-2">
      <div className="min-w-0">
        <p className="text-[22px] leading-none font-extrabold tracking-tight">
          Fys<span className="text-accent">stark</span>
        </p>
        {trial || !group ? <p className={line}>{trial ? `Provperiod · Allt nollställs ${formatDate(GROUP_START)}` : '30 dagar · Kroppsvikt & Förbränning'}</p> : (
          <button onClick={onGroup} className={`${line} -mb-2 flex max-w-full items-center gap-1.5 pb-2`}>
            {group.someone && <span className="size-1.5 shrink-0 rounded-full bg-green-500" />}
            <span className="truncate">{group.text}</span>
          </button>
        )}
      </div>
      <p aria-label={`Streak: ${streak} ${streak === 1 ? 'dag' : 'dagar'}${lit ? '. Klart för i dag' : ''}`} className="card flex shrink-0 items-center gap-1 px-2.5 py-1.5 text-[13px] font-semibold tabular-nums">
        <Flame size={15} strokeWidth={1.75} className={`transition-colors duration-700 ${lit ? 'fill-accent text-accent' : 'text-muted'}`} />
        {streak} {streak === 1 ? 'dag' : 'dagar'}
      </p>
    </header>
  );
}
