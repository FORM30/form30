import { Lock } from 'lucide-react';
import { LEVELS, levelOf, MEDALS, POINT_MEDAL, TONES, type Medal } from '../data/medals';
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

/** Poängmedaljens sexkant. Utan text är den så liten att bara valörens färg behövs, som i topplistan. */
export function PointBadge({ level, size, text = true }: { level: number; size: number; text?: boolean }) {
  const reached = level > 0 ? TONES[level - 1] : null;
  return (
    <svg viewBox="0 0 100 100" aria-hidden style={{ width: size, height: size }} className="shrink-0">
      <path d="M50 4L90 27V73L50 96L10 73V27Z" fill={reached?.[0] ?? 'var(--field)'} stroke={reached?.[1] ?? 'var(--muted)'} strokeWidth={text ? 3 : 8} strokeLinejoin="round" />
      {text && reached && <path d="M50 13L82 31.5V68.5L50 87L18 68.5V31.5Z" fill="none" stroke={reached[1]} strokeWidth="1.4" strokeLinejoin="round" />}
      {text && reached && <text x="50" y="56.5" textAnchor="middle" fontSize="18" fontWeight="800" fill={reached[2]}>{number(POINT_MEDAL.levels[level - 1])}</text>}
    </svg>
  );
}
/** Valören som ännu inte är nådd: streckad kant och gränsen i grått. Ligger alltid på mörk botten. */
const Locked = ({ level, size }: { level: number; size: number }) => (
  <svg viewBox="0 0 100 100" aria-hidden style={{ width: size, height: size }} className="shrink-0">
    <path d="M50 4L90 27V73L50 96L10 73V27Z" fill="none" stroke="#71717a" strokeWidth="2.5" strokeDasharray="5 5" strokeLinejoin="round" />
    <text x="50" y="56.5" textAnchor="middle" fontSize="18" fontWeight="700" fill="#a1a1aa">{number(POINT_MEDAL.levels[level - 1])}</text>
  </svg>
);

function PointMedal({ stats }: { stats: Stats }) {
  const level = levelOf(POINT_MEDAL, stats);
  const points = POINT_MEDAL.value(stats);
  const next = POINT_MEDAL.levels[level];
  const from = POINT_MEDAL.levels[level - 1] ?? 0;
  return (
    <section aria-label="Poängmedalj" className="overflow-hidden rounded-3xl bg-dark text-white wide:[column-span:all]">
      <div className="flex items-center gap-4 p-5">
        {level > 0 ? <PointBadge level={level} size={88} /> : <Locked level={1} size={88} />}
        <div className="min-w-0 flex-1">
          <p className="text-sm text-zinc-400">Poängmedalj</p>
          <p className="text-2xl font-extrabold tracking-tight">{level > 0 ? LEVELS[level - 1] : 'Mot brons'}</p>
          {next ? (
            <>
              <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-white/15">
                <div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(0, Math.min(1, (points - from) / (next - from))) * 100}%` }} />
              </div>
              <p className="mt-2 text-sm font-semibold tabular-nums">{number(next - points)} p kvar till {LEVELS[level].toLowerCase()}</p>
            </>
          ) : <p className="mt-1 text-sm text-zinc-400 tabular-nums">{number(points)} p. Högsta valören.</p>}
        </div>
      </div>
      <ul className="grid grid-cols-4 border-t border-white/10 px-3 py-3.5 text-center">
        {LEVELS.map((name, i) => (
          <li key={name} aria-label={`${name}: ${number(POINT_MEDAL.levels[i])} poäng${i < level ? ', uppnådd' : ''}`} className={`flex flex-col items-center gap-1 text-xs font-semibold ${i < level ? '' : 'text-zinc-400'}`}>
            {i < level ? <PointBadge level={i + 1} size={48} /> : <Locked level={i + 1} size={48} />}{name}
          </li>
        ))}
      </ul>
    </section>
  );
}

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
      <PointMedal stats={stats} />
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

/** Hela skärmen när en ny poängmedalj är nådd. */
export function NewPointMedal({ ids, onClose }: { ids: string[]; onClose(): void }) {
  const level = Math.max(...ids.map((id) => Number(id.split(':')[1])));
  return (
    <div role="dialog" aria-modal="true" aria-label={`Poängmedalj i ${LEVELS[level - 1].toLowerCase()}`}
      className="app-height fixed inset-x-0 top-0 z-50 flex flex-col items-center justify-center overflow-y-auto bg-dark px-6 py-8 text-center text-white">
      <PointBadge level={level} size={220} />
      <h2 className="mt-5 text-4xl font-extrabold tracking-tight">{LEVELS[level - 1]}</h2>
      <p className="mt-1.5 text-lg text-zinc-300">Du har samlat {number(POINT_MEDAL.levels[level - 1])} poäng.</p>
      <p className="mt-1 text-sm text-zinc-400">Medaljen syns vid ditt namn i topplistan.</p>
      <button data-back onClick={onClose} className="mt-9 h-13 w-full max-w-sm shrink-0 rounded-2xl bg-accent font-semibold text-white">Fortsätt</button>
    </div>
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
