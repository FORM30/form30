import { useState } from 'react';
import { Archive, CalendarPlus, Thermometer, Trash2 } from 'lucide-react';
import type { AppData } from '../types';
import type { Nav } from '../nav';
import { actions, earliestStart } from '../state/store';
import { canRecord, PASSBANK_MAX, type DayState, type SeasonState } from '../logic/scoring';
import { getWorkout, isFitnessDay, isTestDay, PROGRAM_DAYS, structureLabel } from '../logic/program';
import { calendarDates, formatDate, formatMonth, periodTitle } from '../logic/date';
import { passLabel } from '../data/activities';
import { buildIcs } from '../utils/ics';
import { saveFile } from '../utils/download';
import { InfoButton } from '../components/InfoButton';
import { askConfirm, showMessage, showSaved } from '../components/overlays';

interface Props {
  data: AppData;
  season: SeasonState;
  nav: Nav;
}

const button = 'flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-semibold disabled:opacity-40';

function cellStyle(d: DayState): string {
  if (d.done === 'reserve') return 'bg-sky-400 text-zinc-900';
  if (d.done === 'test') return 'bg-accent text-white';
  if (d.done === 'pass') return 'bg-green-500 text-zinc-900';
  if (d.sick) return 'bg-amber-400 text-zinc-900';
  if (isTestDay(d.day)) return 'border-2 border-accent text-accent';
  return 'bg-white/8 text-zinc-400';
}

const WEEKDAYS = ['Mån', 'Tis', 'Ons', 'Tor', 'Fre', 'Lör', 'Sön'];

const LEGEND = [
  ['bg-green-500', 'Genomfört'],
  ['border-2 border-accent', 'Fystest (dag 1, 15, 30)'],
  ['bg-sky-400', 'Passbank'],
  ['bg-amber-400', 'Sjukdag'],
] as const;

export function ScheduleTab({ data, season, nav }: Props) {
  const current = Math.min(PROGRAM_DAYS, Math.max(1, season.today));
  const [picked, setPicked] = useState<number | null>(null);
  const day = season.days[(picked ?? current) - 1];

  const exportReminder = async () => {
    const ics = buildIcs(data.startDate, data.reminderTime, `${data.deviceId}-s${data.season}`);
    const ok = await saveFile('form30-paminnelse.ics', new Blob([ics], { type: 'text/calendar' }));
    if (!ok) showMessage('Filen kunde inte sparas här.');
  };

  return (
    <div className="space-y-3">
      <div className="card flex items-center justify-between gap-3 py-2 pr-2 pl-4">
        <label htmlFor="start" className="font-semibold">Startdatum</label>
        <input id="start" type="date" value={data.startDate} min={earliestStart()}
          onChange={(e) => { actions.setStartDate(e.target.value); setPicked(null); }}
          className="h-11 min-w-0 rounded-2xl bg-field px-3 font-semibold" />
      </div>

      <section aria-label="Kalender" className="rounded-3xl bg-dark p-3 text-white">
        <h2 className="px-1 pt-1 text-sm font-bold">{periodTitle(season.days[0].date, season.days[PROGRAM_DAYS - 1].date)}</h2>
        <div aria-hidden className="mt-3 grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-zinc-400">
          {WEEKDAYS.map((name) => <span key={name}>{name}</span>)}
        </div>
        <ol className="mt-1.5 grid grid-cols-7 gap-1.5">
          {calendarDates(data.startDate, PROGRAM_DAYS).map((date) => {
            const d = season.days.find((item) => item.date === date);
            const number = Number(date.slice(8));
            const month = number === 1 && (
              <span className="absolute inset-x-0 top-0.5 text-[9px] leading-none font-semibold">{formatMonth(date, { month: 'short' })}</span>
            );
            if (!d) {
              return (
                <li key={date} aria-hidden className="relative grid h-11 place-items-center text-sm text-zinc-600 tabular-nums">
                  {month}{number}
                </li>
              );
            }
            return (
              <li key={date}>
                <button onClick={() => setPicked(d.day)} aria-pressed={d.day === day.day}
                  aria-label={`${formatDate(date)}, dag ${d.day}`}
                  className={`relative h-11 w-full rounded-xl text-sm font-bold tabular-nums ${cellStyle(d)} ${d.day === day.day ? 'outline-2 outline-offset-2 outline-white' : ''}`}>
                  {month}{number}
                  {d.day === season.today && <span className="absolute inset-x-0 bottom-1 mx-auto size-1 rounded-full bg-current" />}
                </button>
              </li>
            );
          })}
        </ol>
        <ul className="mt-4 grid grid-cols-2 gap-1.5 text-xs text-zinc-300">
          {LEGEND.map(([style, label]) => (
            <li key={label} className="flex items-center gap-2"><span className={`size-3 rounded ${style}`} />{label}</li>
          ))}
        </ul>
      </section>

      <DayCard data={data} season={season} day={day} nav={nav} />

      <section className="card p-4">
        <div className="flex items-center gap-2">
          <Archive size={18} strokeWidth={1.6} />
          <h2 className="font-bold">Passbank</h2>
          <p className="ml-auto text-sm font-semibold tabular-nums">{data.passbank.length} / {PASSBANK_MAX}<span className="max-[359px]:hidden"> reservpass</span></p>
          <InfoButton topic="bank" />
        </div>
        <button onClick={nav.openPassbank} className={`${button} mt-3 bg-field`}>Öppna Passbank &amp; Extrapass</button>
      </section>

      <section className="card p-4">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="reminder" className="font-bold">Kalenderpåminnelse</label>
          <input id="reminder" type="time" value={data.reminderTime}
            onChange={(e) => e.target.value && actions.setReminderTime(e.target.value)}
            className="h-11 shrink-0 rounded-2xl bg-field px-3 font-semibold max-[359px]:w-26" />
        </div>
        <button onClick={exportReminder} className={`${button} mt-3 bg-field`}>
          <CalendarPlus size={17} strokeWidth={1.75} /> Exportera påminnelse (.ics)
        </button>
      </section>
    </div>
  );
}

