import { useEffect, useState, type ComponentProps, type FormEvent } from 'react';
import { Archive, Bell, BookOpen, ChevronDown, ClipboardList, CircleUserRound, CloudUpload, Footprints, HeartPulse, Library, MessageSquare, Moon, RefreshCw, RotateCcw, Smartphone, Sun, Thermometer, Trophy, UserRound, Users, Volume2 } from 'lucide-react';
import type { AppData } from '../types';
import { actions } from '../state/store';
import { FAQ, type FaqItem } from '../data/faq';
import { EXERCISES } from '../data/exercises';
import { bmi, inRange, LIMITS, LOWEST_GOAL_BMI, parseNumber } from '../logic/body';
import { InfoButton } from '../components/InfoButton';
import { AccountSettings, InstallGuide, LinkRow, NotificationSettings, SoundSettings, StartOver } from '../components/Settings';
import { FeedbackSheet } from '../components/FeedbackSheet';
import { Welcome } from '../components/Welcome';
import { listFeedback } from '../sync/feedback';
import { isInstalled, PREVIEW } from '../utils/platform';
import { showMessage, showSaved } from '../components/overlays';

const ICONS = { poang: Trophy, steg: Footprints, test: ClipboardList, bank: Archive, sjuk: Thermometer, grupp: Users, sasong: RefreshCw, lage: UserRound, kopia: CloudUpload, hemskarm: Smartphone, trygg: HeartPulse, ljud: Volume2 };

function Segmented<T extends string>({ label, info, value, options, onChange }: {
  label: string; info?: ComponentProps<typeof InfoButton>['topic']; value: T; options: [T, string, typeof Sun?][]; onChange(v: T): void;
}) {
  return (
    <section className="card p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">{label}</h2>
        {info && <InfoButton topic={info} />}
      </div>
      <div role="radiogroup" aria-label={label} className="mt-2 grid grid-cols-2 gap-1 rounded-2xl bg-field p-1">
        {options.map(([id, text, Icon]) => (
          <button key={id} role="radio" aria-checked={value === id} onClick={() => onChange(id)}
            className={`flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold ${value === id ? 'bg-card shadow-sm dark:bg-white/14' : 'text-muted'}`}>
            {Icon && <Icon size={16} strokeWidth={1.75} />}
            {text}
          </button>
        ))}
      </div>
    </section>
  );
}

/** Visar text inom **dubbla stjärnor** i fetstil. */
const rich = (text: string) => text.split('**').map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part));

