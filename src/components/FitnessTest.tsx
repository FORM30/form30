/* Fystestet: ett moment i taget med nedräkning, klocka, resultat och vila. */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, Play, Square, X } from 'lucide-react';
import { MOMENTS, TEST_PREP_SECONDS, TEST_REST_SECONDS, TEST_WORK_SECONDS } from '../data/fitness';
import { actions, useAppData } from '../state/store';
import type { TestDay } from '../types';
import { BY_ID, WARMUP } from '../data/exercises';
import { clock, WARMUP_SECONDS } from '../logic/program';
import { signal, speak, stopSpeech, unlockAudio } from '../utils/audio';
import { canVibrate } from '../utils/platform';
import { useWakeLock } from '../utils/wakeLock';
import { askConfirm, showSaved } from './overlays';
import { PlayerStage, shell } from './PlayerStage';
import { Sheet } from './Sheet';
import { SoundToggles } from './SoundToggles';

const draftKey = (season: number, day: TestDay) => `form30:fystest:${season}:${day}`;

function readDraft(key: string): string[] | null {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null');
    return Array.isArray(value) && value.length === MOMENTS.length ? value : null;
  } catch {
    return null;
  }
}

/** warmup: uppvärmning. ready: före start eller vila. prep: 10 s nedräkning. work: momentet pågår. result: resultatet skrivs in. */
type Stage = 'warmup' | 'ready' | 'prep' | 'work' | 'result' | 'summary';

const primary = 'flex h-14 items-center justify-center gap-2 rounded-3xl bg-accent font-bold text-white disabled:opacity-40';

