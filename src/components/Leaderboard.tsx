/* Topplistan: poäng, pass eller steg för veckan, förra veckan eller de senaste 30 dagarna. */
import { useState } from 'react';
import { Check, Flame, HandHeart, Medal } from 'lucide-react';
import { addDays, isoWeek, todayKey, weekdayIndex } from '../logic/date';
import { isIdle, rank, type Metric, type Ranked } from '../logic/ranking';
import { actions, useAppData } from '../state/store';
import { liveStreak, missedYesterday, sendCheer } from '../sync/sync';
import { showMessage } from './overlays';
import { LEVELS } from '../data/medals';
import type { Participant } from '../sync/types';
import { PointBadge } from './Medals';
import { InfoButton } from './InfoButton';

const METRICS = ['Poäng', 'Pass', 'Steg'] as const;
const PERIODS = ['Denna vecka', 'Förra veckan', '30 dagar'] as const;
const TOP = 10;
const MISSED = 8;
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
            : `h-11 border-b-2 text-[13px] font-semibold max-[350px]:text-xs ${item === active ? 'border-accent' : 'border-line text-muted'}`}>
          {item}
        </button>
      ))}
    </div>
  );
}

function CheerButton({ row }: { row: Participant }) {
  const { sentCheers } = useAppData();
  const [sending, setSending] = useState(false);
  const sent = sentCheers[row.id] === todayKey();
  const cheer = async () => {
    setSending(true);
    if (await sendCheer(row.id)) {
      actions.markCheerSent(row.id);
      showMessage(`${row.name} ser ditt hejarop nästa gång appen öppnas.`);
    } else showMessage('Hejaropet kunde inte skickas. Försök igen.');
    setSending(false);
  };
  return (
    <button onClick={cheer} disabled={sending || sent} aria-label={sent ? `Du har hejat på ${row.name} i dag` : `Heja på ${row.name}`}
      className={`flex h-11 max-w-full items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold ${sent ? 'bg-field text-muted' : 'bg-accent/8 text-accent-text disabled:opacity-50 dark:text-orange-300'}`}>
      {sent ? <Check size={16} strokeWidth={2} className="shrink-0" /> : <HandHeart size={16} strokeWidth={1.75} className="shrink-0" />}
      <span className="truncate">{row.name}</span>
    </button>
  );
}

/** De som missade gårdagen, oavsett plats i listan. Den som var aktiv senast visas först. */
function Missed({ rows }: { rows: Participant[] }) {
  const last = (p: Participant) => p.streakDate ?? p.since;
  const missed = rows.filter((r) => missedYesterday(r)).sort((a, b) => last(b).localeCompare(last(a)) || a.name.localeCompare(b.name, 'sv'));
  if (missed.length === 0) return null;
  return (
    <div className="mt-4 border-t border-line pt-4">
      <h3 className="text-sm font-bold">Missade gårdagen</h3>
      <p className="text-xs text-muted">Tryck på ett namn för att heja.</p>
      <ul className="mt-2.5 flex flex-wrap gap-2">
        {missed.slice(0, MISSED).map((r) => <li key={r.id} className="min-w-0"><CheerButton row={r} /></li>)}
      </ul>
      {missed.length > MISSED && <p className="mt-2 text-xs text-muted">och {missed.length - MISSED} till</p>}
    </div>
  );
}

const number = (n: number) => n.toLocaleString('sv-SE');

/** Rubriker över raderna: veckodagarnas första bokstav i linje med prickarna, och att stegen är ett snitt. Dagens bokstav är mörkare. */
function Headings({ week, today }: { week: boolean; today: number | null }) {
  return (
    <div className="mt-3 ml-11 flex justify-between text-[10px] leading-none font-semibold text-muted max-[359px]:text-[9px]">
      {week && (
        <span aria-hidden className="flex gap-1 max-[359px]:gap-0.5">
          {DAYS.map((day, i) => (
            <span key={day} className={`flex w-2.5 justify-center max-[359px]:w-2 ${i === today ? 'font-extrabold text-ink' : ''}`}>{day[0].toUpperCase()}</span>
          ))}
        </span>
      )}
      <span className="ml-auto">Steg i snitt per dag</span>
    </div>
  );
}

