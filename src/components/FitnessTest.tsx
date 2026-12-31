/* Fystestet: en övning i taget. Man räknar själv och skriver in antalet. Efter vilan startar nästa övning av sig själv. */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, Pause, Play, SkipForward, X } from 'lucide-react';
import { KINDS, MOMENTS, TEST_LEAD_SECONDS, TEST_ORDER, TEST_REST_SECONDS, TEST_WORK_SECONDS } from '../data/fitness';
import { actions, useAppData } from '../state/store';
import type { TestDay, TestRef } from '../types';
import { BY_ID, WARMUP } from '../data/exercises';
import { gains, testDate, testResult, withBaseline } from '../logic/fitness';
import { formatDate, todayKey } from '../logic/date';
import { PASS_POINTS, pointsForPass } from '../logic/scoring';
import { clock, PROGRAM_DAYS, TEST_DAYS, WARMUP_SECONDS } from '../logic/program';
import { seasonOf } from '../logic/today';
import { signal, speak, stopSpeech, unlockAudio } from '../utils/audio';
import { canVibrate } from '../utils/platform';
import { useWakeLock } from '../utils/wakeLock';
import { Facts } from './Facts';
import { FilledRing } from './Finish';
import { askConfirm, showSaved, useSaving } from './overlays';
import { PlayerStage, shell, StageHeader } from './PlayerStage';
import { Sentences } from './Sentences';
import { Sheet } from './Sheet';

const draftKey = (season: number, day: TestDay) => `form30:fystest:${season}:${day}`;

/** Resultat från en äldre version kan sakna de sista övningarna. */
const fill = (values: (string | number)[]) => MOMENTS.map((_, i) => String(values[i] ?? ''));

function readDraft(key: string): string[] | null {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null');
    return Array.isArray(value) ? fill(value) : null;
  } catch {
    return null;
  }
}

const isComplete = (values: string[]): boolean => TEST_ORDER.every((i) => values[i] !== '');

/** Alla övningar är ifyllda men testet är inte sparat, till exempel om en äldre version stängdes på sista sidan. */
export const isFilledIn = ({ season, day }: TestRef): boolean => isComplete(readDraft(draftKey(season, day)) ?? fill([]));

/** warmup: uppvärmning. rest: vila, sedan startar övningen. work: övningen pågår. result: resultatet skrivs in medan vilan räknas. done: testet är sparat för första gången. */
type Stage = 'warmup' | 'rest' | 'work' | 'result' | 'summary' | 'done';

const primary = 'flex h-14 items-center justify-center gap-2 rounded-3xl bg-accent font-bold text-white disabled:opacity-40';

