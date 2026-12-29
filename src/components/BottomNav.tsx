import { CalendarDays, ChartColumn, Dumbbell, User, Users } from 'lucide-react';
import type { TabId } from '../types';

const TABS = [
  ['trana', 'Träna', Dumbbell],
  ['schema', 'Schema', CalendarDays],
  ['deltagare', 'Deltagare', Users],
  ['utveckling', 'Utveckling', ChartColumn],
  ['profil', 'Profil', User],
] as const;

/** dot: en prick på fliken där något väntar. */
export function BottomNav({ active, dot, onChange }: { active: TabId; dot?: TabId; onChange(tab: TabId): void }) {
  return (
    <nav className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom,0px)+10px)] z-30 mx-auto w-[calc(100%-20px)] max-w-[440px]">
      <ul className="grid grid-cols-5 rounded-[26px] bg-dark p-1.5 shadow-[0_10px_30px_rgba(0,0,0,0.25)]">
        {TABS.map(([id, label, Icon]) => (
          <li key={id}>
            <button
              onClick={() => onChange(id)}
              aria-current={active === id ? 'page' : undefined}
              className={`flex h-13 w-full flex-col items-center justify-center gap-1 rounded-[20px] text-[10.5px] font-medium max-[319px]:text-[9px] ${active === id ? 'bg-white/10 text-accent' : 'text-zinc-400'}`}
            >
              <span className="relative">
                <Icon size={20} strokeWidth={1.6} />
                {dot === id && <span role="img" aria-label="Ny feedback" className="absolute -top-0.5 -right-1 size-2.5 rounded-full border-2 border-dark bg-accent" />}
              </span>
              {label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
