/* Frivillig logg för vikt och midjemått. Sparas bara på enheten. */
import { useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Lock, Trash2 } from 'lucide-react';
import type { AppData } from '../types';
import type { Nav } from '../nav';
import { actions } from '../state/store';
import { addDays, formatDate, todayKey } from '../logic/date';
import { bodySeries, inRange, LIMITS, parseNumber, type BodyMetric } from '../logic/body';
import { needsAccount } from '../utils/viewing';
import { BodyChart } from './BodyChart';
import { InfoButton } from './InfoButton';
import { askConfirm, showMessage, showSaved } from './overlays';

const METRICS: [BodyMetric, string, string][] = [['vikt', 'Vikt', 'kg'], ['midja', 'Midja', 'cm'], ['bmi', 'BMI', '']];
const PERIODS: [string, number][] = [['4 veckor', 28], ['3 månader', 91], ['1 år', 365]];
const format = (n: number) => n.toLocaleString('sv-SE', { maximumFractionDigits: 1 });
const field = 'mt-1 h-12 w-full min-w-0 rounded-2xl bg-field px-3 font-semibold tabular-nums';

function Tabs<T extends string | number>({ label, items, active, onChange }: {
  label: string; items: [T, string][]; active: NoInfer<T>; onChange(v: NoInfer<T>): void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid gap-1 rounded-2xl bg-field p-1" style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}>
      {items.map(([id, text]) => (
        <button key={id} role="radio" aria-checked={id === active} onClick={() => onChange(id)}
          className={`h-10 rounded-xl text-[13px] font-semibold ${id === active ? 'bg-card shadow-sm dark:bg-white/14' : 'text-muted'}`}>{text}</button>
      ))}
    </div>
  );
}

