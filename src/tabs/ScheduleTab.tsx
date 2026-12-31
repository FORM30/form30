import { useState } from 'react';
import { Dumbbell, Thermometer, Trash2 } from 'lucide-react';
import type { AppData } from '../types';
import type { Nav } from '../nav';
import { actions } from '../state/store';
import { isOpen, LATE_DAYS, MAX_STEP_POINTS, pointsForPass, STEP_GOAL, waitsToStart, type DayState, type SeasonState } from '../logic/scoring';
import { beforeGroupStart, getWorkout, GROUP_START, PROGRAM_DAYS } from '../logic/program';
import { addDays, calendarDates, formatDate, formatMonth, periodTitle } from '../logic/date';
import { Frame } from '../components/Frame';
import { InfoButton } from '../components/InfoButton';
import { askConfirm, showSaved } from '../components/overlays';
import { testResult } from '../logic/fitness';
import { clearDrafts } from '../utils/drafts';
import { needsAccount } from '../utils/viewing';
import { StepsForm } from '../components/StepsForm';
import { movedTest, testFacts, workoutFacts } from '../components/PassSheet';

interface Props {
  data: AppData;
  season: SeasonState;
  nav: Nav;
}

const button = 'flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-semibold disabled:opacity-40';

const OPEN = 'border-2 border-dashed border-green-500';

function cellStyle(d: DayState, today: number): string {
  if (d.done === 'test') return 'border-2 border-accent bg-green-500 text-zinc-900';
  if (d.done) return 'bg-green-500 text-zinc-900';
  if (d.sick) return 'bg-amber-400 text-zinc-900';
  if (d.test) return 'border-2 border-accent text-accent';
  if (d.day < today && isOpen(d, today)) return `${OPEN} text-green-400`;
  return 'bg-white/8 text-zinc-400';
}

const wholeDate = (key: string) => formatMonth(key, { weekday: 'long', day: 'numeric', month: 'long' });

const WEEKDAYS = ['Mån', 'Tis', 'Ons', 'Tor', 'Fre', 'Lör', 'Sön'];

const legend = (tests: number[]): [string, string][] => [
  ['bg-green-500', 'Genomfört'],
  ...(tests.length ? [['border-2 border-accent', `Fystest (dag ${tests.join(', ')})`] as [string, string]] : []),
  ['bg-amber-400', 'Sjukdag'],
  [OPEN, 'Kan tas igen'],
];

export function ScheduleTab({ data, season, nav }: Props) {
  const current = Math.min(PROGRAM_DAYS, Math.max(1, season.today));
  const [picked, setPicked] = useState<number | null>(null);
  const day = season.days[(picked ?? current) - 1];
  const days = season.days.filter((d) => !d.before);
  const tests = days.filter((d) => d.test).map((d) => d.day);
  const waits = waitsToStart(data);
  const left = PROGRAM_DAYS - current;

  return (
    <div className="space-y-3 wide:columns-2 wide:gap-3 wide:*:break-inside-avoid">
      <div className="card flex items-center justify-between gap-3 px-4 py-2">
        <p className="shrink-0 font-semibold">{beforeGroupStart() ? 'Gruppen börjar' : waits ? 'Din startdag' : `${season.passes} av ${days.length} genomförda`}</p>
        <p className="flex min-h-11 items-center text-right font-semibold">
          {beforeGroupStart() ? wholeDate(GROUP_START) : waits ? (data.mode === 'vuxen' ? 'när du gör fystestet' : 'vid ditt första pass')
            : left === 0 ? 'Sista dagen' : `${left} ${left === 1 ? 'dag' : 'dagar'} kvar`}
        </p>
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
            // Dagar före den egna startdagen visas som dagar utanför omgången, om inga steg är sparade.
            if (!d || (d.before && d.steps === 0)) {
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
                  className={`relative h-11 w-full rounded-xl text-sm font-bold tabular-nums ${cellStyle(d, season.today)} ${d.day === day.day ? 'outline-2 outline-offset-2 outline-white' : ''}`}>
                  {month}{number}
                  {d.day === season.today && <span className="absolute inset-x-0 bottom-1 mx-auto size-1 rounded-full bg-current" />}
                </button>
              </li>
            );
          })}
        </ol>
        <ul className="mt-4 grid grid-cols-2 gap-1.5 text-xs text-zinc-300">
          {legend(tests).map(([style, label]) => (
            <li key={label} className="flex items-center gap-2"><span className={`size-3 rounded ${style}`} />{label}</li>
          ))}
        </ul>
      </section>

      <DayCard data={data} season={season} day={day} nav={nav} />

      <section className="card p-4">
        <div className="flex items-center gap-2">
          <Dumbbell size={18} strokeWidth={1.6} />
          <h2 className="flex-1 font-bold">Extra träning</h2>
          <InfoButton topic="extra" />
        </div>
        <button onClick={nav.openTraining} className={`${button} mt-3 bg-field`}>Kör extra pass eller logga aktivitet</button>
      </section>
    </div>
  );
}