/** start: börja direkt efter översikten, med eller utan uppvärmning. Utan start visas de sparade resultaten. */
export function FitnessTest({ day, season, late, date, start: begin, onClose }: {
  day: TestDay; season: number; /** Antal dagar för sent. */ late: number; /** Dagen vars pass testet ersätter. */ date?: string;
  start?: 'uppvarmning' | 'direkt'; onClose(): void;
}) {
  const data = useAppData();
  const { voice, beeps, vibration } = data;
  const saved = testResult(data, { season, day });
  const key = draftKey(season, day);
  /** Ett sparat test visas utan fält. Siffrorna ändras först efter Ändra resultat. */
  const viewing = !!saved && !begin;
  const [editing, setEditing] = useState(!viewing);
  const [values, setValues] = useState<string[]>(() => (viewing ? fill(saved.values) : readDraft(key) ?? fill([])));
  const firstEmpty = TEST_ORDER.findIndex((i) => values[i] === '');
  /** Platsen i testet. index är platsen i de sparade resultaten. */
  const [place, setPlace] = useState(Math.max(0, firstEmpty));
  const index = TEST_ORDER[place];
  // Ett påbörjat test fortsätter med en kort vila, så att man hinner se vad som kommer.
  const [stage, setStage] = useState<Stage>(firstEmpty < 0 || viewing ? 'summary' : begin === 'uppvarmning' ? 'warmup' : begin && !firstEmpty ? 'work' : 'rest');
  /** När nuvarande steg började, och när den senaste vilan började. */
  const [startedAt, setStartedAt] = useState(Date.now);
  const [restFrom, setRestFrom] = useState<number | null>(() => (stage === 'rest' ? Date.now() - (TEST_REST_SECONDS - TEST_LEAD_SECONDS) * 1000 : null));
  /** Står stilla under en paus. */
  const [now, setNow] = useState(Date.now);
  const pausedAt = useRef<number | null>(null);
  const [paused, setPaused] = useState(false);

  const moment = MOMENTS[index];
  const { task, banner } = KINDS[moment.kind];
  const countdown = moment.kind === 'minut';
  /** Nästa övning utan resultat. Ett test som påbörjades i en äldre version kan ha gjorts i en annan ordning. */
  const next = TEST_ORDER.findIndex((i, at) => at > place && values[i] === '');
  const last = next < 0;
  const elapsed = Math.max(0, now - startedAt) / 1000;
  const restLeft = restFrom === null ? 0 : Math.ceil(TEST_REST_SECONDS - (now - restFrom) / 1000);
  /** Stegen som går att pausa. */
  const active = stage === 'warmup' || stage === 'rest' || stage === 'work';
  const ticking = (active && !paused) || (stage === 'result' && restFrom !== null);

  const saving = useSaving();
  useWakeLock(stage !== 'summary' && stage !== 'done');
  useEffect(() => stopSpeech, []);

  useEffect(() => {
    if (!ticking) return;
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, [ticking]);

  const buzz = () => vibration && canVibrate && navigator.vibrate(200);
  const pip = (kind: keyof typeof signal) => beeps && signal[kind]();
  const say = (id: 'kor' | 'vila') => voice && void speak(id, beeps ? 0.5 : 0);

  const pause = () => {
    if (pausedAt.current !== null) return;
    pausedAt.current = Date.now();
    setNow(pausedAt.current);
    setPaused(true);
  };
  /** Tiden som gick under pausen räknas inte. */
  const resume = () => {
    if (pausedAt.current === null) return;
    const at = Date.now();
    const gap = at - pausedAt.current;
    pausedAt.current = null;
    setStartedAt((t) => t + gap);
    setRestFrom((t) => (t === null ? null : t + gap));
    setNow(at);
    setPaused(false);
  };

  // Öppnat utan att man har tryckt på Starta.
  useEffect(() => {
    if (!begin && stage === 'rest') pause();
  }, []);

  const enter = (next: Stage, at = Date.now()) => {
    pausedAt.current = null;
    setPaused(false);
    setStartedAt(at);
    setNow(at);
    setStage(next);
  };

  const start = () => {
    unlockAudio();
    enter('work');
  };

  /** Fortsätter vilan. Minst tio sekunder återstår alltid, så att nästa övning inte startar oväntat. */
  const rest = () => {
    const at = Date.now();
    const latest = at - (TEST_REST_SECONDS - TEST_LEAD_SECONDS) * 1000;
    setRestFrom((t) => Math.max(t ?? latest, latest));
    enter('rest', at);
  };

  const finish = () => {
    if (moment.kind === 'tid') setValue(index, String(Math.floor(((pausedAt.current ?? Date.now()) - startedAt) / 1000)));
    enter('result');
    buzz();
    pip('rest');
    // Vilan räknas från att minuten tog slut, även om telefonen hade stoppat sidan just då.
    setRestFrom(last ? null : Math.min(Date.now(), countdown ? startedAt + TEST_WORK_SECONDS * 1000 : Infinity));
    if (!last) say('vila');
  };

  // Nedräkning, start och stopp. Varje signal ges en gång.
  const warmIndex = Math.min(WARMUP.length - 1, Math.floor(elapsed / WARMUP_SECONDS));
  const left = stage === 'warmup' ? Math.ceil(WARMUP_SECONDS * WARMUP.length - elapsed)
    : stage === 'rest' ? restLeft
    : stage === 'work' && countdown ? Math.ceil(TEST_WORK_SECONDS - elapsed) : undefined;
  const cue = useRef('');
  useEffect(() => {
    if (left === undefined) return;
    if (left <= 0) {
      if (stage === 'work') finish();
      else enter('work');
      return;
    }
    const id = `${index}:${stage}:${left}`;
    // I uppvärmningen räknas varje övning ner för sig.
    const count = stage === 'warmup' ? ((left - 1) % WARMUP_SECONDS) + 1 : left;
    if (count > 3 || cue.current === id) return;
    cue.current = id;
    pip('count');
  }, [left, stage]);

  useEffect(() => {
    if (stage === 'warmup') pip('start');
  }, [stage, warmIndex]);

  useEffect(() => {
    if (stage !== 'work') return;
    buzz();
    pip('start');
    say('kor');
  }, [stage]);

  const setValue = (i: number, raw: string) => {
    const value = raw.replace(/\D/g, '').slice(0, 4);
    setValues((old) => {
      const next = old.map((v, j) => (j === i ? value : v));
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch { /* Utkastet är en bekvämlighet. */ }
      return next;
    });
  };

  const clearDraft = () => {
    try {
      localStorage.removeItem(key);
    } catch { /* Se ovan. */ }
  };

  const submitResult = (event: FormEvent) => {
    event.preventDefault();
    if (values[index] === '') return;
    // Efter den sista övningen sparas testet direkt, så att det inte går att missa.
    if (last) return complete ? save() : setStage('summary');
    setPlace(next);
    rest();
  };

  const complete = isComplete(values);
  const save = () => {
    actions.saveFitness(day, values.map(Number), late, season, date);
    clearDraft();
    showSaved();
    setEditing(false);
    setStage(viewing ? 'summary' : 'done');
  };
  /** Tillbaka till de sparade siffrorna. */
  const discard = () => {
    clearDraft();
    setValues(fill(saved?.values ?? []));
    setEditing(false);
  };

  const abort = async () => {
    const running = active && !paused;
    if (running) pause();
    const body = viewing ? 'Ditt sparade resultat ligger kvar.' : 'Ifyllda resultat finns kvar, så att du kan fortsätta senare.';
    const ok = await askConfirm({ title: 'Avbryta fystestet?', body, action: 'Avbryt testet' });
    if (ok && viewing) clearDraft();
    if (ok) onClose();
    else if (running) resume();
  };

  const restart = async () => {
    const body = viewing ? 'Ditt sparade resultat ligger kvar tills du har sparat det nya.' : 'Alla ifyllda resultat nedan rensas.';
    const ok = await askConfirm({ title: 'Börja om testet?', body, action: 'Börja om' });
    if (!ok) return;
    clearDraft();
    setValues(MOMENTS.map(() => ''));
    setPlace(0);
    setRestFrom(null);
    rest();
  };

  // Avslutet väntar tills "Sparat!" har försvunnit.
  if (stage === 'done' && !saving) {
    const results = withBaseline(data, season, season === data.season ? data.fitness : data.history.find((h) => h.season === season)?.fitness ?? {});
    const first = !TEST_DAYS.some((d) => d < day && results[d]);
    const next = TEST_DAYS.find((d) => d > day);
    const points = date ? PASS_POINTS : pointsForPass(late);
    const own = testDate(data, { season, day });
    /** Det som har gått framåt mest sedan förra testet, högst tre övningar. */
    const better = gains(results, day).slice(0, 3);
    const text = [
      ...(day === PROGRAM_DAYS ? [`Du har genomfört ${seasonOf(data, own, todayKey()).passes} av ${PROGRAM_DAYS} dagar.`] : []),
      ...(first ? ['Nu har du ett startvärde.'] : better.length === 0 ? ['Under Utveckling ser du skillnaden mot förra testet.'] : []),
      ...(next ? [`Samma test görs igen dag ${next}, ${formatDate(testDate(data, { season, day: next }))}.`] : []),
      ...(next && first ? ['Då ser du hur du har utvecklats.'] : []),
    ].join(' ');
    return (
      <div role="dialog" aria-modal="true" aria-label="Fystestet är klart" className={`${shell} text-center`}>
        <div className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto py-1 *:first:mt-auto *:last:mb-auto">
          <FilledRing data={data} date={date ?? own} />
          <h2 className="mt-5 text-[26px] leading-tight font-extrabold tracking-tight tiny:mt-3 tiny:text-2xl">Fystestet är klart</h2>
          {points > 0 && <p className="text-muted">Dag {day} · +{points} p</p>}
          {better.length > 0 && (
            <div className="fade-up w-full">
              <p className="mt-4 text-[15px] font-semibold tiny:mt-2">Bättre än förra testet</p>
              <Facts items={better.map(({ moment, more }) => [`+${more}${MOMENTS[moment].unit === 's' ? ' s' : ''}`, MOMENTS[moment].short])} card />
            </div>
          )}
          <p className="mt-4 max-w-80 tiny:mt-2"><Sentences text={text} /></p>
        </div>
        <button data-back onClick={onClose} className="mt-3 h-13 w-full shrink-0 rounded-2xl bg-accent font-semibold text-white">Klar</button>
      </div>
    );
  }

  if (stage === 'summary' && saved && !editing) {
    const at = Date.parse(saved.savedAt);
    return (
      <Sheet title={`Fystest · Dag ${day}`} onClose={onClose}>
        <p className="mb-3 text-sm text-muted">{at > 0 && `Sparat ${formatDate(todayKey(new Date(at)))}. `}Bara du ser resultatet.</p>
        <dl className="card divide-y divide-line">
          {TEST_ORDER.map((i) => [i, MOMENTS[i]] as const).map(([i, m]) => (
            <div key={m.name} className="flex min-h-14 items-center gap-3 px-4 py-2.5">
              <dt className="min-w-0 flex-1 text-sm font-semibold">{m.name}</dt>
              <dd className="text-xl font-extrabold tabular-nums">{saved.values[i] ?? '–'} <span className="text-xs font-semibold text-muted">{m.unit}</span></dd>
            </div>
          ))}
        </dl>
        <button onClick={() => setEditing(true)} className="card mt-4 h-12 w-full text-sm font-semibold">Ändra resultat</button>
      </Sheet>
    );
  }

  if (stage === 'summary' || stage === 'done') {
    return (
      <Sheet title={`Fystest · Dag ${day}`} onClose={viewing ? discard : complete ? save : onClose}>
        <p className="mb-3 text-sm text-muted">Bara du ser resultatet.{!viewing && ' Övriga pass går på tid, så där behöver du inte räkna.'}</p>
        <ol className="card divide-y divide-line">
          {TEST_ORDER.map((i) => [i, MOMENTS[i]] as const).map(([i, m]) => (
            <li key={m.name} className="flex items-center gap-3 py-2.5 pr-3 pl-4">
              <label htmlFor={`moment-${i}`} className="min-w-0 flex-1 text-sm font-semibold">{m.name}</label>
              <input id={`moment-${i}`} inputMode="numeric" pattern="[0-9]*" value={values[i]} onChange={(e) => setValue(i, e.target.value)}
                className="h-11 w-20 rounded-2xl bg-field px-2 text-center font-bold tabular-nums" />
              <span className="w-5 text-xs text-muted">{m.unit}</span>
            </li>
          ))}
        </ol>
        <button onClick={save} disabled={!complete} className={`${primary} mt-4 w-full`}><Check size={19} strokeWidth={2} /> {viewing ? 'Spara ändringen' : 'Spara fystest'}</button>
        <button onClick={restart} className="card mt-2 h-12 w-full text-sm font-semibold">Börja om testet</button>
      </Sheet>
    );
  }

  const header = (
    <StageHeader name={`Dag ${day}`} place={['FYSTEST', stage === 'warmup' ? `Övning ${warmIndex + 1} av ${WARMUP.length}` : `Övning ${place + 1} av ${TEST_ORDER.length}`]} />
  );
  const abortButton = (
    <button type="button" data-back onClick={abort} className="card flex h-14 flex-col items-center justify-center text-xs font-semibold">
      <X size={20} strokeWidth={1.75} /> Avbryt
    </button>
  );
  const pauseButton = (
    <button type="button" onClick={paused ? () => { unlockAudio(); resume(); } : pause}
      className={`flex h-14 flex-col items-center justify-center text-xs font-semibold ${paused ? 'rounded-3xl bg-ink text-bg' : 'card'}`}>
      {paused ? <Play size={20} strokeWidth={1.75} /> : <Pause size={20} strokeWidth={1.75} />} {paused ? 'Fortsätt' : 'Pausa'}
    </button>
  );

  if (stage === 'result') {
    return (
      <div role="dialog" aria-modal="true" aria-label="Resultat" className={`${shell} gap-3 overflow-y-auto`}>
        {header}
        {restFrom !== null && (
          <p className="rounded-2xl bg-red-600 py-2.5 text-center text-xl font-extrabold tracking-wide text-white tabular-nums">
            {restLeft > 0 ? `FRIVILLIG VILA ${clock(restLeft)}` : 'VILAN ÄR KLAR'}
          </p>
        )}
        <form onSubmit={submitResult} className="card p-5">
          <label htmlFor="result" className="block text-center text-xl font-extrabold">{moment.name}</label>
          <p className="mt-1 text-center text-sm text-muted">{moment.unit === 's' ? 'Din tid i sekunder' : 'Hur många klarade du?'}</p>
          <input id="result" inputMode="numeric" pattern="[0-9]*" autoComplete="off" enterKeyHint="done" value={values[index]}
            placeholder={moment.unit === 's' ? 'Sekunder' : 'Antal'} onChange={(e) => setValue(index, e.target.value)}
            className="mt-4 h-20 w-full rounded-2xl bg-field text-center text-4xl font-extrabold tabular-nums placeholder:text-2xl placeholder:font-semibold" />
          <button type="submit" disabled={values[index] === ''} className={`${primary} mt-3 w-full`}>
            {last ? 'Spara fystest' : 'Fortsätt'}
          </button>
        </form>
        <button onClick={() => { setValue(index, ''); rest(); }} className="h-11 text-sm text-muted underline underline-offset-4">
          Gör om övningen
        </button>
        {/* Tillbakaknappen på Android trycker på den här. */}
        <button type="button" data-back hidden onClick={abort} />
      </div>
    );
  }

  if (stage === 'warmup') {
    const seconds = ((Math.max(1, left!) - 1) % WARMUP_SECONDS) + 1;
    const exercise = WARMUP[warmIndex];
    return (
      <div role="dialog" aria-modal="true" aria-label="Uppvärmning" className={`${shell} player gap-2.5`}>
        {header}
        <PlayerStage kind="warmup" exercise={exercise.id} name={BY_ID[exercise.id].name} playing={!paused} time={String(seconds)} left={seconds}
          progress={(elapsed % WARMUP_SECONDS) / WARMUP_SECONDS} />
        <div className="grid grid-cols-[1fr_1fr_1.9fr] gap-2">
          {abortButton}
          {pauseButton}
          <button onClick={start} className="h-14 rounded-3xl bg-sky-600 font-bold text-white">Hoppa över</button>
        </div>
      </div>
    );
  }

  const resting = stage === 'rest';
  const time = resting ? clock(Math.max(0, restLeft))
    : countdown ? String(Math.max(0, left!))
    : moment.kind === 'tid' ? clock(Math.floor(elapsed)) : undefined;

  return (
    <div role="dialog" aria-modal="true" aria-label={`Fystest, ${moment.name}`} className={`${shell} player gap-2.5`}>
      {header}
      <PlayerStage kind={resting ? 'rest' : 'work'} exercise={moment.exercise} name={moment.name}
        banner={resting ? 'FRIVILLIG VILA' : banner} task={resting ? task : undefined}
        count={!resting && moment.unit === 'st'} playing={!paused} time={time} left={left}
        progress={resting ? 1 - restLeft / TEST_REST_SECONDS : countdown ? elapsed / TEST_WORK_SECONDS : undefined}
        note={resting ? (paused ? 'Tryck på Fortsätt när du är redo.' : 'Startar av sig själv när vilan är slut.') : moment.kind === 'tid' ? 'Tryck på Klar när du inte orkar mer.' : moment.hint} />

      {resting && (
        <button onClick={() => { resume(); setStage('result'); }} className="h-9 shrink-0 text-sm text-muted underline underline-offset-4">
          Redan gjord? Skriv in resultatet
        </button>
      )}
      <div className="grid grid-cols-[1fr_1fr_1.9fr] gap-2">
        {abortButton}
        {pauseButton}
        {resting ? <button onClick={start} className={primary}><SkipForward size={20} strokeWidth={2} /> Starta nu</button> : (
          <button onClick={finish} className="flex h-14 items-center justify-center gap-2 rounded-3xl bg-ink font-bold text-bg">
            <Check size={19} strokeWidth={2} /> Klar
          </button>
        )}
      </div>
    </div>
  );
}
