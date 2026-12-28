import { useState } from 'react';
import { ChevronRight, Pause, Play, X } from 'lucide-react';
import { BY_ID, easierId, EXERCISES, type Exercise } from '../data/exercises';
import { useAppData } from '../state/store';
import { CATEGORY_ICON, ExerciseMedia } from './ExerciseMedia';
import { ScrollTabs } from './ScrollTabs';
import { Sheet } from './Sheet';

const FILTERS = ['Alla', 'Puls', 'Ben', 'Överkropp', 'Bål'] as const;

export function ExerciseLibrary({ onClose }: { onClose(): void }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('Alla');
  const [selected, setSelected] = useState<Exercise | null>(null);
  const list = EXERCISES.filter((e) => filter === 'Alla' || e.category === filter);

  return (
    <>
      <Sheet title="Övningsbibliotek" onClose={onClose}>
        <ScrollTabs label="Filtrera övningar" items={FILTERS} active={filter} onChange={setFilter} />
        <p className="mt-2 mb-2 text-xs text-muted">{list.length} övningar</p>
        <ul className="space-y-2">
          {list.map((e) => {
            const Icon = CATEGORY_ICON[e.category];
            return (
              <li key={e.id}>
                <button onClick={() => setSelected(e)} className="card flex w-full items-center gap-3 p-3 text-left">
                  <span className="grid size-11 place-items-center rounded-2xl bg-field">
                    <Icon size={20} strokeWidth={1.5} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{e.name}</span>
                    <span className="block text-xs text-muted">{e.category}</span>
                  </span>
                  <ChevronRight size={18} strokeWidth={1.5} className="text-muted" />
                </button>
              </li>
            );
          })}
        </ul>
      </Sheet>
      {selected && <ExerciseModal exercise={selected} onClose={() => setSelected(null)} />}
    </>
  );
}

export function ExerciseModal({ exercise: normal, onClose }: { exercise: Exercise; onClose(): void }) {
  const [playing, setPlaying] = useState(true);
  const variant = BY_ID[easierId(normal.id)];
  const [easy, setEasy] = useState(useAppData().easier.includes(normal.id));
  const exercise = easy && variant ? variant : normal;

  return (
    <div className="app-height fixed inset-x-0 top-0 z-50 flex items-end justify-center bg-black/55 sm:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={exercise.name} onClick={(e) => e.stopPropagation()}
        className="safe-bottom max-h-[94%] w-full max-w-[460px] overflow-y-auto rounded-t-[28px] bg-card p-5 sm:rounded-[28px]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-xl font-bold">{exercise.name}</h3>
            <p className="text-sm text-muted">{exercise.category}</p>
          </div>
          <button aria-label="Stäng" onClick={onClose} className="grid size-11 shrink-0 place-items-center rounded-full bg-field">
            <X size={20} strokeWidth={1.75} />
          </button>
        </div>
        {variant && <div role="radiogroup" aria-label="Variant" className="mt-3 grid grid-cols-2 gap-1 rounded-2xl bg-field p-1">
          {([[false, 'Vanlig'], [true, 'Lättare']] as const).map(([value, label]) => (
            <button key={label} role="radio" aria-checked={easy === value} onClick={() => setEasy(value)}
              className={`h-10 rounded-xl text-sm font-semibold ${easy === value ? 'bg-card shadow-sm dark:bg-white/14' : 'text-muted'}`}>{label}</button>
          ))}
        </div>}
        <div className="mt-3 aspect-[4/3] max-h-[34dvh] w-full overflow-hidden rounded-2xl bg-field">
          <ExerciseMedia id={exercise.id} playing={playing} />
        </div>
        <button onClick={() => setPlaying(!playing)} className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-ink font-semibold text-bg">
          {playing ? <Pause size={17} strokeWidth={1.75} /> : <Play size={17} strokeWidth={1.75} />}
          {playing ? 'Pausa' : 'Spela'}
        </button>
        <h4 className="mt-4 text-sm font-bold">Teknik</h4>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
          {exercise.tips.map((tip) => <li key={tip}>{tip}</li>)}
        </ul>
      </div>
    </div>
  );
}
