import { Lock } from 'lucide-react';
import { LEVELS, levelOf, MEDALS, TONES, type Medal } from '../data/medals';
import type { Stats } from '../logic/stats';
import { nearest } from '../logic/today';
import { showInfo } from './overlays';

export function Badge({ medal, level, size = 72 }: { medal: Medal; level: number; size?: number }) {
  const Icon = medal.icon;
  const tone = TONES[level - 1];
  return (
    <span className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 72 72" aria-hidden className="absolute inset-0">
        <circle cx="36" cy="36" r="33" fill={tone?.[0] ?? 'var(--field)'} stroke={tone?.[1] ?? 'var(--line)'} strokeWidth="2.5" />
        <circle cx="36" cy="36" r="27" fill="none" stroke={tone?.[1] ?? 'var(--line)'} strokeWidth="1.25" strokeDasharray={tone ? undefined : '3 4'} />
      </svg>
      <Icon size={size * 0.36} strokeWidth={1.6} className="relative" style={{ color: tone?.[2] ?? 'var(--muted)' }} />
    </span>
  );
}

const number = (n: number) => n.toLocaleString('sv-SE');

/** Det som räknas, där siffran inte talar för sig själv. */
const COUNTED: Record<string, [one: string, more: string]> = {
  streak: ['dag', 'dagar'], pass: ['pass', 'pass'], stegdag: ['steg', 'steg'], stegvecka: ['steg', 'steg'], planka: ['sekund', 'sekunder'],
};
const toNext = (id: string, left: number, level: number) =>
  `${number(left)}${COUNTED[id] ? ` ${COUNTED[id][left === 1 ? 0 : 1]}` : ''} till ${LEVELS[level].toLowerCase()}`;

/** De två utmärkelser som är närmast nästa valör. */
function Nearest({ stats }: { stats: Stats }) {
  const list = nearest(stats).slice(0, 2);
  if (list.length === 0) return null;
  return (
    <section aria-label="Närmast nästa valör" className="card divide-y divide-line px-4 wide:[column-span:all]">
      {list.map(({ medal, level, left, share }) => (
        <div key={medal.id} className="flex items-center gap-3 py-3">
          <Badge medal={medal} level={level} size={46} />
          <div className="min-w-0 flex-1">
            <p className="flex items-baseline justify-between gap-2">
              <span className="truncate text-sm font-bold">{medal.name}</span>
              <span className="shrink-0 text-xs text-muted tabular-nums">{toNext(medal.id, left, level)}</span>
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-field">
              <div className="h-full rounded-full bg-accent" style={{ width: `${share * 100}%` }} />
            </div>
          </div>
        </div>
      ))}
    </section>
  );
}

export function MedalGrid({ stats }: { stats: Stats }) {
  const total = MEDALS.reduce((sum, m) => sum + m.levels.length, 0);
  const earned = MEDALS.reduce((sum, m) => sum + levelOf(m, stats), 0);
  return (
    <>
      <Nearest stats={stats} />
      <p className="text-sm text-muted wide:[column-span:all]"><b className="text-ink">{earned}</b> av {total} valörer. Tryck på en utmärkelse för att se kraven.</p>
      <ul className="grid grid-cols-3 gap-2 wide:grid-cols-6 wide:[column-span:all]">
        {MEDALS.map((medal) => {
          const level = levelOf(medal, stats);
          const value = medal.value(stats);
          const next = medal.levels[level];
          return (
            <li key={medal.id}>
              <button className="card flex h-full w-full flex-col items-center px-1.5 pt-3 pb-2.5 text-center"
                onClick={() => showInfo(medal.name, medal.levels.map((l, i) =>
                  `${LEVELS[i]}: ${number(l)} ${medal.unit}${i < level ? ' · Uppnådd' : ''}`))}>
                <Badge medal={medal} level={level} size={64} />
                <span className="mt-2 text-[13px] leading-tight font-semibold">{medal.name}</span>
                <span className="mt-0.5 flex items-center gap-1 text-[11px] text-muted tabular-nums">
                  {level === 0 && <Lock size={10} strokeWidth={2} />}
                  {next ? `${number(Math.min(value, next))} / ${number(next)}` : LEVELS[level - 1]}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** Visas en gång när nya valörer har uppnåtts. */
export function NewMedals({ ids, onClose }: { ids: string[]; onClose(): void }) {
  // Bara den högsta nya valören per utmärkelse.
  const best = new Map(ids.map((id) => id.split(':')).map(([id, level]) => [id, Number(level)]));
  const list = MEDALS.filter((m) => best.has(m.id));
  return (
    <div className="app-height fixed inset-x-0 top-0 z-50 grid place-items-center bg-black/60 p-6">
      <div role="dialog" aria-modal="true" aria-label="Ny utmärkelse" className="card flex max-h-full w-full max-w-sm flex-col p-6 supports-[height:1dvh]:max-h-[calc(100dvh-48px)] text-center">
        <h2 className="text-xl font-extrabold">{list.length === 1 ? 'Ny utmärkelse' : `${list.length} nya utmärkelser`}</h2>
        <ul className="mt-5 grid min-h-0 flex-1 grid-cols-[repeat(auto-fit,minmax(96px,1fr))] gap-4 overflow-y-auto">
          {list.map((medal) => {
            const level = best.get(medal.id)!;
            return (
              <li key={medal.id} className="flex flex-col items-center">
                <Badge medal={medal} level={level} size={list.length === 1 ? 112 : 80} />
                <p className="mt-2 text-sm leading-tight font-bold">{medal.name}</p>
                <p className="text-xs text-muted">{LEVELS[level - 1]}</p>
              </li>
            );
          })}
        </ul>
        <button data-back onClick={onClose} className="mt-6 h-12 w-full shrink-0 rounded-2xl bg-accent font-semibold text-white">Stäng</button>
      </div>
    </div>
  );
}
