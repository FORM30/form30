/* Valfri nedvarvning efter passet. Passet är redan sparat när den börjar. */
import { useEffect, useRef } from 'react';
import { Pause, Play, SkipForward, X } from 'lucide-react';
import { BY_ID } from '../data/exercises';
import { COOLDOWN } from '../logic/program';
import { useAppData } from '../state/store';
import { signal, unlockAudio } from '../utils/audio';
import { useWakeLock } from '../utils/wakeLock';
import { showMessage } from './overlays';
import { PlayerStage, shell } from './PlayerStage';
import { SoundToggles } from './SoundToggles';
import { usePhaseTimer } from './usePhaseTimer';

export function Cooldown({ onClose }: { onClose(): void }) {
  const { beeps } = useAppData();
  const { state, running, phase, seconds, pause, resume, skip } = usePhaseTimer(COOLDOWN);
  const exercise = BY_ID[phase.exercise];
  const half = exercise.sides ? Math.floor(phase.seconds / 2) : 0;
  const pip = (kind: keyof typeof signal) => beeps && signal[kind]();
  useWakeLock(!state.finished);

  useEffect(() => {
    if (!state.finished) return void pip('start');
    pip('rest');
    showMessage('Nedvarvningen är klar.');
    onClose();
  }, [state.index, state.finished]);

  const cue = useRef('');
  useEffect(() => {
    const id = `${state.index}:${seconds}`;
    const swapNow = half > 0 && seconds === half;
    if (!running || (!swapNow && (seconds < 1 || seconds > 3)) || cue.current === id) return;
    cue.current = id;
    pip(swapNow ? 'swap' : 'count');
  }, [seconds, state.index, running]);

  return (
    <div role="dialog" aria-modal="true" aria-label="Nedvarvning" className={`${shell} player gap-2.5`}>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-bold">Nedvarvning</p>
          <p className="text-xs text-muted">Övning {phase.index + 1} av {COOLDOWN.length}</p>
        </div>
        <SoundToggles />
      </div>
      <PlayerStage kind="cooldown" exercise={exercise.id} name={exercise.name} swap={half > 0 && seconds <= half && seconds > half - 4}
        playing={running} time={String(seconds)} left={seconds} progress={1 - state.remaining / (phase.seconds * 1000)} />
      <div className="grid grid-cols-[1fr_1.6fr_1fr] gap-2">
        <button data-back onClick={onClose} className="card flex h-14 flex-col items-center justify-center text-xs font-semibold">
          <X size={20} strokeWidth={1.75} /> Avsluta
        </button>
        <button onClick={state.paused ? () => { unlockAudio(); resume(); } : pause} className="flex h-14 items-center justify-center gap-2 rounded-3xl bg-ink font-bold text-bg">
          {state.paused ? <Play size={20} /> : <Pause size={20} />}
          {state.paused ? 'Fortsätt' : 'Pausa'}
        </button>
        <button onClick={skip} aria-label="Hoppa till nästa" className="card flex h-14 flex-col items-center justify-center text-xs font-semibold">
          <SkipForward size={20} strokeWidth={1.75} /> Nästa
        </button>
      </div>
    </div>
  );
}