/** start: börja direkt efter översikten, med eller utan uppvärmning. Utan start visas de sparade resultaten. */
export function FitnessTest({ day, start: begin, onClose }: { day: TestDay; start?: 'uppvarmning' | 'direkt'; onClose(): void }) {
  const data = useAppData();
  const { voice, beeps, vibration } = data;
  const saved = data.fitness[day];
  const key = draftKey(data.season, day);
  const [values, setValues] = useState<string[]>(() => readDraft(key) ?? saved?.values.map(String) ?? MOMENTS.map(() => ''));
  const firstEmpty = values.findIndex((v) => v === '');
  const [index, setIndex] = useState(Math.max(0, firstEmpty));
  const [stage, setStage] = useState<Stage>(firstEmpty < 0 ? 'summary' : begin === 'uppvarmning' ? 'warmup' : begin ? 'prep' : 'ready');
  /** När nuvarande steg började, och när den senaste vilan började. */
  const [startedAt, setStartedAt] = useState(Date.now);
  const [restFrom, setRestFrom] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now);

  const moment = MOMENTS[index];
  const countdown = moment.timer === '60s';
  const elapsed = Math.max(0, now - startedAt) / 1000;
  const restLeft = restFrom === null ? 0 : Math.ceil(TEST_REST_SECONDS - (now - restFrom) / 1000);
  const resting = stage === 'ready' && restLeft > 0;
  const ticking = stage === 'warmup' || stage === 'prep' || stage === 'work' || (restFrom !== null && stage !== 'summary');

  useWakeLock(stage !== 'summary');
  useEffect(() => stopSpeech, []);

  useEffect(() => {
    if (!ticking) return;
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, [ticking]);

  const buzz = () => vibration && canVibrate && navigator.vibrate(200);
  const pip = (kind: keyof typeof signal) => beeps && signal[kind]();
  const say = (id: 'kor' | 'vila') => voice && void speak(id, beeps ? 0.5 : 0);

  const enter = (next: Stage, at = Date.now()) => {
    setStartedAt(at);
    setNow(at);
    setStage(next);
  };

  const start = () => {
    unlockAudio();
    enter('prep');
  };

  const finish = (seconds: number) => {
    if (moment.unit === 's') setValue(index, String(seconds));
    enter('result');
    buzz();
    setRestFrom(Date.now());
    pip('rest');
    say('vila');
  };

  // Nedräkning, start och stopp. Varje signal ges en gång.
  const warmIndex = Math.min(WARMUP.length - 1, Math.floor(elapsed / WARMUP_SECONDS));
  const left = stage === 'warmup' ? Math.ceil(WARMUP_SECONDS * WARMUP.length - elapsed)
    : stage === 'prep' ? Math.ceil(TEST_PREP_SECONDS - elapsed)
    : stage === 'work' && countdown ? Math.ceil(TEST_WORK_SECONDS - elapsed) : undefined;
  const cue = useRef('');
  useEffect(() => {
    if (left === undefined) return;
    if (left <= 0) {
      if (stage === 'warmup') enter('prep');
      else if (stage === 'prep') {
        enter('work');
        buzz();
        pip('start');
        say('kor');
      } else finish(TEST_WORK_SECONDS);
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
    if (restFrom !== null && restLeft === 0 && stage === 'ready') {
      pip('count');
    }
  }, [restLeft === 0, stage]);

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
    if (index === MOMENTS.length - 1) {
      setStage('summary');
      return;
    }
    setIndex(index + 1);
    setStage('ready');
  };

  const save = () => {
    actions.saveFitness(day, values.map(Number));
    clearDraft();
    showSaved();
    onClose();
  };

  const abort = async () => {
    const ok = await askConfirm({ title: 'Avbryta fystestet?', body: 'Ifyllda resultat finns kvar, så att du kan fortsätta senare.', action: 'Avbryt testet' });
    if (ok) onClose();
  };

  const restart = async () => {
    const ok = await askConfirm({ title: 'Börja om testet?', body: 'Alla ifyllda resultat nedan rensas.', action: 'Börja om' });
    if (!ok) return;
    clearDraft();
    setValues(MOMENTS.map(() => ''));
    setIndex(0);
    setRestFrom(null);
    setStage('ready');
  };

  if (stage === 'summary') {
    const complete = values.every((v) => v !== '');
    return (
      <Sheet title={`Fystest · Dag ${day}`} onClose={onClose}>
        <p className="mb-3 text-sm text-muted">Privat resultat · +100 p</p>
        <ol className="card divide-y divide-line">
          {MOMENTS.map((m, i) => (
            <li key={m.name} className="flex items-center gap-3 py-2.5 pr-3 pl-4">
              <label htmlFor={`moment-${i}`} className="min-w-0 flex-1 text-sm font-semibold">{m.name}</label>
              <input id={`moment-${i}`} inputMode="numeric" pattern="[0-9]*" value={values[i]} onChange={(e) => setValue(i, e.target.value)}
                className="h-11 w-20 rounded-2xl bg-field px-2 text-center font-bold tabular-nums" />
              <span className="w-5 text-xs text-muted">{m.unit}</span>
            </li>
          ))}
        </ol>
        <button onClick={save} disabled={!complete} className={`${primary} mt-4 w-full`}><Check size={19} strokeWidth={2} /> Spara fystest</button>
        <button onClick={restart} className="card mt-2 h-12 w-full text-sm font-semibold">Börja om testet</button>
      </Sheet>
    );
  }

  const header = (
    <div className="flex items-center justify-between gap-2">
      <div className="min-w-0">
        <p className="truncate font-bold">Fystest</p>
        <p className="text-xs text-muted">
          {stage === 'warmup' ? `Övning ${warmIndex + 1} av ${WARMUP.length}` : `Dag ${day} · ${index + 1} av ${MOMENTS.length}`}
        </p>
      </div>
      <SoundToggles />
    </div>
  );
  const abortButton = (
    <button type="button" onClick={abort} className="card flex h-14 flex-col items-center justify-center text-xs font-semibold">
      <X size={20} strokeWidth={1.75} /> Avbryt
    </button>
  );

  if (stage === 'result') {
    return (
      <div role="dialog" aria-modal="true" aria-label="Resultat" className={`${shell} gap-3 overflow-y-auto`}>
        {header}
        <p className="rounded-2xl bg-red-600 py-2.5 text-center text-xl font-extrabold tracking-wide text-white tabular-nums">
          VILA {restLeft > 0 ? clock(restLeft) : '· KLAR'}
        </p>
        <form onSubmit={submitResult} className="card p-5">
          <label htmlFor="result" className="block text-center text-xl font-extrabold">{moment.name}</label>
          <p className="mt-1 text-center text-sm text-muted">{moment.unit === 's' ? 'Din tid i sekunder' : 'Hur många klarade du?'}</p>
          <input id="result" inputMode="numeric" pattern="[0-9]*" autoComplete="off" enterKeyHint="done" value={values[index]}
            placeholder={moment.unit === 's' ? 'Sekunder' : 'Antal'} onChange={(e) => setValue(index, e.target.value)}
            className="mt-4 h-20 w-full rounded-2xl bg-field text-center text-4xl font-extrabold tabular-nums placeholder:text-2xl placeholder:font-semibold" />
          <button type="submit" disabled={values[index] === ''} className={`${primary} mt-3 w-full`}>
            {index === MOMENTS.length - 1 ? 'Visa sammanfattning' : 'Fortsätt'}
          </button>
        </form>
        <button onClick={() => { setValue(index, ''); setRestFrom(null); setStage('ready'); }} className="h-11 text-sm text-muted underline underline-offset-4">
          Gör om momentet
        </button>
      </div>
    );
  }

  if (stage === 'warmup') {
    const seconds = ((Math.max(1, left!) - 1) % WARMUP_SECONDS) + 1;
    const exercise = WARMUP[warmIndex];
    return (
      <div role="dialog" aria-modal="true" aria-label="Uppvärmning" className={`${shell} player gap-2.5`}>
        {header}
        <PlayerStage kind="warmup" exercise={exercise.id} name={BY_ID[exercise.id].name} playing time={String(seconds)} left={seconds}
          progress={(elapsed % WARMUP_SECONDS) / WARMUP_SECONDS} />
        <div className="grid grid-cols-[1fr_2.6fr] gap-2">
          {abortButton}
          <button onClick={start} className="h-14 rounded-3xl bg-sky-600 font-bold text-white">Hoppa över</button>
        </div>
      </div>
    );
  }

  const time = stage === 'prep' ? String(Math.max(1, left!))
    : stage === 'work' ? (countdown ? String(Math.max(0, left!)) : clock(Math.floor(elapsed)))
    : resting ? clock(restLeft)
    : countdown ? String(TEST_WORK_SECONDS) : clock(0);

  return (
    <div role="dialog" aria-modal="true" aria-label={`Fystest, ${moment.name}`} className={`${shell} player gap-2.5`}>
      {header}
      <PlayerStage kind={stage === 'ready' ? (resting ? 'rest' : 'ready') : stage} exercise={moment.exercise} name={moment.name}
        playing time={time} left={left}
        progress={stage === 'prep' ? elapsed / TEST_PREP_SECONDS
          : stage === 'work' && countdown ? elapsed / TEST_WORK_SECONDS
          : resting ? 1 - restLeft / TEST_REST_SECONDS : undefined}
        note={resting ? 'Vila 2–3 minuter. Starta när du vill.'
          : stage === 'ready' ? '10 sekunders nedräkning innan klockan startar.'
          : stage === 'work' && !countdown ? 'Tryck på Klar när du inte orkar mer.' : undefined} />

      {stage === 'ready' && (
        <button onClick={() => { setRestFrom((r) => r ?? Date.now()); setStage('result'); }} className="h-9 shrink-0 text-sm text-muted underline underline-offset-4">
          Skriv in resultat utan klocka
        </button>
      )}
      <div className="grid grid-cols-[1fr_2.6fr] gap-2">
        {abortButton}
        {stage === 'ready' && <button onClick={start} className={primary}><Play size={20} strokeWidth={2} /> Starta {moment.short.toLowerCase()}</button>}
        {stage === 'prep' && <button onClick={() => setStage('ready')} className="card h-14 font-bold">Stoppa nedräkningen</button>}
        {stage === 'work' && (
          <button onClick={() => finish(Math.floor((Date.now() - startedAt) / 1000))}
            className="flex h-14 items-center justify-center gap-2 rounded-3xl bg-ink font-bold text-bg">
            <Square size={18} strokeWidth={2} /> Klar
          </button>
        )}
      </div>
    </div>
  );
}
