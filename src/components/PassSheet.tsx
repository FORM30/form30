/* Översikten före start: Starta och valen överst, sedan information. Alla pass och fystest öppnas här, även kommande dagar. */
import { useState } from 'react';
import { Armchair, Hash, Hourglass, Info, Lock, type LucideIcon, Play, Timer } from 'lucide-react';
import type { Mode } from '../types';
import { ADVANCE_DAYS, isOpen, LATE_DAYS, PASS_POINTS, pointsForPass, waitsToStart, type DayState } from '../logic/scoring';
import { unlockAudio } from '../utils/audio';
import { getExtraWorkout, getWorkout, totalSeconds, WARMUP_SECONDS, type Workout } from '../logic/program';
import { EXTRA_NAME } from '../data/activities';
import { formatDate } from '../logic/date';
import { BY_ID, chosen, WARMUP, type Exercise } from '../data/exercises';
import { KINDS, MOMENTS, TEST_MINUTES, TEST_ORDER } from '../data/fitness';
import { actions, useAppData } from '../state/store';
import { needsAccount, useViewing } from '../utils/viewing';
import { ExerciseModal } from './ExerciseLibrary';
import { Facts, type Fact } from './Facts';
import { Done } from './Frame';
import { HealthNotice } from './HealthNotice';
import { Sentences } from './Sentences';
import { Sheet } from './Sheet';
import { StartOptions } from './SoundToggles';

const primary = 'flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-accent text-lg font-bold text-white active:scale-[0.99]';

export const testFacts = (points = PASS_POINTS): Fact[] => [[String(TEST_ORDER.length), 'Övningar'], [`ca ${TEST_MINUTES} min`, 'Tid'], [`${points} p`, 'Poäng']];
/** Det enda man behöver veta före fystestet. */
const TEST_INFO: [LucideIcon, string][] = [
  [Hash, 'Räkna själv hur många du klarar. Går en övning inte alls skriver du 0.'],
  [Hourglass, 'Efter vilan startar nästa övning av sig själv.'],
  [Timer, 'Bara fystestet är så här. Övriga pass går på tid.'],
];
export const workoutFacts = (workout: Workout): Fact[] => {
  const { rounds, count, work, rest } = workout.structure;
  return [[`${rounds} × ${count}`, 'Varv × övningar'], [`${work} / ${rest} s`, 'Arbete / vila'], [`${totalSeconds(workout) / 60} min`, 'Tid']];
};

interface Props {
  /** Utan dag visas Extra pass. */
  day?: DayState;
  season: number;
  mode: Mode;
  /** Dagens nummer i samma säsong. */
  today: number;
  onStart(): void;
  /** Till det fystest som måste göras först. */
  onTest(): void;
  onClose(): void;
}

/** Till den som kom med efter gruppens dag 1 och inte har börjat än. */
const START_TEXT = 'Dagen du gör fystestet blir din startdag. Sedan följer du samma schema som de andra.';
/** Ett missat fystest ligger kvar i stället för dagens pass. Tomt på testets egen dag. */
export const movedTest = (day: DayState, season: number): string | undefined =>
  (day.test && !day.done && (day.test.day !== day.day || day.test.season !== season) ? `Testet från dag ${day.test.day} är inte gjort. Gör det i dag.` : undefined);

