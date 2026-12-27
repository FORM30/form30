import { useState, type FormEvent, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import type { AppData } from '../types';
import type { Nav } from '../nav';
import { actions, restoreCount } from '../state/store';
import { MAX_DAY_POINTS, MAX_STEP_POINTS, PASS_POINTS, STEP_GOAL, type SeasonState } from '../logic/scoring';
import { getWorkout, isFitnessDay, PROGRAM_DAYS } from '../logic/program';
import { formatDate } from '../logic/date';
import { Facts, type Fact } from '../components/Facts';
import { InfoButton } from '../components/InfoButton';
import { TEST_FACTS, workoutFacts } from '../components/PassSheet';
import { showSaved } from '../components/overlays';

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
    <div className="flex flex-1 flex-col gap-3 short:gap-2">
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
          <p className="text-sm font-bold text-accent tabular-nums">{pass + steps} / {MAX_DAY_POINTS} p</p>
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

function Frame({ eyebrow, done, topic, title, text, facts, children }: {
  eyebrow: string; done?: boolean; topic?: 'pass' | 'test'; title: string; text?: string; facts?: Fact[]; children: ReactNode;
}) {
  return (
    <section className="card p-5 short:p-4 tiny:p-3.5">
      <div className="flex h-6 items-center justify-between">
        <p className="text-sm font-bold text-accent">{eyebrow}</p>
        <div className="flex items-center gap-2">
          {done && (
            <p className="flex items-center gap-1 rounded-full bg-green-600/12 px-2.5 py-1 text-xs font-semibold text-green-700 dark:text-green-400">
              <Check size={14} strokeWidth={2.25} /> Genomfört
            </p>
          )}
          {topic && <InfoButton topic={topic} />}
        </div>
      </div>
      <h1 className="mt-2 text-[26px] leading-tight font-extrabold tracking-tight short:mt-1 short:text-[22px]">{title}</h1>
      {text && <p className="mt-1 text-[13px] text-muted">{text}</p>}
      {facts && <Facts items={facts} />}
      <div className="mt-4 space-y-2 short:mt-3">{children}</div>
    </section>
  );
}

function TodayCard({ data, season, nav }: Props) {
  if (season.today < 1) {
    return (
      <Frame eyebrow="Kommande omgång" title={`Start ${formatDate(data.startDate)}`} text="Startdatum ändras under Schema.">
        <button className={primary} onClick={() => nav.goTo('schema')}>Öppna Schema</button>
      </Frame>
    );
  }

  const day = season.days[season.today - 1];
  const eyebrow = `Dag ${day.day} av ${PROGRAM_DAYS}`;

  if (isFitnessDay(data.mode, day.day)) {
    const testDay = day.day;
    return (
      <Frame eyebrow={eyebrow} done={!!day.done} topic="test" title="Obligatoriskt Fystest" facts={TEST_FACTS}>
        {day.done === 'test'
          ? <button className={secondary} onClick={() => nav.openTest(testDay)}>Visa resultat</button>
          : <button className={primary} onClick={() => nav.openPass(testDay)}>Öppna dagens fystest</button>}
      </Frame>
    );
  }

  const workout = getWorkout(data.mode, day.day);
  return (
    <Frame eyebrow={eyebrow} done={!!day.done} topic="pass" title={workout.name} facts={workoutFacts(workout)}>
      {day.done
        ? <button className={secondary} onClick={nav.openExtra}>Öppna extra pass</button>
        : <button className={primary} onClick={() => nav.openPass(day.day)}>Öppna dagens pass</button>}
    </Frame>
  );
}

function StepsCard({ season }: { data: AppData; season: SeasonState }) {
  const day = season.today >= 1 && season.today <= PROGRAM_DAYS ? season.days[season.today - 1] : null;
  const [value, setValue] = useState(day?.steps ? String(day.steps) : '');
  const fromBank = day ? day.counted - Math.min(day.steps, STEP_GOAL) : 0;

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!day || value === '') return;
    actions.saveSteps(day.date, Number(value));
    (document.activeElement as HTMLElement | null)?.blur();
    showSaved();
  };

  return (
    <section className="card p-5 short:p-4 tiny:p-3.5">
      <div className="flex items-center justify-between">
        <label htmlFor="steps" className="font-bold">Antal steg idag</label>
        <div className="flex items-center gap-2">
          <p className="text-sm font-bold text-accent tabular-nums">{day?.stepPoints ?? 0} / {MAX_STEP_POINTS} p</p>
          <InfoButton topic="steg" />
        </div>
      </div>
      <form onSubmit={save} className="mt-3 flex gap-2 short:mt-2">
        <input id="steps" inputMode="numeric" pattern="[0-9]*" autoComplete="off" enterKeyHint="done"
          placeholder="Ange antal steg" value={value} disabled={!day}
          onChange={(e) => setValue(e.target.value.replace(/\D/g, '').slice(0, 6))}
          className="h-12 min-w-0 flex-1 rounded-2xl bg-field px-4 font-semibold tabular-nums disabled:opacity-50 short:h-11" />
        <button type="submit" disabled={!day || value === ''}
          className="h-12 rounded-2xl bg-ink px-5 font-semibold text-bg disabled:opacity-35 short:h-11">
          Spara
        </button>
      </form>
      <div role="progressbar" aria-label="Steg mot dagens mål" aria-valuemin={0} aria-valuemax={STEP_GOAL} aria-valuenow={day?.counted ?? 0}
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-field short:mt-2.5 tiny:hidden">
        <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${((day?.counted ?? 0) / STEP_GOAL) * 100}%` }} />
      </div>
      {fromBank > 0 && (
        <p className="mt-1.5 text-xs text-muted tabular-nums">{fromBank.toLocaleString('sv-SE')} steg från Stegbanken</p>
      )}
    </section>
  );
}
