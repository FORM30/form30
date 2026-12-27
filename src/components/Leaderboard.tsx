/* Topplistan: poäng, pass eller steg för veckan, förra veckan eller totalt. */
import { useState } from 'react';
import { Check, Flame, HandHeart, Medal } from 'lucide-react';
import { addDays, isoWeek, todayKey } from '../logic/date';
import { actions, useAppData } from '../state/store';
import { liveStreak, missedYesterday, sendCheer } from '../sync/sync';
import { showMessage } from './overlays';
import type { Participant } from '../sync/types';
import { InfoButton } from './InfoButton';

const METRICS = ['Poäng', 'Pass', 'Steg'] as const;
const PERIODS = ['Denna vecka', 'Förra veckan', 'Totalt'] as const;
const PLACE = ['bg-[#edbd3f] text-[#3f2d05]', 'bg-[#c3c8d0] text-zinc-800', 'bg-[#b9713f] text-white'];
const DAYS = ['måndag', 'tisdag', 'onsdag', 'torsdag', 'fredag', 'lördag', 'söndag'];

function Choice<T extends string>({ label, items, active, onChange, strong }: {
  label: string; items: readonly T[]; active: NoInfer<T>; onChange(v: NoInfer<T>): void; strong?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={`grid grid-cols-3 ${strong ? 'gap-1 rounded-2xl bg-field p-1' : ''}`}>
      {items.map((item) => (
        <button key={item} role="radio" aria-checked={item === active} onClick={() => onChange(item)}
          className={strong
            ? `h-11 rounded-xl text-sm font-semibold ${item === active ? 'bg-card shadow-sm dark:bg-white/14' : 'text-muted'}`
            : `h-11 border-b-2 text-[13px] font-semibold ${item === active ? 'border-accent' : 'border-line text-muted'}`}>
          {item}
        </button>
      ))}
    </div>
  );
}

function CheerButton({ row }: { row: Participant }) {
  const { sentCheers } = useAppData();
  const [sending, setSending] = useState(false);
  if (sentCheers[row.id] === todayKey()) {
    return <p className="mt-1.5 flex items-center gap-1 text-xs text-muted"><Check size={13} strokeWidth={2} /> Du har hejat idag</p>;
  }
  const cheer = async () => {
    setSending(true);
    if (await sendCheer(row.id)) {
      actions.markCheerSent(row.id);
      showMessage(`${row.name} ser ditt hejarop nästa gång appen öppnas.`);
    } else showMessage('Hejaropet kunde inte skickas. Försök igen.');
    setSending(false);
  };
  return (
    <button onClick={cheer} disabled={sending} aria-label={`Heja på ${row.name}`}
      className="mt-2 flex h-10 items-center gap-1.5 rounded-2xl bg-accent/12 px-3.5 text-[13px] font-semibold text-accent disabled:opacity-50 dark:text-orange-300">
      <HandHeart size={16} strokeWidth={1.75} /> Heja
    </button>
  );
}

export function Leaderboard({ rows, selfId }: { rows: Participant[]; selfId: string }) {
  const [metric, setMetric] = useState<(typeof METRICS)[number]>('Poäng');
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>('Denna vecka');
  const today = todayKey();
  const total = period === 'Totalt';
  // Den som hejar måste själv finnas i databasen.
  const named = !!rows.find((r) => r.id === selfId)?.name;
  const week = isoWeek(period === 'Förra veckan' ? addDays(today, -7) : today).id;

  const value = (r: Participant): number =>
    metric === 'Steg' ? (total ? r.averageSteps : r.weekSteps[week] ?? 0)
      : metric === 'Pass' ? (total ? r.passes : r.weeks[week]?.passes ?? 0)
      : total ? r.points : r.weeks[week]?.points ?? 0;
  const unit = metric === 'Steg' ? 'steg/dag' : metric === 'Pass' ? 'pass' : 'p';

  const list = rows.map((r) => ({ ...r, value: value(r) }))
    .sort((a, b) => b.value - a.value || b.points - a.points || a.name.localeCompare(b.name, 'sv'));

  return (
    <section aria-label="Topplista" className="card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-extrabold">Topplista</h2>
        <InfoButton topic="lista" />
      </div>
      <Choice label="Visa" items={METRICS} active={metric} onChange={setMetric} strong />
      <Choice label="Period" items={PERIODS} active={period} onChange={setPeriod} />

      <ol className="mt-1 divide-y divide-line">
        {list.map((row) => {
          const place = list.findIndex((r) => r.value === row.value);
          const self = row.id === selfId;
          const done = row.weeks[week]?.done ?? 0;
          return (
            <li key={row.id} className={`flex items-center gap-3 py-2.5 ${self ? '-mx-2 rounded-2xl bg-accent/10 px-2' : ''}`}>
              <span className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-extrabold tabular-nums ${row.value > 0 ? PLACE[place] ?? 'bg-field' : 'bg-field text-muted'}`}>
                {row.value > 0 ? place + 1 : '–'}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{row.name || 'Du'}{self && row.name && <span className="font-normal text-muted"> (du)</span>}</p>
                <div className="mt-1 flex items-center gap-3 text-xs text-muted">
                  {total ? <span>{row.average.toLocaleString('sv-SE')} p per dag</span> : (
                    <span role="img" className="flex gap-1"
                      aria-label={`Genomförda dagar: ${DAYS.filter((_, i) => done & (1 << i)).join(', ') || 'inga'}`}>
                      {DAYS.map((day, i) => (
                        <span key={day} className={`size-2.5 rounded-full ${done & (1 << i) ? 'bg-green-500' : 'border border-muted/40'}`} />
                      ))}
                    </span>
                  )}
                  <span className="flex items-center gap-0.5 tabular-nums" aria-label={`Streak ${liveStreak(row)}`}>
                    <Flame size={12} strokeWidth={1.75} className="text-accent" />{liveStreak(row)}
                  </span>
                  <span className="flex items-center gap-0.5 tabular-nums" aria-label={`Utmärkelser ${row.medals}`}>
                    <Medal size={12} strokeWidth={1.75} />{row.medals}
                  </span>
                </div>
                {!self && named && missedYesterday(row, today) && <CheerButton row={row} />}
              </div>
              <p className="shrink-0 text-right text-lg leading-none font-extrabold tabular-nums">
                {row.value.toLocaleString('sv-SE')} <span className="text-xs font-semibold text-muted">{unit}</span>
              </p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