export function PassSheet({ day, season, mode, today, onStart, onTest, onClose }: Props) {
  const [selected, setSelected] = useState<Exercise | null>(null);
  const data = useAppData();
  const { warmup, easier, seenHealth } = data;
  const fitness = !!day?.test;
  const locked = !!day?.locked;
  const workout = day ? getWorkout(mode, day.day, season) : getExtraWorkout(mode, today, season);
  const rows = fitness
    ? TEST_ORDER.map((i) => MOMENTS[i]).map((m) => ({ id: m.exercise, name: m.name, note: KINDS[m.kind].note }))
    : workout.exercises.map((id) => ({ id, name: BY_ID[chosen(id, easier)].name, note: null }));
  /** Lättare varianter finns inte för fystest och återhämtning. */
  const variants = !fitness && !workout.calm;
  const allEasier = variants && workout.exercises.every((id) => easier.includes(id));

  const counts = !!day && !day.done && !locked && isOpen(day, today);
  const late = counts && day.day < today;
  /** Ett missat fystest kan göras senare för resultatets skull. Ett kommande kan göras tidigast två dagar i förväg, och inget före dag 1. */
  const startable = !locked && (!fitness || (!day.done && today >= 1 && day.day <= today + ADVANCE_DAYS));
  const moved = day && movedTest(day, season);
  const note = !day ? 'Räknas som extra träning. Ger inga poäng.'
    : locked ? 'Fystestet kommer först, så att du kan följa din utveckling. Passet öppnas när testet är gjort.'
    : fitness && counts && waitsToStart(data) ? START_TEXT
    : moved ? `${moved} Det ersätter dagens pass. Dagen efter är du i fas med schemat igen.`
    : late ? `Räknas på dag ${day.day}, ${formatDate(day.date)}. Ger ${pointsForPass(today - day.day)} p i efterhand.`
    : fitness ? (counts || day.done ? null : startable ? `Det har gått mer än ${LATE_DAYS} dagar. Resultatet sparas, men ger inga poäng.` : today < 1 && day.day === 1 ? 'Fystestet görs tidigast på startdagen.' : 'Fystestet kan göras tidigast två dagar i förväg.')
    : counts ? (day.day === today ? (workout.calm ? 'Lugn rörlighet. Ger 100 p som andra pass.' : 'Du väljer efteråt om det ska sparas.') : `Räknas på dag ${day.day}, ${formatDate(day.date)}.`)
    : day.before ? 'Dagen ligger före din startdag. Passet räknas som extra träning, utan poäng.'
    : day.done ? 'Dagen är redan klar. Körs passet igen räknas det som extra träning, utan poäng.'
    : today < 1 ? 'Omgången har inte börjat. Nu räknas det som extra träning, utan poäng.'
    : day.day > today ? 'Räknas på sin dag tidigast två dagar i förväg. Nu räknas det som extra träning, utan poäng.'
    : `Det har gått mer än ${LATE_DAYS} dagar. Passet räknas som extra träning, utan poäng.`;

  const [notice, setNotice] = useState(false);
  const { on: viewing } = useViewing();
  const start = () => {
    unlockAudio();
    onStart();
  };

  return (
    <>
      <Sheet title={fitness ? 'Fystest' : day ? workout.name : EXTRA_NAME} eyebrow={day ? `Dag ${day.day} · ${formatDate(day.date)}` : 'Extra träning'} onClose={onClose}
        top={startable ? (
          viewing ? <button onClick={needsAccount} className={primary}><Lock size={19} strokeWidth={2} /> Skapa konto för att starta</button> : (
            <button onClick={seenHealth ? start : () => setNotice(true)} className={primary}>
              <Play size={20} strokeWidth={2} /> Starta
            </button>
          )
        ) : locked && <button onClick={onTest} className={primary}>Gör fystestet först</button>}>
        {startable && <StartOptions warmupChoice={!workout.calm || fitness} />}
        {variants && (
          <button role="switch" aria-checked={allEasier} onClick={() => actions.setEasier(workout.exercises, !allEasier)}
            className="card mt-2 flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left">
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Skonsamt pass</span>
              <span className="block text-xs text-muted">Lättare variant av alla övningar, utan hopp</span>
            </span>
            <span aria-hidden className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 ${allEasier ? 'justify-end bg-accent' : 'justify-start bg-ink/20'}`}>
              <span className="size-5 rounded-full bg-white" />
            </span>
          </button>
        )}

        <div className={`mb-2 flex items-center justify-between gap-2 ${startable || variants ? 'mt-6' : ''}`}>
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-muted"><Info size={16} strokeWidth={1.75} /> Info om {fitness ? 'fystestet' : 'passet'}</h3>
          {day?.done && <Done />}
        </div>
        <section className="card px-4 pt-1 pb-4">
          <Facts items={fitness ? testFacts(day.done ? day.passPoints : pointsForPass(today - day.day)) : workoutFacts(workout)} />
          {note && <p className="mt-3 text-xs text-muted">{note}</p>}
          {!fitness && workout.exercises.includes('tricepsdips') && (
            <p className="mt-3 flex items-center gap-2.5 text-[13px]"><Armchair size={16} strokeWidth={1.75} className="shrink-0 text-accent" /> Ta fram en stadig stol till tricepsdips.</p>
          )}
          {fitness && (
            <ul className="mt-3 space-y-2">
              {TEST_INFO.map(([Icon, text]) => (
                <li key={text} className="flex items-center gap-2.5 text-[13px]">
                  <Icon size={16} strokeWidth={1.75} className="shrink-0 text-accent" /> <span><Sentences text={text} /></span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <ol className="card mt-3 divide-y divide-line overflow-hidden">
          {warmup && startable && (fitness || !workout.calm) && (
            <li className="flex min-h-12 items-center gap-3 px-4 py-2 text-sm text-muted">
              <span className="flex-1">Uppvärmning</span>
              <span className="text-xs">{(WARMUP.length * WARMUP_SECONDS) / 60} min</span>
            </li>
          )}
          {rows.map((row, i) => (
            <li key={row.id} className="flex items-center">
              <button onClick={() => setSelected(BY_ID[row.id])} aria-label={`${row.name}, visa animation`} className={`flex min-h-12 min-w-0 flex-1 items-center gap-3 py-2 pl-4 text-left ${variants ? 'pr-1' : 'pr-4'}`}>
                <span className="w-4 shrink-0 text-sm font-bold text-accent-text tabular-nums">{i + 1}</span>
                <span className="min-w-0 flex-1 text-sm font-semibold">{row.name}</span>
                {row.note && <span className="text-xs text-muted">{row.note}</span>}
                <Info size={16} strokeWidth={1.5} className="shrink-0 text-muted" />
              </button>
              {variants && (
                <button role="switch" aria-checked={easier.includes(row.id)} aria-label={`Lättare variant av ${BY_ID[row.id].name}`}
                  onClick={() => actions.setEasier([row.id], !easier.includes(row.id))} className="grid h-12 shrink-0 place-items-center pr-3 pl-1">
                  <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${easier.includes(row.id) ? 'border-accent bg-accent/8' : 'border-line text-muted'}`}>Lättare</span>
                </button>
              )}
            </li>
          ))}
        </ol>
      </Sheet>
      {notice && <HealthNotice onClose={() => setNotice(false)} onAccept={() => { actions.markHealthSeen(); start(); }} />}
      {selected && <ExerciseModal exercise={selected} onClose={() => setSelected(null)} />}
    </>
  );
}
