import { useEffect, useState, type FormEvent } from 'react';
import { Bell, BookOpen, Check, ChevronDown, ClipboardList, CircleUserRound, CloudUpload, Dumbbell, Footprints, HeartPulse, Library, MessageSquare, Moon, RefreshCw, RotateCcw, Smartphone, Sun, SunMoon, Thermometer, Trophy, UserRound, Users, Volume2 } from 'lucide-react';
import type { AppData } from '../types';
import { actions } from '../state/store';
import { FAQ, type FaqItem } from '../data/faq';
import { EXERCISES } from '../data/exercises';
import { bmi, inRange, LIMITS, LOWEST_GOAL_BMI, parseNumber } from '../logic/body';
import { InstallGuide } from '../components/Install';
import { AccountSettings, LinkRow, NotificationSettings, SoundSettings, StartOver } from '../components/Settings';
import { FeedbackSheet } from '../components/FeedbackSheet';
import { Welcome } from '../components/Welcome';
import { homeScreen, isInstalled, PREVIEW } from '../utils/platform';
import { usePermission } from '../utils/push';
import { together } from '../utils/text';
import { showMessage, showSaved } from '../components/overlays';

const ICONS = { poang: Trophy, steg: Footprints, test: ClipboardList, extra: Dumbbell, sjuk: Thermometer, grupp: Users, sasong: RefreshCw, lage: UserRound, kopia: CloudUpload, hemskarm: Smartphone, trygg: HeartPulse, ljud: Volume2 };

/** Ett val mellan två lägen. Öppnas från en rad och stängs när man har valt. */
function Choice<T extends string>({ title, value, options, onChange, onClose }: {
  title: string; value: T; options: { id: T; label: string; text?: string; icon?: typeof Sun }[]; onChange(v: T): void; onClose(): void;
}) {
  return (
    <div className="app-height fixed inset-x-0 top-0 z-50 grid place-items-center overflow-y-auto bg-black/55 p-6" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} className="card w-full max-w-sm p-5">
        <h2 className="text-lg font-bold">{title}</h2>
        <div role="radiogroup" aria-label={title} className="mt-3 space-y-2">
          {options.map(({ id, label, text, icon: Icon }) => {
            const chosen = value === id;
            return (
              <button key={id} role="radio" aria-checked={chosen} onClick={() => { onChange(id); onClose(); }}
                className={`flex min-h-14 w-full items-center gap-3 rounded-2xl border px-4 py-2.5 text-left ${chosen ? 'border-accent bg-accent/8' : 'border-line'}`}>
                {Icon && <Icon size={18} strokeWidth={1.6} className={`shrink-0 ${chosen ? 'text-accent' : 'text-muted'}`} />}
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{label}</span>
                  {text && <span className="block text-xs text-muted">{text}</span>}
                </span>
                {chosen && <Check size={18} strokeWidth={2} className="shrink-0 text-accent" />}
              </button>
            );
          })}
        </div>
        <button data-back onClick={onClose} className="mt-3 h-12 w-full rounded-2xl bg-field font-semibold">Stäng</button>
      </div>
    </div>
  );
}

/** Visar text inom **dubbla stjärnor** i fetstil. */
const rich = (text: string) => together(text).split('**').map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part));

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

interface Props {
  data: AppData;
  /** Utan konto finns inget eget att ställa in. Då visas bara det som är läsning, och hur appen ser ut och låter. */
  viewing: boolean;
  onOpenLibrary(): void;
  /** Obesvarad feedback. Alltid 0 för andra än den som ansvarar för gruppen. */
  unread: number;
  onUnread(count: number): void;
  /** En notis om ny feedback har öppnat appen. */
  inbox: boolean;
  onInboxOpened(): void;
}

