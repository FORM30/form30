/* Linjediagram för ett mått i taget. Avläsning sker genom att peka eller dra. */
import { useState, type PointerEvent } from 'react';
import { diffDays, formatDate, formatMonth, addDays } from '../logic/date';
import { scale, type BodyPoint } from '../logic/body';

const W = 340;
const H = 190;
const PLOT = { left: 34, right: 328, top: 12, bottom: 160 };

interface Props {
  points: BodyPoint[];
  from: string;
  to: string;
  unit: string;
  goal?: number;
  label: string;
}

export function BodyChart({ points, from, to, unit, goal, label }: Props) {
  const [picked, setPicked] = useState<string | null>(null);
  const active = points.find((p) => p.date === picked) ?? points[points.length - 1];
  const ticks = scale([...points.map((p) => p.value), ...(goal ? [goal] : [])]);
  const [low, high] = [ticks[0], ticks[ticks.length - 1]];
  const days = Math.max(1, diffDays(from, to));
  const x = (date: string) => PLOT.left + 8 + (diffDays(from, date) / days) * (PLOT.right - PLOT.left - 8);
  const y = (value: number) => PLOT.bottom - ((value - low) / (high - low)) * (PLOT.bottom - PLOT.top);
  const format = (n: number) => n.toLocaleString('sv-SE', { maximumFractionDigits: 1 });
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(p.value).toFixed(1)}`).join('');

  const pick = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const at = ((event.clientX - box.left) / box.width) * W;
    setPicked(points.reduce((best, p) => (Math.abs(x(p.date) - at) < Math.abs(x(best.date) - at) ? p : best)).date);
  };

  const marks = [0, 1, 2, 3].map((i) => addDays(from, Math.round((days * i) / 3)));

  return (
    <figure>
      <figcaption className="flex items-baseline justify-between">
        <span className="text-2xl font-extrabold tabular-nums">{format(active.value)} <span className="text-sm font-semibold text-muted">{unit}</span></span>
        <span className="text-xs text-muted">{formatDate(active.date)}</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label}: ${points.length} värden, senast ${format(points[points.length - 1].value)} ${unit}`}
        onPointerDown={pick} onPointerMove={pick} onPointerLeave={() => setPicked(null)} className="mt-2 block w-full touch-pan-y select-none">
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={PLOT.left} x2={PLOT.right} y1={y(tick)} y2={y(tick)} stroke="var(--line)" />
            <text x={PLOT.left - 6} y={y(tick) + 3.5} textAnchor="end" fontSize="10.5" fill="var(--muted)">{format(tick)}</text>
          </g>
        ))}
        {marks.map((date, i) => (
          <text key={date} x={x(date)} y={H - 10} textAnchor={i === 0 ? 'start' : i === 3 ? 'end' : 'middle'} fontSize="10.5" fill="var(--muted)">
            {days > 120 ? formatMonth(date, { month: 'short' }) : formatDate(date)}
          </text>
        ))}
        {goal && (
          <>
            <line x1={PLOT.left} x2={PLOT.right} y1={y(goal)} y2={y(goal)} stroke="var(--ink)" strokeWidth="1.5" strokeDasharray="4 4" />
            <text x={PLOT.left + 6} y={y(goal) - 5} fontSize="10.5" fontWeight="600" fill="var(--ink)">Mål {format(goal)} {unit}</text>
          </>
        )}
        {picked && <line x1={x(active.date)} x2={x(active.date)} y1={PLOT.top} y2={PLOT.bottom} stroke="var(--muted)" />}
        <path d={path} fill="none" stroke="var(--accent)" strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" />
        {points.length <= 14 && points.map((p) => <circle key={p.date} cx={x(p.date)} cy={y(p.value)} r="2.75" fill="var(--accent)" />)}
        <circle cx={x(active.date)} cy={y(active.value)} r="5" fill="var(--accent)" stroke="var(--card)" strokeWidth="2" />
      </svg>
    </figure>
  );
}