function DayCard({ data, season, day, nav }: Props & { day: DayState }) {
  const isToday = day.day === season.today;
  const reached = day.day <= season.today;
  const early = !reached && !day.done && canRecord(day.day, season.today);
  const fitness = isFitnessDay(data.mode, day.day);
  /** Dagen kan genomföras nu: knappen framhävs. */
  const open = !day.done && (early || isToday || (fitness && reached));
  const workout = getWorkout(data.mode, day.day);
  const usedReserve = day.done === 'reserve' ? data.days[day.date]?.pass?.reserve : undefined;
  const nextReserve = data.passbank[0];
  const remove = async () => {
    const test = day.done === 'test';
    const ok = await askConfirm({
      title: test ? 'Radera fystestet?' : 'Radera passet?',
      body: `Dag ${day.day} blir ogjord och 100 p dras av.${test ? ' Testets resultat raderas.' : ''}`,
      action: 'Radera',
    });
    if (!ok) return;
    if (test) actions.removeFitness(day.day as 1 | 15 | 30);
    else actions.removePass(day.date);
  };
  const status = day.done === 'test' ? 'Fystest genomfört'
    : day.done === 'reserve' ? 'Reservpass använt'
    : day.done === 'pass' ? 'Genomfört'
    : day.sick ? 'Sjukdag'
    : isToday ? 'Idag'
    : reached ? 'Ej genomfört'
    : 'Kommande';

  return (
    <section className="card p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold">Dag {day.day} · {formatDate(day.date)}</h2>
        <p className="rounded-full bg-field px-2.5 py-1 text-xs font-semibold">{status}</p>
      </div>
      <p className="mt-2 text-sm font-semibold">{fitness ? 'Obligatoriskt Fystest' : workout.name}</p>
      <p className="text-xs text-muted">{fitness ? '6 moment · Privat resultat · +100 p' : structureLabel(workout)}</p>
      <p className="mt-2 text-sm tabular-nums">
        Steg: <b>{day.steps.toLocaleString('sv-SE')}</b>
        {day.fromBank > 0 && <> + <b>{day.fromBank.toLocaleString('sv-SE')}</b> från Stegbanken</>}
        <span className="text-muted"> · {day.points} p totalt</span>
      </p>
      {usedReserve && <p className="mt-1 text-sm">Reservpass: <b>{passLabel(usedReserve)}</b></p>}

      <div className="mt-3 space-y-2">
        <button onClick={() => (day.done === 'test' ? nav.openTest(day.day as 1 | 15 | 30) : nav.openPass(day.day))}
          className={`${button} ${open ? 'bg-accent text-white' : 'bg-field'}`}>
          {day.done === 'test' ? 'Visa resultat'
            : early ? (fitness ? 'Tidigarelägg fystestet' : 'Tidigarelägg passet')
            : isToday && !day.done ? (fitness ? 'Öppna dagens fystest' : 'Öppna dagens pass')
            : fitness ? 'Öppna fystestet' : 'Öppna passet'}
        </button>
        {reached && !day.done && (
          <div className="relative">
            <button onClick={() => { actions.toggleSick(day.date); showSaved(); }} className={`${button} bg-field px-12`}>
              <Thermometer size={16} strokeWidth={1.75} /> {day.sick ? 'Ta bort sjukdag' : 'Sjukdag'}
            </button>
            <div className="absolute inset-y-0 right-3 flex items-center"><InfoButton topic="sjuk" /></div>
          </div>
        )}
        {reached && !day.done && !day.sick && !fitness && (
          <button disabled={data.passbank.length === 0} onClick={() => { actions.useReserve(day.date); showSaved(); }}
            className={`${button} bg-field`}>
            {nextReserve ? `Använd ${passLabel(nextReserve)}` : 'Använd reservpass (0)'}
          </button>
        )}
        {(day.done === 'pass' || day.done === 'test') && (
          <button onClick={remove} className={`${button} bg-red-600/10 text-red-600 dark:text-red-400`}>
            <Trash2 size={16} strokeWidth={1.75} /> {day.done === 'test' ? 'Radera fystest' : 'Radera pass'}
          </button>
        )}
        {day.done === 'reserve' && (
          <button disabled={data.passbank.length >= PASSBANK_MAX} onClick={() => { actions.undoReserve(day.date); showSaved(); }}
            className={`${button} bg-field`}>
            Ångra reservpass
          </button>
        )}
      </div>
    </section>
  );
}
