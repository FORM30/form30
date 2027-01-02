import { useState } from 'react';
import { Award, ChevronRight, Download, Lock, LockOpen } from 'lucide-react';
import type { AppData, TestDay } from '../types';
import type { Nav } from '../nav';
import { ADVANCE_DAYS, isOpen, ownSeason, type SeasonState } from '../logic/scoring';
import { WeekSteps } from '../components/WeekSteps';
import { PROGRAM_DAYS, TEST_DAYS, testDays } from '../logic/program';
import { MOMENTS, TEST_ORDER } from '../data/fitness';
import { improvement, sinceStart, withBaseline } from '../logic/fitness';
import { addDays, formatDate, isoWeek, todayKey } from '../logic/date';
import { computeStats, timeline, extraSessions } from '../logic/stats';
import { weeklyStepAverages } from '../logic/steps';
import { MedalGrid } from '../components/Medals';
import { ThenNow } from '../components/ThenNow';
import { TrailMap } from '../components/TrailMap';
import { Statistics } from '../components/Statistics';
import { ExampleNote } from '../components/Viewing';
import { BodyLog } from '../components/BodyLog';
import { bodyLogVisible } from '../logic/body';
import { finishedSeasons } from '../logic/diploma';
import { links } from '../logic/today';
import { DayRing } from '../components/Days';
import { renderReport } from '../utils/report';
import { saveFile } from '../utils/download';
import { needsAccount } from '../utils/viewing';
import { showMessage } from '../components/overlays';

const SUBTABS = ['Översikt', 'Utmärkelser', 'Fystest'] as const;

interface Props {
  data: AppData;
  season: SeasonState;
  nav: Nav;
  /** Uppgifterna är påhittade och visas i visningsläget. */
  example?: boolean;
}

export function ProgressTab(props: Props) {
  const [sub, setSub] = useState<(typeof SUBTABS)[number]>('Översikt');
  return (
    <div className="space-y-3 wide:columns-2 wide:gap-3 wide:*:break-inside-avoid">
      <div role="tablist" aria-label="Utveckling" className="grid grid-cols-3 gap-1.5 py-1 wide:[column-span:all]">
        {SUBTABS.map((item) => (
          <button key={item} role="tab" aria-selected={item === sub} onClick={() => setSub(item)}
            className={`h-10 rounded-full text-sm font-semibold ${item === sub ? 'bg-ink text-bg' : 'border border-line bg-card text-muted'}`}>
            {item}
          </button>
        ))}
      </div>
      {props.example && <ExampleNote />}
      {sub === 'Översikt' && <Overview {...props} />}
      {sub === 'Utmärkelser' && <MedalGrid stats={computeStats(props.data, todayKey())} />}
      {sub === 'Fystest' && <><ThenNow data={props.data} /><Tests {...props} /><History data={props.data} /></>}
    </div>
  );
}

