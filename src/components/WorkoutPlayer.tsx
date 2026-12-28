/* Träningsspelare med hög kontrast, ljud, röst och tänd skärm. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Pause, Play, SkipForward, X } from 'lucide-react';
import type { Mode } from '../types';
import { EXTRA_NAME, standardMinutes } from '../data/activities';
import { BY_ID, chosen, WARMUP } from '../data/exercises';
import { buildPhases, clock, inWorkout, totalSeconds, type Workout } from '../logic/program';
import { pointsForPass } from '../logic/scoring';
import { actions, useAppData } from '../state/store';
import { signal, speak, stopSpeech, unlockAudio } from '../utils/audio';
import { clearFinished, clearRunning, readRunning, saveFinished, saveRunning } from '../utils/drafts';
import { canVibrate } from '../utils/platform';
import { useWakeLock } from '../utils/wakeLock';
import { Cooldown } from './Cooldown';
import { PlayerStage, shell } from './PlayerStage';
import { SoundToggles } from './SoundToggles';
import { askConfirm, showSaved } from './overlays';
import { usePhaseTimer } from './usePhaseTimer';

export interface Session {
  id: number;
  /** Var passet sparas: på sin egen dag eller som extra träning. */
  target: 'day' | 'extra';
  workout: Workout;
  mode: Mode;
  date: string;
  day: number;
  /** Antal dagar för sent när passet startades. */
  late?: number;
  /** Passet är redan genomfört. Bara frågan om det ska sparas återstår. */
  finished?: boolean;
}

