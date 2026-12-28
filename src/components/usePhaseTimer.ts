/* Klockan bakom passet och nedvarvningen. Den fortsätter när man byter app och räknar ikapp om telefonen har stoppat sidan. */
import { useEffect, useState } from 'react';
import type { Phase } from '../logic/program';
import * as timer from '../logic/timer';

/** kept: läget när telefonen stängde appen. */
export function usePhaseTimer(phases: Phase[], finished = false, kept?: timer.TimerState) {
  const [state, setState] = useState(() => (kept ? timer.tick(phases, kept, Date.now()) : (finished ? timer.finishedTimer : timer.startTimer)(phases, Date.now())));
  const running = !state.paused && !state.finished;

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setState((s) => timer.tick(phases, s, Date.now())), 100);
    return () => clearInterval(id);
  }, [running, phases]);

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
