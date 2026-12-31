/* De 30 dagarna: en länk per dag som fylls i. Som rad under Träna, och som ring när ett pass är klart och under Utveckling. */
import { useEffect, useState, type ReactNode } from 'react';
import type { Link } from '../logic/today';

const LINE: Record<Link, string> = {
  klar: 'bg-green-500', sjuk: 'bg-amber-400', idag: 'bg-accent', kan: 'bg-green-500/35', missad: 'bg-ink/25', kvar: 'bg-ink/10',
};
const RING: Record<Link, string> = {
  klar: 'stroke-green-500', sjuk: 'stroke-amber-400', idag: 'stroke-accent', kan: 'stroke-green-500/35', missad: 'stroke-current/30', kvar: 'stroke-current/10',
};
const label = (links: Link[]) => `${links.filter((l) => l === 'klar').length} av ${links.length} dagar genomförda`;

/** Veckorna hålls isär med ett lite större mellanrum. På de lägsta skärmarna får raden inte plats utan rullning. */
export function DayLine({ links }: { links: Link[] }) {
  return (
    <div role="img" aria-label={label(links)} className="mt-2.5 flex h-2 gap-[3px] short:mt-2 short:h-1.5 [@media(max-height:660px)]:hidden">
      {links.map((link, i) => (
        <span key={i} className={`flex-1 rounded-[2.5px] transition-colors duration-700 ${LINE[link]} ${i > 0 && i % 7 === 0 ? 'ml-[3px]' : ''}`} />
      ))}
    </div>
  );
}

const RADIUS = 89;
const point = (degrees: number) => {
  const at = ((degrees - 90) * Math.PI) / 180;
  return `${(100 + RADIUS * Math.cos(at)).toFixed(2)} ${(100 + RADIUS * Math.sin(at)).toFixed(2)}`;
};

/** fresh är länken som just har fyllts i. Den kommer sist, efter de andra. */
export function DayRing({ links, fresh, children, className }: { links: Link[]; fresh?: number; children: ReactNode; className: string }) {
  const step = 360 / links.length;
  return (
    <div className={`relative grid shrink-0 place-items-center ${className}`}>
      <svg viewBox="0 0 200 200" role="img" aria-label={label(links)} fill="none" strokeWidth={9} strokeLinecap="round" className="absolute inset-0 overflow-visible">
        {links.map((link, i) => {
          const from = (i + 0.5) * step;
          const path = `M ${point(from - 1.7)} A ${RADIUS} ${RADIUS} 0 0 1 ${point(from + 1.7)}`;
          return (
            <g key={i}>
              {i === fresh && <path d={path} className={RING.kvar} />}
              <path d={path} className={`${RING[link]} ${i === fresh ? 'link-new' : ''}`} />
            </g>
          );
        })}
      </svg>
      <div className="text-center leading-none">{children}</div>
    </div>
  );
}

/** Siffran i ringen byts när den nya länken är på plats. */
export function CountUp({ from, to }: { from: number; to: number }) {
  const [now, setNow] = useState(() => (matchMedia('(prefers-reduced-motion: reduce)').matches ? to : from));
  useEffect(() => {
    const id = setTimeout(() => setNow(to), 800);
    return () => clearTimeout(id);
  }, [to]);
  return <span key={now} className={`inline-block tabular-nums ${now === to && from !== to ? 'count-new' : ''}`}>{now}</span>;
}