export function ProfileTab({ data, viewing, onOpenLibrary, unread, onUnread, inbox, onInboxOpened }: Props) {
  const [name, setName] = useState(data.name);
  const allowed = usePermission() === 'granted';
  const [sheet, setSheet] = useState<'notiser' | 'ljud' | 'konto' | 'lage' | 'utseende' | 'installera' | 'guide' | 'omstart' | 'feedback' | null>(null);
  const close = () => setSheet(null);
  /** Räknas upp av notisen, så att en inkorg som redan är öppen hämtas på nytt. */
  const [visit, setVisit] = useState(0);
  useEffect(() => {
    if (!inbox) return;
    setSheet('feedback');
    setVisit((n) => n + 1);
    onInboxOpened();
  }, [inbox]);

  const save = (event: FormEvent) => {
    event.preventDefault();
    actions.setName(name);
    (document.activeElement as HTMLElement | null)?.blur();
    showSaved();
  };

  return (
    <div className="space-y-3 wide:columns-2 wide:gap-3 wide:*:break-inside-avoid">
      {!viewing && (
        <>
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

          <BodyFacts key={data.height === null && data.age === null ? 'tom' : 'ifylld'} data={data} />
        </>
      )}

      <section className="card divide-y divide-line overflow-hidden">
        {!viewing && <LinkRow icon={CircleUserRound} label="Konto" value={data.account?.user} onClick={() => setSheet('konto')} />}
        {!viewing && <LinkRow icon={Bell} label="Notiser" value={data.push.on && allowed ? 'På' : 'Av'} onClick={() => setSheet('notiser')} />}
        <LinkRow icon={Volume2} label="Ljud och pass" onClick={() => setSheet('ljud')} />
        <LinkRow icon={UserRound} label="Träningsläge" value={data.mode === 'vuxen' ? 'Vuxen (15 min)' : 'Barn (10 min)'} onClick={() => setSheet('lage')} />
        <LinkRow icon={SunMoon} label="Utseende" value={data.theme === 'morkt' ? 'Mörkt' : 'Ljust'} onClick={() => setSheet('utseende')} />
        {!PREVIEW && !isInstalled() && <LinkRow icon={Smartphone} label={`Lägg till på ${homeScreen}`} onClick={() => setSheet('installera')} />}
        <LinkRow icon={BookOpen} label="Välkomstguide" onClick={() => setSheet('guide')} />
        {!viewing && <LinkRow icon={RotateCcw} label="Börja om" value="Nollställer bara dig" onClick={() => setSheet('omstart')} />}
        <LinkRow icon={Library} label={`Övningsbibliotek (${EXERCISES.length})`} onClick={onOpenLibrary} />
      </section>

      {sheet === 'lage' && (
        <Choice title="Träningsläge" value={data.mode} onChange={actions.setMode} onClose={close} options={[
          { id: 'vuxen', label: 'Vuxen', text: '15 min per pass, med fystest.' },
          { id: 'barn', label: 'Barn', text: '10 min per pass, utan fystest.' },
        ]} />
      )}
      {sheet === 'utseende' && (
        <Choice title="Utseende" value={data.theme} onChange={actions.setTheme} onClose={close} options={[
          { id: 'ljust', label: 'Ljust', icon: Sun }, { id: 'morkt', label: 'Mörkt', icon: Moon },
        ]} />
      )}
      {sheet === 'notiser' && <NotificationSettings onClose={close} />}
      {sheet === 'ljud' && <SoundSettings onClose={close} />}
      {sheet === 'konto' && <AccountSettings onClose={close} />}
      {sheet === 'feedback' && <FeedbackSheet key={visit} jump={visit > 0 || unread > 0} onClose={close} onChange={onUnread} />}
      {sheet === 'omstart' && <StartOver onClose={close} />}
      {sheet === 'guide' && <Welcome replay onClose={close} />}
      {sheet === 'installera' && <InstallGuide onClose={close} />}

      <h2 className="pt-2 font-bold wide:break-after-avoid">Regler &amp; FAQ</h2>
      {!viewing && (
        <section className="card overflow-hidden">
          <LinkRow icon={MessageSquare} label="Lämna feedback" value={unread ? `${unread} att läsa` : undefined} onClick={() => setSheet('feedback')} />
        </section>
      )}
      <Accordion items={FAQ} />

      <p className="text-center text-[11px] text-muted">Version {__BUILD__}</p>
    </div>
  );
}
