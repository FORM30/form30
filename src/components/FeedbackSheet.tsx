/* Feedback med text och skärmbilder. Den som ansvarar för gruppen ser allas under formuläret. */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, ImagePlus, LoaderCircle, Undo2, X } from 'lucide-react';
import { useAppData } from '../state/store';
import { feedbackImages, listFeedback, markFeedback, sendFeedback, type FeedbackItem, type FeedbackKind } from '../sync/feedback';
import { isLeader } from '../sync/round';
import { clearFeedbackDraft, readFeedbackDraft, saveFeedbackDraft } from '../utils/drafts';
import { DEVICES, readDevice, thisDevice, type Device } from '../utils/device';
import { shrink } from '../utils/image';
import { isApple, isInstalled, isPhone } from '../utils/platform';
import { showMessage } from './overlays';
import { Sheet } from './Sheet';

const KINDS: [FeedbackKind, string][] = [['fel', 'Fel'], ['forslag', 'Förslag'], ['annat', 'Annat']];
const MAX_IMAGES = 3;
const wide = 'flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-semibold disabled:opacity-40';

/** Det som följer med automatiskt. Databasen tar emot högst 300 tecken. */
const details = (device: string[], theme: string) =>
  [...device, isInstalled() ? 'hemskärm' : 'webbläsare', `${innerWidth} × ${innerHeight}`, theme === 'morkt' ? 'mörkt' : 'ljust', `version ${__BUILD__}`].join(' · ');

function Segments<T extends string>({ label, options, value, onChange }: { label: string; options: readonly (readonly [T, string])[]; value: T; onChange(v: T): void }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-3 gap-1 rounded-2xl bg-field p-1">
      {options.map(([id, text]) => (
        <button key={id} type="button" role="radio" aria-checked={value === id} onClick={() => onChange(id)}
          className={`h-10 rounded-xl text-sm font-semibold ${value === id ? 'bg-card shadow-sm dark:bg-white/14' : 'text-muted'}`}>{text}</button>
      ))}
    </div>
  );
}

/** jump: visa inkorgen direkt, för att det finns något oläst. */
export function FeedbackSheet({ jump, onClose, onChange }: { jump: boolean; onClose(): void; onChange(open: number): void }) {
  const { account, theme } = useAppData();
  const [leader, setLeader] = useState(false);
  useEffect(() => void isLeader().then(setLeader), []);
  return (
    <Sheet title="Feedback" onClose={onClose}>
      {account ? <Form theme={theme} /> : (
        <p className="card p-4 text-sm text-muted">Feedback går att skicka från den riktiga appen, när du är inloggad.</p>
      )}
      {leader && <Inbox jump={jump} onChange={onChange} />}
    </Sheet>
  );
}

function Form({ theme }: { theme: string }) {
  const [kind, setKind] = useState<FeedbackKind>('fel');
  const [text, setText] = useState(readFeedbackDraft);
  const [images, setImages] = useState<string[]>([]);
  const [working, setWorking] = useState(false);
  /** Förvald. Ändras bara av den som skriver om en annan enhet. */
  const [about, setAbout] = useState<Device>(thisDevice);
  const [device, setDevice] = useState<string[]>([thisDevice]);
  useEffect(() => void readDevice().then(setDevice, () => {}), []);
  const info = details(device, theme);
  const picker = useRef<HTMLInputElement>(null);

  const add = async (files: FileList | null) => {
    if (!files) return;
    const chosen = [...files].slice(0, MAX_IMAGES - images.length);
    if (files.length > chosen.length) showMessage(`Högst ${MAX_IMAGES} bilder går att bifoga.`);
    const ready = await Promise.all(chosen.map((file) => shrink(file).catch(() => null)));
    if (picker.current) picker.current.value = '';
    if (ready.includes(null)) showMessage('En bild kunde inte läsas.');
    setImages((old) => [...old, ...ready.filter((i) => i !== null)].slice(0, MAX_IMAGES));
  };

  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim()) return;
    setWorking(true);
    const result = await sendFeedback(kind, text.trim(), images,
      `${about === thisDevice ? '' : `Gäller ${about}, skickat från: `}${info}`.slice(0, 300));
    setWorking(false);
    if (result === 'klar') {
      clearFeedbackDraft();
      setText('');
      setImages([]);
      showMessage('Tack. Din feedback är skickad.');
    } else {
      showMessage(result === 'fullt' ? 'Du har nått gränsen för i dag. Försök igen i morgon.' : 'Det gick inte att skicka. Texten finns kvar, försök igen.');
    }
  };

  return (
    <form onSubmit={send} className="card p-4">
      <p className="text-sm text-muted">Fungerar något inte, eller har du ett önskemål? Alla synpunkter är välkomna.</p>
      <div className="mt-3"><Segments<FeedbackKind> label="Typ av feedback" options={KINDS} value={kind} onChange={setKind} /></div>
      <p className="mt-4 mb-1 text-sm font-semibold">Enhet</p>
      <Segments<Device> label="Enhet" options={DEVICES.map((d) => [d, d] as const)} value={about} onChange={setAbout} />
      <label htmlFor="feedback" className="mt-4 block text-sm font-semibold">Beskriv</label>
      <textarea id="feedback" value={text} maxLength={4000} rows={5}
        onChange={(e) => { setText(e.target.value); saveFeedbackDraft(e.target.value); }}
        placeholder={kind === 'fel' ? 'Vad gjorde du, vad hände och vad väntade du dig?' : 'Vad vill du ändra eller lägga till?'}
        className="mt-1 block w-full resize-none rounded-2xl bg-field px-4 py-3" />

      <p className="mt-4 text-sm font-semibold">Skärmbilder</p>
      {isPhone && (
        <p className="mt-0.5 text-xs text-muted">
          {isApple ? 'Tryck in sidoknappen och volym upp samtidigt på sidan det gäller. Välj sedan bilden här.' : 'Tryck in av/på och volym ned samtidigt på sidan det gäller. Välj sedan bilden här.'}
        </p>
      )}
      <div className="mt-2 grid grid-cols-3 gap-2">
        {images.map((image, i) => (
          <div key={image.slice(-60) + i} className="relative aspect-[3/4] overflow-hidden rounded-2xl border border-line bg-field">
            <img src={image} alt={`Bifogad bild ${i + 1}`} className="h-full w-full object-cover object-top" />
            <button type="button" aria-label={`Ta bort bild ${i + 1}`} onClick={() => setImages(images.filter((_, j) => j !== i))}
              className="absolute top-0 right-0 grid size-11 place-items-center">
              <span className="grid size-7 place-items-center rounded-full bg-zinc-900/80 text-white"><X size={15} strokeWidth={2} /></span>
            </button>
          </div>
        ))}
        {images.length < MAX_IMAGES && (
          <button type="button" onClick={() => picker.current?.click()}
            className="flex aspect-[3/4] flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-muted/50 text-xs font-semibold text-muted">
            <ImagePlus size={22} strokeWidth={1.6} /> Lägg till bild
          </button>
        )}
      </div>
      <input ref={picker} type="file" accept="image/*" multiple aria-label="Välj skärmbilder" onChange={(e) => void add(e.target.files)} className="hidden" />

      <p className="mt-4 text-xs text-muted">Läses av den som ansvarar för gruppen. Vikt och resultat kan synas i en skärmbild.</p>
      <p className="mt-1.5 text-xs text-muted">Följer med: ditt användarnamn och {info}.</p>
      <button disabled={!text.trim() || working} className={`${wide} mt-3 bg-ink text-bg`}>
        {working && <LoaderCircle size={17} strokeWidth={2} className="animate-spin" />}{working ? 'Skickar' : 'Skicka feedback'}
      </button>
    </form>
  );
}

