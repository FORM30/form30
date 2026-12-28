/* Klockan bakom passet och nedvarvningen. Pausar när appen lämnar förgrunden. */
import { useEffect, useState } from 'react';
import type { Phase } from '../logic/program';
import * as timer from '../logic/timer';

export function usePhaseTimer(phases: Phase[], finished = false) {
  const [state, setState] = useState(() => (finished ? timer.finishedTimer : timer.startTimer)(phases, Date.now()));
  const running = !state.paused && !state.finished;

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setState((s) => timer.tick(phases, s, Date.now())), 100);
    return () => clearInterval(id);
  }, [running, phases]);

  // Tid ska inte räknas utan träning.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') setState((s) => timer.pause(s, Date.now()));
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);

  return {
    state, running,
    phase: phases[state.index],
    seconds: Math.ceil(state.remaining / 1000),
    pause: () => setState((s) => timer.pause(s, Date.now())),
    resume: () => setState((s) => timer.resume(s, Date.now())),
    skip: () => setState((s) => timer.skip(phases, s, Date.now())),
    jumpTo: (index: number) => setState((s) => timer.jumpTo(phases, s, index, Date.now())),
  };
}
