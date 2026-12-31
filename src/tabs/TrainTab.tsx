import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import type { AppData } from '../types';
import type { Nav } from '../nav';
import { actions, rescue, restoreCount } from '../state/store';
import { MAX_DAY_POINTS, MAX_STEP_POINTS, PASS_POINTS, pointsForPass, STEP_GOAL, waitsToStart, type DayState, type SeasonState } from '../logic/scoring';
import { beforeGroupStart, getWorkout, PROGRAM_DAYS } from '../logic/program';
import { addDays, diffDays, formatDate, formatMonth, todayKey } from '../logic/date';
import { TEST_MINUTES } from '../data/fitness';
import { needsAccount } from '../utils/viewing';
import { missedDays, timeline } from '../logic/stats';
import { links } from '../logic/today';
import { DayLine } from '../components/Days';
import { Reward } from '../components/Finish';
import { Done, Frame } from '../components/Frame';
import { InfoButton } from '../components/InfoButton';
import { movedTest, testFacts, workoutFacts } from '../components/PassSheet';
import { askConfirm } from '../components/overlays';
import { StepsForm } from '../components/StepsForm';

interface Props {
  data: AppData;
  season: SeasonState;
  nav: Nav;
}

const primary = 'flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent font-semibold text-white active:scale-[0.99] short:h-12';
const secondary = 'flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-field text-sm font-semibold';

export function TrainTab({ data, season, nav }: Props) {
  const day = season.today >= 1 && season.today <= PROGRAM_DAYS ? season.days[season.today - 1] : null;

  return (
    <div className="flex flex-1 flex-col gap-3 snug:gap-2.5 short:gap-2 wide:grid wide:flex-none wide:grid-cols-2 wide:items-start wide:*:first:row-span-2">
      <TodayCard data={data} season={season} nav={nav} />
      <StepsCard key={`${day?.date}:${restoreCount()}`} data={data} season={season} />
      <PointsCard pass={day?.passPoints ?? 0} steps={day?.stepPoints ?? 0} />
    </div>
  );
}