function Inbox({ jump, onChange }: { jump: boolean; onChange(open: number): void }) {
  const section = useRef<HTMLElement>(null);
  const [items, setItems] = useState<FeedbackItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const show = (list: FeedbackItem[]) => {
    setItems(list);
    onChange(list.filter((i) => !i.done).length);
  };
  useEffect(() => void listFeedback().then(show, () => setFailed(true)), []);
  useEffect(() => {
    if (jump && items) section.current?.scrollIntoView();
  }, [items === null]);

  const toggle = async (item: FeedbackItem) => {
    try {
      await markFeedback(item.id, !item.done);
      show(items!.map((i) => (i.id === item.id ? { ...i, done: !i.done } : i)));
    } catch {
      showMessage('Det gick inte att spara. Försök igen.');
    }
  };

  return (
    <section ref={section} className="mt-6 min-h-[70dvh]">
      <h3 className="font-bold">Från deltagarna</h3>
      <p className="mt-0.5 mb-2 text-xs text-muted">Bara du ser det här.</p>
      {failed ? <p className="card p-4 text-sm text-muted">Ingen kontakt just nu. Öppna sidan igen om en stund.</p>
        : !items ? <p className="card p-4 text-sm text-muted">Hämtar</p>
        : items.length === 0 ? <p className="card p-4 text-sm text-muted">Ingen feedback än.</p>
        : <ul className="space-y-2">{items.map((item) => <Item key={item.id} item={item} onToggle={() => void toggle(item)} />)}</ul>}
    </section>
  );
}

function Item({ item, onToggle }: { item: FeedbackItem; onToggle(): void }) {
  const [images, setImages] = useState<string[] | null>(null);
  const [working, setWorking] = useState(false);
  const open = async () => {
    setWorking(true);
    try {
      setImages(await feedbackImages(item.id));
    } catch {
      showMessage('Bilderna kunde inte hämtas. Försök igen.');
    }
    setWorking(false);
  };
  const time = new Date(item.created_at).toLocaleString('sv-SE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return (
    <li className={`card p-4 ${item.done ? 'opacity-60' : ''}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 truncate text-sm font-bold">{item.username}</p>
        <p className="shrink-0 rounded-full bg-field px-2.5 py-1 text-xs font-semibold">{KINDS.find(([id]) => id === item.kind)?.[1]}</p>
      </div>
      <p className="text-xs text-muted">{time}</p>
      <p className="mt-2 text-sm break-words whitespace-pre-wrap">{item.body}</p>
      {images?.map((image, i) => <img key={i} src={image} alt={`Skärmbild ${i + 1}`} className="mt-3 w-full rounded-2xl border border-line" />)}
      <p className="mt-2 text-[11px] text-muted">{item.info}</p>
      <div className="mt-3 flex gap-2">
        {item.images > 0 && !images && (
          <button onClick={open} disabled={working} className={`${wide} bg-field`}>{working ? 'Hämtar' : item.images === 1 ? 'Visa bilden' : `Visa ${item.images} bilder`}</button>
        )}
        <button onClick={onToggle} className={`${wide} bg-field`}>
          {item.done ? <><Undo2 size={16} strokeWidth={1.75} /> Öppna igen</> : <><Check size={16} strokeWidth={1.75} /> Klar</>}
        </button>
      </div>
    </li>
  );
}