export function BodyLog({ data, nav }: { data: AppData; nav: Nav }) {
  const today = todayKey();
  const [metric, setMetric] = useState<BodyMetric>('vikt');
  const [period, setPeriod] = useState(28);
  const [date, setDate] = useState(today);
  const [weight, setWeight] = useState('');
  const [waist, setWaist] = useState('');
  const [all, setAll] = useState(false);

  const [, label, unit] = METRICS.find(([id]) => id === metric)!;
  const series = bodySeries(data, metric);
  const start = addDays(today, -period);
  const visible = series.filter((p) => p.date >= start && p.date <= today);
  // Diagrammet börjar vid första värdet när loggen är kortare än perioden.
  const from = series.length && series[0].date > start ? [series[0].date, addDays(today, -7)].sort()[0] : start;

  const latest = (id: BodyMetric) => bodySeries(data, id).at(-1)?.value;
  const change = visible.length > 1 ? visible[visible.length - 1].value - visible[0].value : null;
  const facts: [string, string][] = [
    ['Vikt', latest('vikt') !== undefined ? `${format(latest('vikt')!)} kg` : '–'],
    ['BMI', latest('bmi') !== undefined ? format(latest('bmi')!) : '–'],
    ['Midja', latest('midja') !== undefined ? `${format(latest('midja')!)} cm` : '–'],
  ];

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (needsAccount()) return;
    const [w, m] = [parseNumber(weight), parseNumber(waist)];
    if (weight && (w === null || !inRange(w, LIMITS.weight))) return showMessage(`Ange en vikt mellan ${LIMITS.weight[0]} och ${LIMITS.weight[1]} kg.`);
    if (waist && (m === null || !inRange(m, LIMITS.waist))) return showMessage(`Ange ett midjemått mellan ${LIMITS.waist[0]} och ${LIMITS.waist[1]} cm.`);
    if ((w === null && m === null) || !date || date > today) return;
    actions.saveBody(date, { ...(w !== null && { weight: w }), ...(m !== null && { waist: m }) });
    setWeight('');
    setWaist('');
    setDate(today);
    (document.activeElement as HTMLElement | null)?.blur();
    showSaved();
  };

  const remove = async (day: string) => {
    if (needsAccount()) return;
    if (await askConfirm({ title: 'Radera värdena?', body: `Loggningen den ${formatDate(day)} tas bort.`, action: 'Radera' })) actions.removeBody(day);
  };

  const dates = Object.keys(data.body).sort().reverse();
  const listed = all ? dates : dates.slice(0, 4);

  return (
    <section aria-label="Vikt och midjemått" className="card p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">Vikt och midjemått</h2>
        <InfoButton topic="kropp" />
      </div>
      <p className="mt-0.5 mb-3 flex items-center gap-1 text-xs text-muted">
        <Lock size={12} strokeWidth={1.75} /> Frivilligt och privat. Visas bara för dig.
      </p>

      {dates.length > 0 && (
        <>
          <Tabs label="Mått" items={METRICS.map(([id, text]): [BodyMetric, string] => [id, text])} active={metric} onChange={setMetric} />
          <div className="mt-4">
            {metric === 'bmi' && !data.height ? (
              <div className="rounded-2xl bg-field p-4 text-center text-sm">
                <p>Ange din längd under Profil för att se BMI.</p>
                <button onClick={() => nav.goTo('profil')} className="mt-3 h-11 rounded-2xl bg-ink px-5 font-semibold text-bg">Öppna Profil</button>
              </div>
            ) : visible.length > 0 ? (
              <BodyChart key={`${metric}${period}`} points={visible} from={from} to={today} unit={unit} label={label}
                goal={metric === 'vikt' && data.goalWeight ? data.goalWeight : undefined} />
            ) : <p className="rounded-2xl bg-field p-4 text-center text-sm text-muted">Inga värden under perioden.</p>}
          </div>
          {change !== null && !(metric === 'bmi' && !data.height) && (
            <p className="mb-3 text-xs text-muted tabular-nums">
              Förändring under perioden: <b className="text-ink">{change > 0 ? '+' : change < 0 ? '−' : ''}{format(Math.abs(change))} {unit}</b>
            </p>
          )}
          <Tabs label="Period" items={PERIODS.map(([text, days]): [number, string] => [days, text])} active={period} onChange={setPeriod} />
          <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-4">
            {facts.map(([name, value]) => (
              <div key={name} className="flex flex-col-reverse justify-end">
                <dt className="text-[11px] text-muted">{name}, senast</dt>
                <dd className="font-extrabold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}

      <form onSubmit={save} className={dates.length > 0 ? 'mt-4 border-t border-line pt-4' : ''}>
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-bold">Logga</h3>
          <p className="text-xs text-muted">{dates.length > 0 ? `Senast ${formatDate(dates[0])}` : 'När du vill'}</p>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <label className="text-xs text-muted">Vikt (kg)
            <input inputMode="decimal" autoComplete="off" value={weight} onChange={(e) => setWeight(e.target.value.replace(/[^\d.,]/g, '').slice(0, 5))} className={`${field} text-ink`} />
          </label>
          <label className="text-xs text-muted">Midja (cm)
            <input inputMode="decimal" autoComplete="off" value={waist} onChange={(e) => setWaist(e.target.value.replace(/[^\d.,]/g, '').slice(0, 5))} className={`${field} text-ink`} />
          </label>
        </div>
        <div className="mt-2 flex items-end gap-2">
          <label className="min-w-0 flex-1 text-xs text-muted">Datum
            <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value || today)} className={`${field} text-ink`} />
          </label>
          <button type="submit" disabled={!weight && !waist} className="h-12 rounded-2xl bg-ink px-6 font-semibold text-bg disabled:opacity-35">Spara</button>
        </div>
      </form>

      {listed.length > 0 && (
        <ul className="mt-4 divide-y divide-line border-t border-line">
          {listed.map((day) => {
            const { weight: w, waist: m } = data.body[day];
            const before = dates.find((d) => d < day && data.body[d].weight !== undefined);
            const diff = w !== undefined && before ? Math.round((w - data.body[before].weight!) * 10) / 10 : 0;
            return (
              <li key={day} className="flex items-center gap-3 py-1.5 text-sm">
                <span className="w-16 shrink-0 font-semibold">{formatDate(day)}</span>
                <span className="min-w-0 flex-1 text-right tabular-nums">
                  {w !== undefined && <b>{format(w)} kg</b>}
                  {diff !== 0 && (
                    <span className="ml-1.5 inline-flex items-center text-xs text-muted">
                      {diff > 0 ? <ArrowUp size={12} strokeWidth={2} aria-label="upp" /> : <ArrowDown size={12} strokeWidth={2} aria-label="ned" />}{format(Math.abs(diff))}
                    </span>
                  )}
                  {m !== undefined && <span className="block text-xs text-muted">Midja {format(m)} cm</span>}
                </span>
                <button aria-label={`Radera ${formatDate(day)}`} onClick={() => remove(day)} className="-mr-2 grid size-11 shrink-0 place-items-center text-muted">
                  <Trash2 size={16} strokeWidth={1.75} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {dates.length > 4 && (
        <button onClick={() => setAll(!all)} className="h-11 w-full text-sm text-muted underline underline-offset-4">
          {all ? 'Visa färre' : `Visa alla ${dates.length}`}
        </button>
      )}
    </section>
  );
}