/** Dagens poäng uppdelade på pass och steg. */
function PointsCard({ pass, steps }: { pass: number; steps: number }) {
  const parts: [string, number, number][] = [['Passpoäng', pass, PASS_POINTS], ['Stegpoäng', steps, MAX_STEP_POINTS]];
  return (
    <section className="card p-5 snug:p-4.5 short:p-4 tiny:p-3.5">
      <div className="flex items-center justify-between whitespace-nowrap">
        <h2 className="font-bold">Dagens poäng</h2>
        <div className="flex items-center gap-2">
          {pass + steps < MAX_DAY_POINTS ? <p className="text-sm font-bold text-accent-text tabular-nums">{pass + steps} / {MAX_DAY_POINTS} p</p>
            : <Done>{MAX_DAY_POINTS}<span className="max-[359px]:hidden"> / {MAX_DAY_POINTS}</span> p</Done>}
          <InfoButton topic="poang" />
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 short:mt-2.5">
        {parts.map(([label, value, max]) => (
          <div key={label}>
            <div className="h-1.5 overflow-hidden rounded-full bg-field">
              <div className={`h-full rounded-full transition-all duration-500 ${value < max ? 'bg-accent' : 'bg-green-500'}`} style={{ width: `${(value / max) * 100}%` }} />
            </div>
            <p className="mt-1.5 flex flex-wrap justify-between text-xs text-muted tabular-nums tiny:hidden">
              <span>{label}</span>{' '}<span className="font-semibold text-ink">{value} / {max} p</span>
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Före start. Fram till gruppens dag 1 kan appen provas i en omgång från i dag, som nollställs när gruppen börjar. */
function BeforeStart({ data, season, nav }: Props) {
  const left = 1 - season.today;
  const [first] = season.days;
  const { test } = first;
  const trial = beforeGroupStart() && !first.done;
  const start = formatMonth(data.startDate, { weekday: 'long', day: 'numeric', month: 'long' });
  const what = test ? `ett fystest på cirka ${TEST_MINUTES} minuter` : `passet ${getWorkout(data.mode, 1, data.season).name}`;
  const tryOut = async () => {
    if (needsAccount()) return;
    const ok = await askConfirm({
      title: 'Prova appen?',
      body: `Du får en provomgång från i dag. ${test ? 'Fystest, pass' : 'Pass'}, steg och poäng fungerar som vanligt. Natten till ${start} nollställs allt för alla i gruppen. Då börjar du om med dag 1${test ? ' och ett nytt fystest' : ''}.`,
      action: 'Prova', calm: true,
    });
    if (ok) actions.setStartDate(todayKey());
  };
  return (
    <Frame eyebrow={left === 1 ? '1 dag kvar' : `${left} dagar kvar`} done={!!first.done} title={`Start ${formatMonth(data.startDate, { weekday: 'long', day: 'numeric', month: 'short' })}`}
      text={first.done ? 'Dag 1 är redan klar.' : trial ? `Alla i gruppen börjar samma dag. Dag 1 är ${what}. Fram till dess kan du prova appen.` : `Dag 1 är ${what}.`}>
      {test && first.done === 'test'
        ? <button className={secondary} onClick={() => nav.openTest(test)}>Visa resultat</button>
        : trial ? (
          <div className="grid grid-cols-2 gap-2">
            <button className={primary} onClick={tryOut}>Prova appen</button>
            <button className={`${secondary} h-13 short:h-12`} onClick={() => nav.openPass(first.date)}>Se dag 1</button>
          </div>
        ) : <button className={first.done ? secondary : primary} onClick={() => nav.openPass(first.date)}>Se dag 1</button>}
    </Frame>
  );
}

function TodayCard({ data, season, nav }: Props) {
  if (season.today < 1) return <BeforeStart data={data} season={season} nav={nav} />;

  const day = season.days[season.today - 1];
  const eyebrow = `Dag ${day.day} av ${PROGRAM_DAYS}`;
  const line = <DayLine links={links(season.days, season.today)} />;
  const [missed] = missedDays(data, day.date);
  const saved = missed && rescue(data, day.date);
  /** Det äldsta passet som kan tas igen. Bredvid dagens pass, så att allt får plats utan rullning. */
  const catchUp = missed && (
    <button className={`${day.done ? `${primary} text-sm` : `${secondary} h-13 short:h-12`} flex-col gap-0! leading-tight whitespace-nowrap max-[359px]:text-[13px]`} onClick={() => nav.openPass(missed.date)}>
      <span>{saved ? 'Rädda streaken' : `Ta igen ${missed.test ? 'fystestet' : formatDate(missed.date)}`}</span>
      <span className="text-xs font-medium opacity-80">{saved && `${formatDate(missed.date)} · `}{pointsForPass(diffDays(missed.date, day.date))} p</span>
    </button>
  );
  const row = missed ? 'grid grid-cols-[1.25fr_1fr] gap-2' : '';
  const open = `${primary} ${missed ? 'text-sm max-[359px]:text-[13px]' : ''}`;

  const ahead = season.days[season.today];
  const tomorrow = ahead && <Tomorrow day={ahead} data={data} nav={nav} />;
  const { test } = day;
  if (test) {
    return (
      <Frame eyebrow={eyebrow} done={!!day.done} topic="test" line={line} title="Fystest" text={day.done ? undefined : waitsToStart(data) ? 'Dagen du gör testet blir din startdag.' : movedTest(day, data.season) ?? 'Så många du orkar. Bara du ser resultatet.'}
        facts={testFacts()} next={day.done ? tomorrow : undefined}>
        <div className={row}>
          {day.done === 'test'
            ? <button className={`${secondary} ${missed ? 'h-13 short:h-12' : ''}`} onClick={() => nav.openTest(test)}>Visa resultat</button>
            : <button className={open} onClick={() => nav.openPass(day.date)}>Öppna dagens fystest</button>}
          {catchUp}
        </div>
      </Frame>
    );
  }

  const workout = getWorkout(data.mode, day.day, data.season);
  const rest = day.sick && !day.done;
  return (
    <Frame eyebrow={eyebrow} done={!!day.done} status={rest ? 'Sjukdag' : undefined} topic="pass" line={line} title={rest ? 'Vila i dag' : workout.name}
      hook={day.done || rest ? undefined : <Reward data={data} date={day.date} />} facts={workoutFacts(workout)} next={day.done || rest ? tomorrow : undefined}>
      <div className={row}>
        {day.done
          ? <button className={`${secondary} ${missed ? 'h-13 short:h-12' : ''}`} onClick={nav.openExtra}>Öppna extra pass</button>
          : <button className={rest ? secondary : open} onClick={() => nav.openPass(day.date)}>Öppna dagens pass</button>}
        {catchUp}
      </div>
    </Frame>
  );
}

/** Morgondagens pass, i stället för faktarutan när dagens är klart. Samma höjd, så att inget flyttas. */
function Tomorrow({ day, data, nav }: { day: DayState; data: AppData; nav: Nav }) {
  const name = day.test ? 'Fystest' : getWorkout(data.mode, day.day, data.season).name;
  return (
    <button onClick={() => nav.openPass(day.date)} className="mt-3 flex w-full items-center justify-between gap-2 rounded-2xl bg-field py-2.5 pr-3 pl-4 text-left short:mt-2 short:py-2 tiny:py-1.5">
      <span className="flex min-w-0 flex-col">
        <span className="text-[11px] text-muted">I morgon</span>
        <span className="truncate text-[15px] font-bold">{name}</span>
      </span>
      {day.done ? <span className="text-sm font-semibold text-muted">Redan klart</span> : <ChevronRight size={18} strokeWidth={1.75} className="shrink-0 text-muted" />}
    </button>
  );
}

/** Dagens steg. Saknas gårdagens går de att fylla i här, även när en ny säsong har börjat. */
function StepsCard({ data, season }: { data: AppData; season: SeasonState }) {
  const [back, setBack] = useState(false);
  const today = season.today >= 1 && season.today <= PROGRAM_DAYS ? season.days[season.today - 1] : null;
  const before = timeline(data, todayKey()).find((d) => d.date === addDays(todayKey(), -1));
  const missing = !!before && !before.before && data.days[before.date]?.steps === undefined;
  const yesterday = missing && back;
  const day = yesterday ? before : today;
  const counted = Math.min(day?.steps ?? 0, STEP_GOAL);

  return (
    <section className="card p-5 snug:p-4.5 short:p-4 tiny:p-3.5">
      <div className="flex items-center justify-between">
        <h2 className="font-bold"><label htmlFor="steps">Antal steg {yesterday ? 'i går' : 'i dag'}</label></h2>
        <div className="flex items-center gap-2">
          <p className={`text-sm font-bold tabular-nums ${counted < STEP_GOAL ? 'text-accent-text' : 'text-green-700 dark:text-green-500'}`}>{day?.stepPoints ?? 0} / {MAX_STEP_POINTS} p</p>
          <InfoButton topic="steg" />
        </div>
      </div>
      <StepsForm key={day?.date} date={day?.date} logged={day ? data.days[day.date]?.steps : undefined} focus={yesterday} />
      <div role="progressbar" aria-label="Steg mot dagens mål" aria-valuemin={0} aria-valuemax={STEP_GOAL} aria-valuenow={counted}
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-field short:mt-2.5 tiny:hidden">
        <div className={`h-full rounded-full transition-all duration-500 ${counted < STEP_GOAL ? 'bg-accent' : 'bg-green-500'}`} style={{ width: `${(counted / STEP_GOAL) * 100}%` }} />
      </div>
      {missing && (
        /* På de allra lägsta skärmarna får raden inte plats utan rullning. Där används Schema. */
        <div className="mt-1.5 flex justify-end text-xs tiny:mt-1 [@media(max-height:560px)]:hidden">
          <button type="button" onClick={() => setBack(!back)} className="-my-2.5 py-2.5 font-semibold text-ink underline underline-offset-4">
            {yesterday ? 'Tillbaka till i dag' : 'Fyll i gårdagens steg'}
          </button>
        </div>
      )}
    </section>
  );
}
