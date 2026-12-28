/* Tidsstämpelbaserad timer. Exakt även om webbläsaren glesar ut sina intervall. */
import type { Phase } from './program';

export interface TimerState {
  index: number;
  endsAt: number;
  remaining: number;
  paused: boolean;
  finished: boolean;
}

export const startTimer = (phases: Phase[], now: number): TimerState => ({
  index: 0,
  endsAt: now + phases[0].seconds * 1000,
  remaining: phases[0].seconds * 1000,
  paused: false,
  finished: false,
});

/** Ett pass som redan är genomfört, till exempel när appen öppnas igen. */
export const finishedTimer = (phases: Phase[], now: number): TimerState => ({ index: phases.length - 1, endsAt: now, remaining: 0, paused: false, finished: true });

export function tick(phases: Phase[], s: TimerState, now: number): TimerState {
  if (s.paused || s.finished) return s;
  let { index, endsAt } = s;
  while (now >= endsAt) {
    if (index === phases.length - 1) return { ...s, index, endsAt, remaining: 0, finished: true };
    index++;
    endsAt += phases[index].seconds * 1000;
  }
  return { ...s, index, endsAt, remaining: endsAt - now };
}

export const pause = (s: TimerState, now: number): TimerState =>
  s.paused || s.finished ? s : { ...s, paused: true, remaining: Math.max(0, s.endsAt - now) };

export const resume = (s: TimerState, now: number): TimerState =>
  s.paused ? { ...s, paused: false, endsAt: now + s.remaining } : s;

export function skip(phases: Phase[], s: TimerState, now: number): TimerState {
  if (s.finished) return s;
  if (s.index === phases.length - 1) return { ...s, remaining: 0, finished: true };
  const index = s.index + 1;
  const remaining = phases[index].seconds * 1000;
  return { ...s, index, remaining, endsAt: now + remaining };
}

/** Hoppar direkt till en viss fas, till exempel förbi uppvärmningen. */
export function jumpTo(phases: Phase[], s: TimerState, index: number, now: number): TimerState {
  const remaining = phases[index].seconds * 1000;
  return { ...s, index, remaining, endsAt: now + remaining, finished: false };
}