function Overview({ data, season, nav }: Props) {
  const exportReport = async () => {
    if (needsAccount()) return;
    try {
      const blob = await renderReport(data, season);
      if (!(await saveFile(`fysstark-rapport-sasong-${data.season}.png`, blob, { share: true }))) {
        showMessage('Bilden sparades inte.');
      }
    } catch {
      showMessage('Bilden kunde inte skapas.');
    }
  };

  const today = todayKey();
  const days = timeline(data, today);
  const stats = computeStats(data, today);
  const left = PROGRAM_DAYS - Math.min(PROGRAM_DAYS, Math.max(0, season.today));
  /** Samma snitt som i topplistans Steg. */
  const weekSteps = weeklyStepAverages(data, today)[isoWeek(today).id] ?? 0;
  return (
    <>
      <section className="flex items-center justify-between gap-3 rounded-3xl bg-dark p-5 text-white">
        <div className="min-w-0">
          <p className="text-sm text-zinc-400">Totalpoäng · Säsong {data.season}</p>
          <p className="mt-1 text-5xl font-extrabold tabular-nums">{season.points.toLocaleString('sv-SE')}</p>
          <p className="mt-1 text-sm text-zinc-400">{season.passes} av {season.days.filter((d) => !d.before).length} pass genomförda</p>
        </div>
        <DayRing links={links(season.days, season.today)} className="size-25 max-[359px]:size-20">
          <p className="text-[26px] font-extrabold tabular-nums max-[359px]:text-xl">{left}</p>
          <p className="mt-0.5 text-[10px] font-semibold text-zinc-400">{left === 1 ? 'dag kvar' : 'dagar kvar'}</p>
        </DayRing>
      </section>
      <div className="grid grid-cols-2 gap-3">
        <section className="card p-4">
          <p className="text-xs text-muted">Veckans stegsnitt</p>
          <p className="mt-1 text-xl font-extrabold tabular-nums">{weekSteps.toLocaleString('sv-SE')} steg</p>
        </section>
        <button onClick={nav.openTraining} className="card p-4 text-left">
          <p className="text-xs text-muted">Extra träning</p>
          <p className="mt-1 text-xl font-extrabold tabular-nums">{extraSessions(data).length} pass</p>
        </button>
      </div>
      <WeekSteps all={days} />
      <TrailMap steps={stats.totalSteps} />
      <Statistics stats={stats} days={days} />
      <button onClick={exportReport} className="card flex h-13 w-full items-center justify-center gap-2 font-semibold">
        <Download size={18} strokeWidth={1.75} /> Exportera Månadsrapport (PNG)
      </button>
      {finishedSeasons(data, today).reverse().map((s) => (
        <button key={s} onClick={() => nav.openDiploma(s)} className="card flex min-h-14 w-full items-center gap-3 px-4 text-left">
          <Award size={20} strokeWidth={1.6} className="shrink-0 text-accent" />
          <span className="flex-1 font-semibold">Diplom · Säsong {s}</span>
          <ChevronRight size={18} strokeWidth={1.6} className="shrink-0 text-muted" />
        </button>
      ))}
      {season.nextSeasonVisible && (
        <section className="flex items-center gap-4 rounded-3xl bg-dark p-5 text-white">
          <LockOpen size={24} strokeWidth={1.5} className="shrink-0 text-accent" />
          <div>
            <h2 className="font-bold">Säsong {data.season + 1} är upplåst</h2>
            <p className="mt-0.5 text-sm text-zinc-400">Fortsätter av sig själv {formatDate(addDays(data.startDate, PROGRAM_DAYS))}.</p>
          </div>
        </section>
      )}
      {data.history.length > 0 && (
        <section className="card p-4">
          <h2 className="font-bold">Tidigare säsonger</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {data.history.map((h) => (
              <li key={h.season} className="flex justify-between">
                <span>Säsong {h.season}</span>
                <span className="tabular-nums">{h.points.toLocaleString('sv-SE')} p · {h.passes} pass</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {bodyLogVisible(data) && <BodyLog data={data} nav={nav} />}
    </>
  );
}

function Tests({ data, season, nav }: Props) {
  if (data.mode === 'barn') {
    return <p className="card p-4 text-sm">Fystestet genomförs i vuxenläge. Byt träningsläge under Profil.</p>;
  }
  return (
    <ul className="space-y-2">
      {TEST_DAYS.filter((day) => data.fitness[day] || testDays(data.mode, ownSeason(data)).includes(day)).map((day: TestDay) => {
        const done = !!data.fitness[day];
        /** Ett missat test ligger på en senare dag tills det är gjort. */
        const on = season.days.find((d) => d.test?.day === day && d.test.season === data.season) ?? season.days[day - 1];
        // Ett test från tiden innan man kom med visas inte.
        if (!done && on.before) return null;
        const locked = !done && season.today < on.day && !isOpen(on, season.today);
        return (
          <li key={day}>
            <button disabled={locked} onClick={() => (done ? nav.openTest({ season: data.season, day }) : nav.openPass(on.date))} className="card flex w-full items-center gap-3 p-4 text-left disabled:opacity-55">
              <span className="min-w-0 flex-1">
                <span className="block font-bold">Dag {day}</span>
                <span className="block text-xs text-muted">
                  {formatDate(on.date)} · {done ? 'Genomfört' : locked ? `Öppnas dag ${Math.max(1, day - ADVANCE_DAYS)}` : 'Ej genomfört'}
                </span>
              </span>
              {locked ? <Lock size={18} strokeWidth={1.6} /> : <ChevronRight size={18} strokeWidth={1.6} />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

const unit = (i: number) => (MOMENTS[i].unit === 's' ? ' (s)' : '');

/** Utvecklingen över alla säsonger. Visas från säsong 2. */
function SinceStart({ data }: { data: AppData }) {
  const rows = sinceStart(data);
  if (rows.length === 0) return null;
  return (
    <>
      <h2 className="pt-2 font-bold">Sedan starten</h2>
      <div className="card overflow-hidden">
        <table className="w-full table-fixed text-sm">
          <thead>
            <tr className="border-b border-line text-xs text-muted">
              <th className="w-[38%] py-3 pl-4 text-left font-semibold">Övning</th>
              {['Första', 'Bästa', 'Senaste'].map((name) => <th key={name} className="pr-2 text-right font-semibold last:pr-4">{name}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ moment, first, best, last }) => {
              const change = first > 0 ? Math.round(((last - first) / first) * 100) : null;
              return (
                <tr key={moment} className="border-b border-line last:border-0">
                  <th className="py-3 pl-4 text-left text-[13px] leading-tight font-medium">{MOMENTS[moment].short}{unit(moment)}</th>
                  <td className="pr-2 text-right align-middle font-bold tabular-nums">{first}</td>
                  <td className="pr-2 text-right align-middle font-bold tabular-nums">{best}</td>
                  <td className="pr-4 text-right align-middle tabular-nums"><span className="block font-bold">{last}</span><Change percent={change} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Change({ percent }: { percent: number | null }) {
  if (percent === null) return null;
  return (
    <span className={`block text-[11px] font-semibold ${percent > 0 ? 'text-green-700 dark:text-green-500' : percent < 0 ? 'text-red-600' : 'text-muted'}`}>
      {percent > 0 ? '+' : percent < 0 ? '−' : ''}{Math.abs(percent)} %
    </span>
  );
}

function History({ data }: { data: AppData }) {
  const fitness = withBaseline(data);
  /** Från säsong 2 har dag 1 inget eget test. Då visas det senaste resultatet från förra säsongen. */
  const carried = !!fitness[1] && !data.fitness[1];
  if (!TEST_DAYS.some((d) => fitness[d])) return null;
  return (
    <>
      <h2 className="pt-2 font-bold wide:break-before-column">Resultat</h2>
      <div className="card overflow-hidden">
        <table className="w-full table-fixed text-sm">
          <thead>
            <tr className="border-b border-line text-xs text-muted">
              <th className="w-[38%] py-3 pl-4 text-left font-semibold">Övning</th>
              {TEST_DAYS.map((d) => <th key={d} className="pr-2 text-right font-semibold last:pr-4">{d === 1 && carried ? 'Start' : `Dag ${d}`}</th>)}
            </tr>
          </thead>
          <tbody>
            {TEST_ORDER.map((i) => [i, MOMENTS[i]] as const).map(([i, moment]) => (
              <tr key={moment.name} className="border-b border-line last:border-0">
                <th className="py-3 pl-4 text-left text-[13px] leading-tight font-medium">
                  {moment.short}{unit(i)}
                </th>
                {TEST_DAYS.map((d) => {
                  const value = fitness[d]?.values[i];
                  return (
                    <td key={d} className="pr-2 text-right align-middle tabular-nums last:pr-4">
                      <span className="block font-bold">{value ?? '–'}</span>
                      <Change percent={improvement(fitness, d, i)} />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {carried && <p className="text-center text-xs text-muted">Start är ditt senaste resultat från förra säsongen.</p>}
      <SinceStart data={data} />
      <p className="flex items-center justify-center gap-1.5 text-xs text-muted">
        <Lock size={13} strokeWidth={1.75} /> Privat. Visas bara för dig.
      </p>
    </>
  );
}