function Accordion({ items }: { items: FaqItem[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section className="card divide-y divide-line overflow-hidden">
      {items.map((item, i) => {
        const Icon = ICONS[item.icon];
        const expanded = open === i;
        return (
          <div key={item.title}>
            <button aria-expanded={expanded} onClick={() => setOpen(expanded ? null : i)}
              className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left">
              <Icon size={18} strokeWidth={1.6} className="shrink-0 text-accent" />
              <span className="flex-1 text-sm font-semibold">{item.title}</span>
              <ChevronDown size={18} strokeWidth={1.6} className={`shrink-0 text-muted transition-transform ${expanded ? 'rotate-180' : ''}`} />
            </button>
            {expanded && (
              <div className="space-y-1.5 pr-4 pb-4 pl-11 text-sm leading-relaxed">
                {item.body.map((line) => <p key={line}>{rich(line)}</p>)}
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}

function BodyFacts({ data }: { data: AppData }) {
  const show = (n: number | null) => (n === null ? '' : String(n).replace('.', ','));
  const [height, setHeight] = useState(show(data.height));
  const [age, setAge] = useState(show(data.age));
  const [goal, setGoal] = useState(show(data.goalWeight));
  const changed = height !== show(data.height) || age !== show(data.age) || goal !== show(data.goalWeight);
  const adult = data.mode === 'vuxen' && !(Number(age) > 0 && Number(age) < 18);

  const save = (event: FormEvent) => {
    event.preventDefault();
    const [h, a, g] = [parseNumber(height), parseNumber(age), adult ? parseNumber(goal) : null];
    if (height && (h === null || !inRange(h, LIMITS.height))) return showMessage(`Ange en längd mellan ${LIMITS.height[0]} och ${LIMITS.height[1]} cm.`);
    if (age && (a === null || !inRange(a, LIMITS.age))) return showMessage(`Ange en ålder mellan ${LIMITS.age[0]} och ${LIMITS.age[1]} år.`);
    if (g !== null && h === null) return showMessage('Ange även din längd när du sätter en målvikt.');
    if (adult && goal && (g === null || !inRange(g, LIMITS.weight))) return showMessage(`Ange en målvikt mellan ${LIMITS.weight[0]} och ${LIMITS.weight[1]} kg.`);
    if (g !== null && h !== null && bmi(g, h) < LOWEST_GOAL_BMI) return showMessage('Målvikten ger ett BMI under 18,5, vilket är undervikt. Välj en högre målvikt.');
    actions.setBodyFacts({ height: h, age: a === null ? null : Math.floor(a), goalWeight: g });
    (document.activeElement as HTMLElement | null)?.blur();
    showSaved();
  };

  const fields: [string, string, (v: string) => void][] = [['Längd (cm)', height, setHeight], ['Ålder', age, setAge]];
  if (adult) fields.push(['Målvikt (kg)', goal, setGoal]);
  return (
    <form onSubmit={save} className="card p-4">
      <h2 className="font-bold">Längd och ålder</h2>
      <p className="mt-0.5 text-xs text-muted">Frivilligt och privat. Används för BMI under Utveckling.</p>
      <div className="mt-3 grid gap-2" style={{ gridTemplateColumns: `repeat(${fields.length}, 1fr)` }}>
        {fields.map(([label, value, set]) => (
          <label key={label} className="min-w-0 text-xs text-muted">{label}
            <input inputMode="decimal" autoComplete="off" value={value} onChange={(e) => set(e.target.value.replace(/[^\d.,]/g, '').slice(0, 5))}
              className="mt-1 h-12 w-full rounded-2xl bg-field px-3 font-semibold text-ink tabular-nums" />
          </label>
        ))}
      </div>
      <button type="submit" disabled={!changed} className="mt-3 h-12 w-full rounded-2xl bg-ink font-semibold text-bg disabled:opacity-35">Spara</button>
    </form>
  );
}

export function ProfileTab({ data, onOpenLibrary }: { data: AppData; onOpenLibrary(): void }) {
  const [name, setName] = useState(data.name);
  const [sheet, setSheet] = useState<'notiser' | 'ljud' | 'konto' | 'installera' | 'guide' | 'omstart' | 'feedback' | null>(null);
  /** Obesvarad feedback. Alltid 0 för andra än den som ansvarar för gruppen. */
  const [unread, setUnread] = useState(0);
  useEffect(() => void listFeedback().then((list) => setUnread(list.filter((i) => !i.done).length), () => {}), []);
  const close = () => setSheet(null);

  const save = (event: FormEvent) => {
    event.preventDefault();
    actions.setName(name);
    (document.activeElement as HTMLElement | null)?.blur();
    showSaved();
  };

  return (
    <div className="space-y-3">
      <form onSubmit={save} className="card p-4">
        <label htmlFor="name" className="font-bold">{data.account ? 'Namn i topplistan' : 'Användarnamn'}</label>
        <div className="mt-2 flex gap-2">
          <input id="name" value={name} maxLength={40} autoComplete="nickname" onChange={(e) => setName(e.target.value)}
            placeholder="Visas för Deltagare" className="h-12 min-w-0 flex-1 rounded-2xl bg-field px-4" />
          <button type="submit" disabled={name.trim() === data.name} className="h-12 rounded-2xl bg-ink px-5 font-semibold text-bg disabled:opacity-35">
            Spara
          </button>
        </div>
      </form>

      <section className="card divide-y divide-line overflow-hidden">
        <LinkRow icon={CircleUserRound} label="Konto" value={data.account?.user} onClick={() => setSheet('konto')} />
        <LinkRow icon={Bell} label="Notiser" value={data.push.on ? 'På' : 'Av'} onClick={() => setSheet('notiser')} />
        <LinkRow icon={Volume2} label="Ljud och pass" onClick={() => setSheet('ljud')} />
        {!PREVIEW && !isInstalled() && <LinkRow icon={Smartphone} label="Lägg till på hemskärmen" onClick={() => setSheet('installera')} />}
        <LinkRow icon={BookOpen} label="Välkomstguide" onClick={() => setSheet('guide')} />
        <LinkRow icon={RotateCcw} label="Börja om" onClick={() => setSheet('omstart')} />
        <LinkRow icon={Library} label={`Övningsbibliotek (${EXERCISES.length})`} onClick={onOpenLibrary} />
      </section>

      <Segmented label="Träningsläge" info="lage" value={data.mode} onChange={actions.setMode}
        options={[['vuxen', 'Vuxen (15 min)'], ['barn', 'Barn (10 min)']]} />
      <Segmented label="Utseende" value={data.theme} onChange={actions.setTheme}
        options={[['ljust', 'Ljust', Sun], ['morkt', 'Mörkt', Moon]]} />

      <BodyFacts key={data.height === null && data.age === null ? 'tom' : 'ifylld'} data={data} />

      {sheet === 'notiser' && <NotificationSettings onClose={close} />}
      {sheet === 'ljud' && <SoundSettings onClose={close} />}
      {sheet === 'konto' && <AccountSettings onClose={close} />}
      {sheet === 'feedback' && <FeedbackSheet onClose={close} onChange={setUnread} />}
      {sheet === 'omstart' && <StartOver onClose={close} />}
      {sheet === 'guide' && <Welcome replay onClose={close} />}
      {sheet === 'installera' && <InstallGuide onClose={close} />}

      <h2 className="pt-2 font-bold">Regler &amp; FAQ</h2>
      <section className="card overflow-hidden">
        <LinkRow icon={MessageSquare} label="Lämna feedback" value={unread ? `${unread} att läsa` : undefined} onClick={() => setSheet('feedback')} />
      </section>
      <Accordion items={FAQ} />

      <p className="text-center text-[11px] text-muted">Version {__BUILD__}</p>
    </div>
  );
}
