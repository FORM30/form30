/* Vad ett pass ger: raden under Träna innan det är gjort, och sidan när det är genomfört. Den nya länken fylls i innan man sparar. */
import { useMemo, useState } from 'react';
import { Award, Check, TrendingUp } from 'lucide-react';
import { diffDays, formatDate, isoWeek, todayKey } from '../logic/date';
import { getWorkout } from '../logic/program';
import { isIdle, rank } from '../logic/ranking';
import { computeSeason, pointsForPass, type DayState, type SeasonState } from '../logic/scoring';
import { links, overtaken, passLine, reward, seasonOf } from '../logic/today';
import { getData, rescue, withPass } from '../state/store';
import { buildRow, useSync } from '../sync/sync';
import type { AppData } from '../types';
import { CountUp, DayRing } from './Days';
import { Facts, type Fact } from './Facts';
import { shell } from './PlayerStage';
import type { Session } from './WorkoutPlayer';

const primary = 'h-13 w-full rounded-2xl bg-accent font-semibold text-white';

/** Det passet ger, uträknat en gång. Efter att det har sparats ska siffrorna inte ändras medan sidan stängs. */
function useOutcome({ date, mode, late }: Session) {
  const { rows, selfId } = useSync();
  const [{ today, before, after }] = useState(() => {
    const data = getData();
    return { today: todayKey(), before: data, after: withPass(data, date, mode, late) };
  });
  return useMemo(() => {
    const season = seasonOf(after, date, today);
    // Listan kan vara från förra hämtningen. Utan nät och utan lista visas passen som är kvar i stället.
    const others = rows.filter((r) => r.id !== selfId && r.name);
    const mine = buildRow(after, selfId, today);
    const passed = others.length > 0 ? overtaken(others, buildRow(before, selfId, today), mine, today) : [];
    const list = rank([...others, mine], 'Poäng', isoWeek(today).id).filter((r) => r.row === mine || !isIdle(r, today));
    const own = list.find((r) => r.row === mine)!;
    const { streak } = computeSeason(after, today);
    const facts: Fact[] = [
      [`+${pointsForPass(late)} p`, 'Poäng'],
      [`${streak} ${streak === 1 ? 'dag' : 'dagar'}`, 'Streak'],
      // Den som tar igen söndagens pass på en måndag har inga poäng i den nya veckan än.
      others.length > 0 && own.value > 0 ? [`${own.place} av ${list.length}`, 'Plats i veckan'] : [String(season.days.filter((d) => !d.done && d.date > today).length), 'Pass kvar'],
    ];
    return { after, facts, line: passLine(before, after, date, today, passed, others), next: nextUp(season, after, today) };
  }, [rows, selfId, today, before, after, date, late]);
}

/** Det som väntar härnäst: en streak att rädda, dagens pass om det återstår, annars morgondagens. */
function nextUp(season: SeasonState, after: AppData, today: string): string | null {
  const now = season.days.find((d) => d.date === today);
  if (!now) return null;
  const save = rescue(after, today);
  if (save) return `Ta igen ${formatDate(save.date)}, så är din streak ${save.streak} dagar.`;
  const name = (d: DayState) => (d.test ? 'Fystest' : getWorkout(after.mode, d.day, after.season).name);
  if (!now.done && !now.sick) return `Dagens pass återstår: ${name(now)}`;
  const next = season.days[now.day];
  return next && !next.done ? `I morgon: ${name(next)}` : null;
}

/** Vad dagens pass skulle ge just nu, till exempel vem man går om. Visas bara när det är något särskilt. */
export function Reward({ data, date }: { data: AppData; date: string }) {
  const { rows, selfId } = useSync();
  const found = useMemo(() => {
    const today = todayKey();
    const after = withPass(data, date, data.mode);
    return reward(data, after, today, rows.filter((r) => r.id !== selfId && r.name), buildRow(data, selfId, today), buildRow(after, selfId, today));
  }, [data, date, rows, selfId]);
  if (!found) return null;
  const Icon = found.medal ? Award : TrendingUp;
  // På de lägsta skärmarna får raden inte plats utan rullning.
  return <p className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold [@media(max-height:630px)]:hidden"><Icon size={15} strokeWidth={1.75} className="shrink-0 text-accent" /> {found.text}</p>;
}

/** Ringen där dagens länk fylls i. Lika för pass och fystest. data är uppgifterna med passet eller testet genomfört. */
export function FilledRing({ data, date }: { data: AppData; date: string }) {
  const season = seasonOf(data, date, todayKey());
  const all = links(season.days, season.today);
  const count = all.filter((l) => l === 'klar').length;
  return (
    <DayRing links={all} fresh={diffDays(season.days[0].date, date)} className="size-[clamp(120px,25dvh,212px)]">
      <p className="text-[clamp(40px,8.5dvh,72px)] font-extrabold tracking-tight"><CountUp from={count - 1} to={count} /></p>
      <p className="mt-1 text-sm font-semibold text-muted tiny:mt-0 tiny:text-xs">av {all.length}</p>
    </DayRing>
  );
}

function DayPass({ session }: { session: Session }) {
  const { after, facts, line, next } = useOutcome(session);
  return (
    <>
      <FilledRing data={after} date={session.date} />
      <h2 className="mt-5 text-[26px] leading-tight font-extrabold tracking-tight tiny:mt-3 tiny:text-2xl">Pass genomfört</h2>
      <p className="text-muted">{session.workout.name} · Dag {session.day}</p>
      <div className="fade-up w-full">
        <Facts items={facts} card />
        <p className="mt-3 text-[15px] font-semibold tiny:mt-2">{line}</p>
        {next && <p className="mt-0.5 text-sm text-muted">{next}</p>}
      </div>
    </>
  );
}

export function Finish({ session, onSave, onDiscard }: { session: Session; onSave(coolDown: boolean): void; onDiscard(): void }) {
  return (
    <div role="dialog" aria-modal="true" aria-label="Pass genomfört" data-stay="Välj först om passet ska sparas." className={`${shell} text-center`}>
      <div className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto py-1 *:first:mt-auto *:last:mb-auto">
        {session.target === 'day' ? <DayPass session={session} /> : (
          <>
            <span className="grid size-20 shrink-0 place-items-center rounded-full bg-green-600 text-white"><Check size={40} strokeWidth={2} /></span>
            <h2 className="mt-5 text-[26px] leading-tight font-extrabold tracking-tight">Pass genomfört</h2>
            <p className="mt-1 text-muted">Sparas som extra träning. Ger inga poäng.</p>
          </>
        )}
      </div>
      <div className="shrink-0 pt-3">
        <button onClick={() => onSave(false)} className={primary}>Spara pass</button>
        {!session.workout.calm && <button onClick={() => onSave(true)} className="card mt-2 h-13 w-full font-semibold tiny:h-12">Spara och varva ned, 2 min</button>}
        <button onClick={onDiscard} className="mt-1 h-11 w-full text-sm font-semibold text-muted">Spara inte</button>
      </div>
    </div>
  );
}
