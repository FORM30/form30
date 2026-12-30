import { useState, type FormEvent } from 'react';
import type { AppData } from '../types';
import type { Nav } from '../nav';
import { actions, restoreCount } from '../state/store';
import { MAX_DAY_POINTS, MAX_STEP_POINTS, PASS_POINTS, pointsForPass, STEP_GOAL, type DayState, type SeasonState } from '../logic/scoring';
import { beforeGroupStart, getWorkout, PROGRAM_DAYS } from '../logic/program';
import { addDays, diffDays, formatDate, formatMonth, todayKey } from '../logic/date';
import { TEST_MINUTES } from '../data/fitness';
import { missedDays, timeline } from '../logic/stats';
import { Frame } from '../components/Frame';
import { InfoButton } from '../components/InfoButton';
import { movedTest, testFacts, workoutFacts } from '../components/PassSheet';
import { askConfirm, showSaved } from '../components/overlays';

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
    <div className="flex flex-1 flex-col gap-3 short:gap-2 wide:grid wide:flex-none wide:grid-cols-2 wide:items-start wide:*:first:row-span-2">
      <TodayCard data={data} season={season} nav={nav} />
      <StepsCard key={`${day?.date}:${restoreCount()}`} data={data} season={season} />
      <PointsCard pass={day?.passPoints ?? 0} steps={day?.stepPoints ?? 0} />
    </div>
  );
}

/** Dagens poäng uppdelade på pass och steg, i proportion till vad de kan ge. */
function PointsCard({ pass, steps }: { pass: number; steps: number }) {
  const parts: [string, number, number][] = [['Pass', pass, PASS_POINTS], ['Steg', steps, MAX_STEP_POINTS]];
  return (
    <section className="card p-5 short:p-4 tiny:p-3.5">
      <div className="flex items-center justify-between whitespace-nowrap">
        <h2 className="font-bold">Dagens poäng</h2>
        <div className="flex items-center gap-2">
          <p className="text-sm font-bold text-accent-text tabular-nums">{pass + steps} / {MAX_DAY_POINTS} p</p>
          <InfoButton topic="poang" />
        </div>
      </div>
      <div className="mt-3 grid grid-cols-[2fr_1fr] gap-2 short:mt-2.5">
        {parts.map(([label, value, max]) => (
          <div key={label}>
            <div className="h-1.5 overflow-hidden rounded-full bg-field">
              <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${(value / max) * 100}%` }} />
            </div>
            <p className="mt-1.5 text-xs text-muted tabular-nums tiny:hidden">{label} {value} / {max}</p>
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
  const [missed] = missedDays(data, day.date);
  /** Det äldsta passet som kan tas igen. Bredvid dagens pass, så att allt får plats utan rullning. */
  const catchUp = missed && (
    <button className={`${day.done ? `${primary} text-sm` : `${secondary} h-13 short:h-12`} flex-col gap-0! leading-tight whitespace-nowrap max-[359px]:text-[13px]`} onClick={() => nav.openPass(missed.date)}>
      <span>Ta igen {missed.test ? 'fystestet' : formatDate(missed.date)}</span>
      <span className="text-xs font-medium opacity-80">{pointsForPass(diffDays(missed.date, day.date))} p</span>
    </button>
  );
  const row = missed ? 'grid grid-cols-[1.25fr_1fr] gap-2' : '';
  const open = `${primary} ${missed ? 'text-sm max-[359px]:text-[13px]' : ''}`;

  const { test } = day;
  if (test) {
    return (
      <Frame eyebrow={eyebrow} done={!!day.done} topic="test" title="Fystest" text={movedTest(day, data.season) ?? 'Så många du orkar. Bara du ser resultatet.'} facts={testFacts()}>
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
  return (
    <Frame eyebrow={eyebrow} done={!!day.done} topic="pass" title={workout.name} facts={workoutFacts(workout)}>
      <div className={row}>
        {day.done
          ? <button className={`${secondary} ${missed ? 'h-13 short:h-12' : ''}`} onClick={nav.openExtra}>Öppna extra pass</button>
          : <button className={open} onClick={() => nav.openPass(day.date)}>Öppna dagens pass</button>}
        {catchUp}
      </div>
    </Frame>
  );
}

/** Dagens steg. Saknas gårdagens går de att fylla i här, även när en ny säsong har börjat. */
function StepsCard({ data, season }: { data: AppData; season: SeasonState }) {
  const [back, setBack] = useState(false);
  const today = season.today >= 1 && season.today <= PROGRAM_DAYS ? season.days[season.today - 1] : null;
  const before = timeline(data, todayKey()).find((d) => d.date === addDays(todayKey(), -1));
  const missing = !!before && data.days[before.date]?.steps === undefined;
  const yesterday = missing && back;
  const day = yesterday ? before : today;
  const counted = Math.min(day?.steps ?? 0, STEP_GOAL);

  return (
    <section className="card p-5 short:p-4 tiny:p-3.5">
      <div className="flex items-center justify-between">
        <label htmlFor="steps" className="font-bold">Antal steg {yesterday ? 'igår' : 'idag'}</label>
        <div className="flex items-center gap-2">
          <p className="text-sm font-bold text-accent-text tabular-nums">{day?.stepPoints ?? 0} / {MAX_STEP_POINTS} p</p>
          <InfoButton topic="steg" />
        </div>
      </div>
      <StepsForm key={day?.date} day={day} focus={yesterday} />
      <div role="progressbar" aria-label="Steg mot dagens mål" aria-valuemin={0} aria-valuemax={STEP_GOAL} aria-valuenow={counted}
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-field short:mt-2.5 tiny:hidden">
        <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${(counted / STEP_GOAL) * 100}%` }} />
      </div>
      {missing && (
        /* På de allra lägsta skärmarna får raden inte plats utan rullning. Där används Schema. */
        <div className="mt-1.5 flex justify-end text-xs tiny:mt-1 [@media(max-height:560px)]:hidden">
          <button type="button" onClick={() => setBack(!back)} className="-my-2.5 py-2.5 font-semibold text-ink underline underline-offset-4">
            {yesterday ? 'Tillbaka till idag' : 'Fyll i gårdagens steg'}
          </button>
        </div>
      )}
    </section>
  );
}

function StepsForm({ day, focus }: { day: DayState | null; focus: boolean }) {
  const [value, setValue] = useState(day?.steps ? String(day.steps) : '');
  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!day || value === '') return;
    actions.saveSteps(day.date, Number(value));
    (document.activeElement as HTMLElement | null)?.blur();
    showSaved();
  };
  return (
    <form onSubmit={save} className="mt-3 flex gap-2 short:mt-2">
      <input id="steps" inputMode="numeric" pattern="[0-9]*" autoComplete="off" enterKeyHint="done" autoFocus={focus}
        placeholder="Ange antal steg" value={value} disabled={!day}
        onChange={(e) => setValue(e.target.value.replace(/\D/g, '').slice(0, 6))}
        className="h-12 min-w-0 flex-1 rounded-2xl bg-field px-4 font-semibold tabular-nums disabled:opacity-50 short:h-11" />
      <button type="submit" disabled={!day || value === ''}
        className="h-12 rounded-2xl bg-ink px-5 font-semibold text-bg disabled:opacity-35 short:h-11">
        Spara
      </button>
    </form>
  );
}