function Row({ item, self, most, metric, week, monday }: { item: Ranked; self: boolean; most: boolean; metric: Metric; week: string | null; monday: string }) {
  const { row, place, value } = item;
  const done = week ? row.weeks[week]?.done ?? 0 : 0;
  /** Dagar innan personen hade börjat är inte missade. De visas som ett streck. */
  const before = DAYS.filter((_, i) => addDays(monday, i) < row.since).length;
  const unit = metric === 'Steg' ? 'steg' : metric === 'Pass' ? 'pass' : 'p';
  return (
    <li className={`flex items-center gap-3 py-2.5 ${self ? '-mx-2 rounded-2xl bg-accent/10 px-2' : ''}`}>
      <span className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-extrabold tabular-nums ${value > 0 ? PLACE[place - 1] ?? 'bg-field' : 'bg-field text-muted'}`}>
        {value > 0 ? place : '–'}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 font-semibold">
          <span className="truncate">{row.name || 'Du'}{self && row.name && <span className="font-normal text-muted"> (du)</span>}</span>
          {LEVELS[(row.pointMedal ?? 0) - 1] && (
            <span role="img" aria-label={`Poängmedalj i ${LEVELS[row.pointMedal! - 1].toLowerCase()}`} className="shrink-0"><PointBadge level={row.pointMedal!} size={16} text={false} /></span>
          )}
          {most && <span className="shrink-0 rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-bold text-accent-text max-[339px]:hidden">Flest steg</span>}
        </p>
        {/* Tätare på smala skärmar, så att en streak på tre siffror inte krockar med stegen. */}
        <div className="mt-1 flex items-center gap-3 text-xs text-muted max-[374px]:gap-1.5">
          {week && (
            <span role="img" className="flex gap-1 max-[359px]:gap-0.5"
              aria-label={`Genomförda dagar: ${DAYS.filter((_, i) => done & (1 << i)).join(', ') || 'inga'}${before > 0 && before < 7 ? `. Började ${DAYS[before]}` : ''}`}>
              {DAYS.map((day, i) => (
                <span key={day} className={!(done & (1 << i)) && i < before ? 'mx-0.5 h-0.5 w-1.5 self-center rounded-full bg-muted/40 max-[359px]:w-1'
                  : `size-2.5 rounded-full max-[359px]:size-2 ${done & (1 << i) ? 'bg-green-500' : 'border border-muted/40'}`} />
              ))}
            </span>
          )}
          <span className="flex items-center gap-0.5 tabular-nums" aria-label={`Streak ${liveStreak(row)}`}>
            <Flame size={12} strokeWidth={1.75} className="text-accent" />{liveStreak(row)}
          </span>
          <span className="flex items-center gap-0.5 tabular-nums max-[339px]:hidden" aria-label={`Utmärkelser ${row.medals}`}>
            <Medal size={12} strokeWidth={1.75} />{row.medals}
          </span>
        </div>
      </div>
      <div className="shrink-0 text-right tabular-nums">
        <p className="text-lg leading-none font-extrabold">{number(value)} <span className="text-xs font-semibold text-muted">{unit}</span></p>
        {/* Det som avgör vid lika. */}
        <p className="mt-1.5 text-xs text-muted">{metric === 'Steg' ? `${number(item.points)} p` : `${number(item.steps)} steg`}</p>
      </div>
    </li>
  );
}

export function Leaderboard({ rows, selfId }: { rows: Participant[]; selfId: string }) {
  const [metric, setMetric] = useState<Metric>('Poäng');
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>('Denna vecka');
  const [all, setAll] = useState(false);
  // Den som hejar måste själv finnas i databasen.
  const named = !!rows.find((r) => r.id === selfId)?.name;
  const today = todayKey();
  const { id, monday } = isoWeek(period === 'Förra veckan' ? addDays(today, -7) : today);
  const week = period === '30 dagar' ? null : id;

  const list = rank(rows, metric, week);
  /** Den som har flest steg i snitt under perioden märks ut i listorna för poäng och pass. */
  const walker = metric === 'Steg' || rows.length < 2 ? undefined : rank(rows, 'Steg', week).find((item) => item.value > 0);
  /** Inaktiva utan poäng visas bara under Visa alla. Den egna raden döljs aldrig. */
  const active = list.filter((item) => item.row.id === selfId || !isIdle(item, today));
  const shown = all ? list : active.slice(0, TOP);
  const self = list.find((item) => item.row.id === selfId);
  const row = (item: Ranked) => <Row key={item.row.id} item={item} self={item.row.id === selfId} most={item.row.id === walker?.row.id} metric={metric} week={week} monday={monday} />;

  return (
    <section aria-label="Topplista" className="card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-extrabold">Topplista</h2>
        <InfoButton topic="lista" />
      </div>
      <Choice label="Visa" items={METRICS} active={metric} onChange={setMetric} strong />
      <Choice label="Period" items={PERIODS} active={period} onChange={setPeriod} />

      <Headings week={!!week} today={period === 'Denna vecka' ? weekdayIndex(today) : null} />
      <ol className="mt-1 divide-y divide-line">{shown.map(row)}</ol>
      {/* Den egna platsen syns alltid, även utanför topp tio. */}
      {self && !shown.includes(self) && <ol className="mt-1 border-t-2 border-dashed border-line pt-1">{row(self)}</ol>}
      {list.length > Math.min(TOP, active.length) && (
        <button onClick={() => setAll(!all)} className="mt-2 h-11 w-full rounded-2xl bg-field text-sm font-semibold">
          {!all ? `Visa alla ${list.length}` : active.length > TOP ? `Visa topp ${TOP}` : 'Visa färre'}
        </button>
      )}
      {named && <Missed rows={rows.filter((r) => r.id !== selfId)} />}
    </section>
  );
}