export function WorkoutPlayer({ session, onClose: close }: { session: Session; onClose(): void }) {
  const { voice, beeps, vibration, warmup, easier } = useAppData();
  const { workout, target } = session;
  const onClose = () => {
    clearFinished();
    clearRunning();
    close();
  };
  /** Passet pågick när telefonen stängde appen. */
  const [kept] = useState(() => {
    const running = readRunning<Session>();
    return running?.session.id === session.id ? running : null;
  });
  const [withWarmup] = useState(kept?.warmup ?? warmup);
  const phases = useMemo(() => buildPhases(workout, withWarmup), [workout, withWarmup]);
  const { state, running, phase, seconds, pause, resume, skip, jumpTo } = usePhaseTimer(phases, session.finished, kept?.timer);
  /** Passet är sparat och nedvarvningen pågår. */
  const [cooling, setCooling] = useState(false);
  const exercise = BY_ID[phase.kind === 'warmup' || workout.calm ? phase.exercise : chosen(phase.exercise, easier)];
  const isEasier = easier.includes(phase.exercise);

  const total = totalSeconds(workout);
  const done = phases.slice(0, state.index).reduce((sum, p) => (inWorkout(p) ? sum + p.seconds : sum), 0)
    + (inWorkout(phase) ? phase.seconds - state.remaining / 1000 : 0);

  useWakeLock(!state.finished);

  const buzz = () => vibration && canVibrate && navigator.vibrate(200);
  const pip = (kind: keyof typeof signal) => beeps && signal[kind]();
  /** Efter tonen, så att de inte ljuder samtidigt. */
  const say = (id: 'kor' | 'vila') => voice && void speak(id, beeps ? 0.5 : 0);

  useEffect(() => {
    if (state.finished) return;
    buzz();
    if (phase.kind === 'work') {
      pip('start');
      say('kor');
    } else if (phase.kind === 'warmup') {
      pip('start');
    } else if (phase.kind !== 'prep') {
      pip('rest');
      say('vila');
    }
  }, [state.index]);

  const half = phase.kind === 'work' && exercise.sides ? Math.floor(phase.seconds / 2) : 0;
  const cue = useRef('');
  useEffect(() => {
    if (!running) return;
    const id = `${state.index}:${seconds}`;
    const swapNow = half > 0 && seconds === half;
    if ((!swapNow && (seconds < 1 || seconds > 3)) || cue.current === id) return;
    cue.current = id;
    pip(swapNow ? 'swap' : 'count');
    if (swapNow) buzz();
  }, [seconds, state.index, running]);

  const save = (coolDown: boolean) => {
    if (target === 'day') actions.completePass(session.date, session.mode, session.late);
    else actions.addActivity({ name: EXTRA_NAME, minutes: standardMinutes(session.mode) });
    clearFinished();
    showSaved();
    if (coolDown) setCooling(true);
    else onClose();
  };

  const recorded = useRef(!!session.finished);
  useEffect(() => {
    if (!state.finished || recorded.current) return;
    recorded.current = true;
    pip('rest');
    saveFinished({ ...session, finished: true });
  }, [state.finished]);

  // Sparas vid varje byte, vid paus och när appen lämnas.
  useEffect(() => {
    if (state.finished) return clearRunning();
    const keep = () => saveRunning({ session, warmup: withWarmup, timer: state });
    keep();
    document.addEventListener('visibilitychange', keep);
    return () => document.removeEventListener('visibilitychange', keep);
  }, [state.index, state.endsAt, state.paused, state.finished]);

  useEffect(() => stopSpeech, []);
  // Efter en omstart kan webbläsaren kräva ett tryck innan ljudet hörs igen.
  useEffect(() => {
    if (!kept) return;
    unlockAudio();
    document.addEventListener('click', unlockAudio, { once: true });
    return () => document.removeEventListener('click', unlockAudio);
  }, []);

  const abort = async () => {
    const wasRunning = running;
    pause();
    const ok = await askConfirm({ title: 'Avbryta passet?', body: 'Passet sparas inte.', action: 'Avbryt passet' });
    if (ok) onClose();
    else if (wasRunning) resume();
  };

  if (cooling) return <Cooldown onClose={onClose} />;

  if (state.finished) {
    return (
      <div role="dialog" aria-modal="true" aria-label="Pass genomfört" data-stay="Välj först om passet ska sparas." className={`${shell} items-center justify-center text-center`}>
        <span className="grid size-20 place-items-center rounded-full bg-green-600 text-white">
          <Check size={40} strokeWidth={2} />
        </span>
        <h2 className="mt-5 text-2xl font-bold">Pass genomfört</h2>
        <p className="mt-1 text-muted">
          {target === 'day' ? `${workout.name} · Dag ${session.day} · +${pointsForPass(session.late)} p` : 'Sparas som extra träning. Ger inga poäng.'}
        </p>
        <button onClick={() => save(false)} className="mt-8 h-13 w-full rounded-2xl bg-accent font-semibold text-white">Spara pass</button>
        {!workout.calm && (
          <button onClick={() => save(true)} className="card mt-2 h-13 w-full font-semibold">Spara och varva ned, 2 min</button>
        )}
        <button onClick={onClose} className="mt-2 h-11 w-full text-sm font-semibold text-muted">Spara inte</button>
      </div>
    );
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={workout.name} className={`${shell} player gap-2.5`} style={{ background: 'var(--bg)' }}>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-bold">{workout.name}</p>
          <p className="text-xs text-muted">
            {phase.kind === 'warmup' ? `Uppvärmning ${phase.index + 1} av ${WARMUP.length}`
              : `Varv ${phase.round} av ${workout.structure.rounds} · Övning ${phase.index + 1} av ${workout.structure.count}`}
          </p>
        </div>
        <SoundToggles />
      </div>

      <PlayerStage kind={phase.kind === 'roundRest' ? 'rest' : phase.kind} exercise={exercise.id} name={exercise.name}
        calm={workout.calm} swap={half > 0 && seconds <= half && seconds > half - 4}
        easier={phase.kind === 'warmup' || workout.calm ? undefined : { on: isEasier, toggle: () => actions.setEasier([phase.exercise], !isEasier) }}
        playing={running} time={String(seconds)} left={seconds} progress={1 - state.remaining / (phase.seconds * 1000)} />

      {phase.kind === 'warmup' && (
        <button onClick={() => jumpTo(WARMUP.length)}
          className="h-12 shrink-0 rounded-2xl bg-sky-600 font-semibold text-white">
          Hoppa över uppvärmningen
        </button>
      )}

      <div>
        <div className="h-1 overflow-hidden rounded-full bg-ink/10">
          <div className="h-full bg-ink" style={{ width: `${(done / total) * 100}%` }} />
        </div>
        <p className="player-note mt-1 text-center text-xs text-muted tabular-nums">Totalt {clock(Math.floor(done))} av {clock(total)}</p>
      </div>

      <div className="grid grid-cols-[1fr_1.6fr_1fr] gap-2">
        <button data-back onClick={abort} className="card flex h-14 flex-col items-center justify-center text-xs font-semibold">
          <X size={20} strokeWidth={1.75} /> Avbryt
        </button>
        <button onClick={state.paused ? () => { unlockAudio(); resume(); } : pause}
          className="flex h-14 items-center justify-center gap-2 rounded-3xl bg-ink font-bold text-bg">
          {state.paused ? <Play size={20} /> : <Pause size={20} />}
          {state.paused ? 'Fortsätt' : 'Pausa'}
        </button>
        <button onClick={skip} aria-label="Hoppa till nästa"
          className="card flex h-14 flex-col items-center justify-center text-xs font-semibold">
          <SkipForward size={20} strokeWidth={1.75} /> Nästa
        </button>
      </div>
    </div>
  );
}
