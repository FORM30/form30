/* Ritad animation som visar rörelsen. Pausar och kan köras i halvt tempo. */
import { useEffect, useRef, useState } from 'react';
import { BY_ID } from '../data/exercises';
import { MOVES } from '../data/moves';
import { FigureShapes, frameOf } from './FigureShapes';

function useLoop(playing: boolean, seconds: number): number {
  const position = useRef(0);
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last = performance.now();
    const step = (now: number) => {
      position.current = (position.current + Math.max(0, now - last) / 1000 / seconds) % 1;
      last = now;
      setPhase(position.current);
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [playing, seconds]);
  return phase;
}

export function FigureAnimation({ id, playing, rate }: { id: string; playing: boolean; rate: number }) {
  const exercise = BY_ID[id];
  const move = MOVES[id];
  const phase = useLoop(playing, (exercise.tempo * (move.reps ?? 1)) / rate);
  return (
    <div className="flex h-full w-full flex-col items-center justify-center p-2">
      <svg viewBox={frameOf(move).viewBox} role="img" aria-label={`Animation av ${exercise.name}`} className="min-h-0 w-full flex-1">
        <FigureShapes move={move} figure={move.at(phase)} />
      </svg>
      {move.hold && <p className="shrink-0 text-xs text-muted">Håll positionen</p>}
    </div>
  );
}