function DayCard({ data, season, day, nav }: Props & { day: DayState }) {
  const isToday = day.day === season.today;
  const reached = day.day <= season.today;
  const possible = !day.done && isOpen(day, season.today);
  const early = possible && !reached;
  const late = possible && reached && !isToday;
  const { test } = day;
  const workout = getWorkout(data.mode, day.day, data.season);
  /** Ett fystest kan ha gjorts för sent för att räknas. Resultatet finns ändå. */
  const tested = !!test && !!testResult(data, test);
  const remove = async () => {
    const points = day.passPoints ? ` och ${day.passPoints} p dras av` : '';
    const ok = await askConfirm({
      title: tested ? 'Radera fystestet?' : 'Radera passet?',
      body: `Dag ${day.day} blir ogjord${points}.${tested ? ' Testets resultat raderas.' : ''}`,
      action: 'Radera',
    });
    if (!ok) return;
    if (!tested) return actions.removePass(day.date);
    actions.removeFitness(test);
    // Annars skulle ett utkast med alla siffror öppna testet igen nästa gång appen startar.
    clearDrafts();
  };
  const what = test ? 'fystestet' : 'passet';
  /** Det passet ger om det tas igen i dag och i morgon. */
  const [now, next] = [0, 1].map((wait) => pointsForPass(season.today + wait - day.day));
  const status = day.before ? 'Före din start' : day.sick ? 'Sjukdag' : isToday ? 'I dag' : late ? 'Kan tas igen' : reached ? 'Ej genomfört' : 'Kommande';
  const text = day.done === 'reserve' ? 'Täckt med ett reservpass.'
    : day.locked ? 'Öppnas när fystestet är gjort.'
    : day.late ? `Taget igen i efterhand. Gav ${day.passPoints} p.`
    : late ? `Kan tas igen till och med ${formatDate(addDays(day.date, LATE_DAYS))}. Ger ${now} p i dag${next ? ` och ${next} p i morgon` : ''}.`
    : movedTest(day, data.season);

  return (
    <>
      <Frame eyebrow={`Dag ${day.day} · ${formatDate(day.date)}`} done={!!day.done} status={status} topic={test ? 'test' : 'pass'}
        title={test ? 'Fystest' : workout.name} text={text} facts={test ? testFacts(day.done ? day.passPoints : now) : workoutFacts(workout)}>
        <button onClick={() => (tested ? nav.openTest(test) : nav.openPass(day.date))}
          className={`${button} ${possible && !tested && !day.locked ? 'bg-accent text-white' : 'bg-field'}`}>
          {tested ? 'Visa resultat'
            : day.locked ? `Öppna ${what}`
            : early ? `Tidigarelägg ${what}`
            : late ? `Ta igen ${what} · ${now} p`
            : isToday && !day.done ? `Öppna dagens ${test ? 'fystest' : 'pass'}`
            : `Öppna ${what}`}
        </button>
        {reached && !day.done && !day.before && (
          <div className="relative">
            <button onClick={() => { if (needsAccount()) return; actions.toggleSick(day.date); showSaved(); }} className={`${button} bg-field px-12`}>
              <Thermometer size={16} strokeWidth={1.75} /> {day.sick ? 'Ta bort sjukdag' : 'Sjukdag'}
            </button>
            <div className="absolute inset-y-0 right-3 flex items-center"><InfoButton topic="sjuk" /></div>
          </div>
        )}
        {(day.done || tested) && (
          <button onClick={remove} className={`${button} bg-red-600/10 text-red-600 dark:text-red-400`}>
            <Trash2 size={16} strokeWidth={1.75} /> {tested ? 'Radera fystest' : 'Radera pass'}
          </button>
        )}
      </Frame>
      {reached && <StepsCard key={`${day.date}:${data.days[day.date]?.steps}`} day={day} logged={data.days[day.date]?.steps} today={isToday} />}
    </>
  );
}

/** Stegen har ett eget kort, som under Träna. Här gäller det den valda dagen. */
function StepsCard({ day, logged, today }: { day: DayState; logged?: number; today: boolean }) {
  const counted = Math.min(day.steps, STEP_GOAL);
  return (
    <section className="card p-5 short:p-4 tiny:p-3.5">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">Antal steg {today ? 'idag' : formatDate(day.date)}</h2>
        <div className="flex items-center gap-2">
          <p className="text-sm font-bold text-accent-text tabular-nums">{day.stepPoints} / {MAX_STEP_POINTS} p</p>
          <InfoButton topic="steg" />
        </div>
      </div>
      <StepsForm date={day.date} logged={logged} label={`Steg ${formatDate(day.date)}`} />
      <div role="progressbar" aria-label="Steg mot dagens mål" aria-valuemin={0} aria-valuemax={STEP_GOAL} aria-valuenow={counted}
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-field">
        <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${(counted / STEP_GOAL) * 100}%` }} />
      </div>
      <p className="mt-1.5 text-right text-xs text-muted tabular-nums">Dagen totalt <b className="text-ink">{day.points} p</b></p>
    </section>
  );
}
