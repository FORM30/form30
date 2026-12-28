/* Veckans steg, måndag till söndag, med det som Stegbanken har flyttat. */
import { addDays, isoWeek, todayKey } from '../logic/date';
import { STEP_GOAL, type DayState } from '../logic/scoring';
import { InfoButton } from './InfoButton';

const DAYS = ['Mån', 'Tis', 'Ons', 'Tor', 'Fre', 'Lör', 'Sön'];
const STRIPES = 'repeating-linear-gradient(45deg, var(--accent) 0 2px, transparent 2px 5px)';
const number = (n: number) => n.toLocaleString('sv-SE');

/** all: dagarna i alla säsonger, så att veckan visas hel även när en ny säsong börjar mitt i den. */
export function WeekSteps({ all, stepBank }: { all: DayState[]; stepBank: number }) {
  const today = todayKey();
  const { monday } = isoWeek(today);
  const week = DAYS.map((name, i) => ({ name, day: all.find((d) => d.date === addDays(monday, i)) }));
  const days = week.flatMap((w) => (w.day ? [w.day] : []));
  if (days.length === 0) return null;

  const max = Math.max(STEP_GOAL * 1.25, ...days.map((d) => d.steps));
  const height = (steps: number) => `${(steps / max) * 100}%`;
  const moved = days.reduce((sum, d) => sum + d.fromBank, 0);

  return (
    <section className="card p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">Veckans steg</h2>
        <InfoButton topic="steg" />
      </div>
      <div className="relative mt-3 grid h-28 grid-cols-7 gap-2">
        <div aria-hidden className="absolute inset-x-0 border-t border-dashed border-muted" style={{ bottom: height(STEP_GOAL) }} />
        {week.map(({ name, day }) => (
          <div key={name} role="img" className="relative flex h-full flex-col-reverse overflow-hidden rounded-md bg-field/60"
            aria-label={day ? `${name}: ${number(day.steps)} steg, ${number(day.fromBank)} från Stegbanken, ${day.stepPoints} poäng` : `${name}: utanför omgången`}>
            {day && (
              <>
                <div className="shrink-0 bg-accent" style={{ height: height(Math.min(day.steps, STEP_GOAL)) }} />
                <div className="shrink-0" style={{ height: height(day.fromBank), backgroundImage: STRIPES }} />
                <div className="shrink-0 bg-accent/40" style={{ height: height(Math.max(0, day.steps - STEP_GOAL)) }} />
              </>
            )}
          </div>
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-7 gap-2 text-center text-[11px] text-muted">
        {week.map(({ name, day }) => (
          <p key={name}>{name}<b className="block text-ink tabular-nums">{day && day.date <= today ? `${day.stepPoints} p` : '–'}</b></p>
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <li className="flex items-center gap-1.5"><span className="size-3 rounded-sm bg-accent" />Egna steg</li>
        <li className="flex items-center gap-1.5"><span className="size-3 rounded-sm bg-accent/40" />Över {number(STEP_GOAL)}</li>
        <li className="flex items-center gap-1.5"><span className="size-3 rounded-sm" style={{ backgroundImage: STRIPES }} />Från Stegbanken</li>
      </ul>
      <p className="mt-2 text-xs text-muted">
        {moved > 0 ? `${number(moved)} steg har flyttats till svagare dagar. ` : ''}
        {stepBank > 0 ? `${number(stepBank)} steg finns kvar att flytta till och med söndag.` : 'Inget överskott finns kvar just nu.'}
      </p>
    </section>
  );
}
