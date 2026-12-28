/* Feedback med text och skärmbilder. Den som ansvarar för gruppen ser allas under formuläret. */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Clock, ImagePlus, LoaderCircle, Send, Undo2, Wrench, X } from 'lucide-react';
import { useAppData } from '../state/store';
import { claudeChat, feedbackImages, isUnread, listFeedback, markFeedback, newChat, sendFeedback, type FeedbackItem, type FeedbackKind, type FeedbackStatus } from '../sync/feedback';
import { isLeader } from '../sync/round';
import { clearFeedbackDraft, readFeedbackDraft, saveFeedbackDraft } from '../utils/drafts';
import { DEVICES, readDevice, thisDevice, type Device } from '../utils/device';
import { shrink } from '../utils/image';
import { insideApp, isApple, isInstalled, isPhone } from '../utils/platform';
import { showMessage } from './overlays';
import { Sheet } from './Sheet';

const KINDS: [FeedbackKind, string][] = [['fel', 'Fel'], ['forslag', 'Förslag'], ['annat', 'Annat']];
const MAX_IMAGES = 3;
const wide = 'flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-semibold disabled:opacity-40';

/** Det som följer med automatiskt. Databasen tar emot högst 300 tecken. */
const details = (device: string[], theme: string) =>
  [...device, isInstalled() ? 'hemskärm' : insideApp ? `inne i ${insideApp}` : 'webbläsare', `${innerWidth} × ${innerHeight}`, theme === 'morkt' ? 'mörkt' : 'ljust', `version ${__BUILD__}`].join(' · ');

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
  const [showDone, setShowDone] = useState(false);
  const [chat, setChat] = useState(newChat);
  /** Alltid det senaste, även när två ändringar kommer direkt efter varandra. */
  const latest = useRef<FeedbackItem[]>([]);
  const queue = useRef(Promise.resolve());
  const show = (list: FeedbackItem[]) => {
    latest.current = list;
    setItems(list);
    onChange(list.filter(isUnread).length);
  };
  useEffect(() => void listFeedback().then(show, () => setFailed(true)), []);
  useEffect(() => void claudeChat().then(setChat, () => {}), []);
  useEffect(() => {
    if (jump && items) section.current?.scrollIntoView();
  }, [items === null]);

  /** Syns direkt och sparas i tur och ordning. Utan status ändras bara kommentaren. */
  const mark = (id: number, change: { status?: FeedbackStatus; note?: string }) => {
    const before = latest.current.find((i) => i.id === id)!;
    const status = change.status ?? (before.done ? 'klar' : before.todo ? 'atgarda' : 'ny');
    const note = change.note ?? before.note;
    show(latest.current.map((i) => (i.id === id ? { ...i, todo: status === 'atgarda', done: status === 'klar', note } : i)));
    queue.current = queue.current.then(() => markFeedback(id, status, note)).catch(async () => {
      showMessage('Det gick inte att spara. Försök igen.');
      await listFeedback().then(show, () => {});
    });
  };
  const copy = () => {
    // Sparar en kommentar som precis har skrivits.
    (document.activeElement as HTMLElement | null)?.blur();
    void navigator.clipboard?.writeText(chat.text).catch(() => {});
    showMessage(chat === newChat ? 'Texten är kopierad. Klistra in den om rutan hos Claude är tom.' : `Klistra in texten i chatten: ${chat.text}`);
  };

  const open = items?.filter((i) => !i.done) ?? [];
  const done = items?.filter((i) => i.done) ?? [];
  const todo = open.filter((i) => i.todo).length;
  const rows = (list: FeedbackItem[]) => <ul className="space-y-2">{list.map((item) => <Item key={item.id} item={item} onMark={(change) => mark(item.id, change)} />)}</ul>;

  return (
    <section ref={section} className="mt-6 min-h-[70dvh]">
      <h3 className="font-bold">Från deltagarna</h3>
      <p className="mt-0.5 mb-2 text-xs text-muted">Bara du ser det här.</p>
      {failed ? <p className="card p-4 text-sm text-muted">Ingen kontakt just nu. Öppna sidan igen om en stund.</p>
        : !items ? <p className="card p-4 text-sm text-muted">Hämtar</p>
        : items.length === 0 ? <p className="card p-4 text-sm text-muted">Ingen feedback än.</p>
        : (
          <>
            {todo > 0 && (
              <div className="card mb-2 p-4">
                <p className="text-sm font-bold">{todo} att åtgärda</p>
                <p className="mt-0.5 text-xs text-muted">Kommentaren sparas av sig själv. Du får en notis när det är klart.</p>
                <a href={chat.link} target="_blank" rel="noopener noreferrer" onClick={copy} className={`${wide} mt-3 bg-accent text-white`}>
                  <Send size={16} strokeWidth={1.75} /> Skicka till Claude
                </a>
              </div>
            )}
            {open.length > 0 ? rows(open) : <p className="card p-4 text-sm text-muted">Allt är klart.</p>}
            {done.length > 0 && (
              <button onClick={() => setShowDone(!showDone)} aria-expanded={showDone} className="mt-1 h-11 w-full text-sm font-semibold text-muted">
                {showDone ? 'Dölj klara' : `Visa klara (${done.length})`}
              </button>
            )}
            {showDone && rows(done)}
          </>
        )}
    </section>
  );
}

function Item({ item, onMark }: { item: FeedbackItem; onMark(change: { status?: FeedbackStatus; note?: string }): void }) {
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
    <li className={`card p-4 ${item.todo ? 'border-accent' : ''}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 truncate text-sm font-bold">Nr {item.id} · {item.username}</p>
        <p className="shrink-0 rounded-full bg-field px-2.5 py-1 text-xs font-semibold">{KINDS.find(([id]) => id === item.kind)?.[1]}</p>
      </div>
      <p className="text-xs text-muted">{time}</p>
      <p className="mt-2 text-sm break-words whitespace-pre-wrap">{item.body}</p>
      {images?.map((image, i) => <img key={i} src={image} alt={`Skärmbild ${i + 1}`} className="mt-3 w-full rounded-2xl border border-line" />)}
      <p className="mt-2 text-[11px] text-muted">{item.info}</p>
      {item.done && <p className="mt-3 rounded-2xl bg-green-600/10 px-4 py-3 text-sm break-words">{item.reply ? <><b>Åtgärdat.</b> {item.reply}</> : 'Klart utan åtgärd.'}</p>}
      {item.todo && (
        <p className="mt-3 flex items-center gap-2 rounded-2xl bg-accent/8 px-4 py-3 text-sm font-semibold">
          {item.working ? <LoaderCircle size={16} strokeWidth={2} className="shrink-0 animate-spin text-accent" /> : <Clock size={16} strokeWidth={1.75} className="shrink-0 text-accent" />}
          {item.working ? 'Claude arbetar med det här' : 'Väntar på Claude'}
        </p>
      )}
      {item.todo && !item.working && <Note key={item.id} saved={item.note} onSave={(note) => onMark({ note })} />}
      {item.images > 0 && !images && (
        <button onClick={open} disabled={working} className={`${wide} mt-3 bg-field`}>{working ? 'Hämtar' : item.images === 1 ? 'Visa bilden' : `Visa ${item.images} bilder`}</button>
      )}
      <div className="mt-2 flex gap-2">
        {item.done || item.todo
          ? <button onClick={() => onMark({ status: 'ny' })} className={`${wide} bg-field`}><Undo2 size={16} strokeWidth={1.75} /> {item.done ? 'Öppna igen' : 'Åtgärda inte'}</button>
          : <button onClick={() => onMark({ status: 'atgarda' })} className={`${wide} bg-ink text-bg`}><Wrench size={16} strokeWidth={1.75} /> Åtgärda</button>}
        {!item.done && !item.todo && <button onClick={() => onMark({ status: 'klar' })} className={`${wide} bg-field`}>Ingen åtgärd</button>}
      </div>
    </li>
  );
}

/** Kommentaren sparas när man lämnar fältet, även om man stänger sidan. */
function Note({ saved, onSave }: { saved: string; onSave(note: string): void }) {
  const [text, setText] = useState(saved);
  const latest = useRef({ text, saved, onSave });
  latest.current = { text, saved, onSave };
  const save = () => {
    const { text: now, saved: before, onSave: send } = latest.current;
    if (now.trim() !== before) send(now.trim());
  };
  useEffect(() => save, []);
  return (
    <label className="mt-3 block text-sm font-semibold">Till Claude
      <textarea value={text} maxLength={1000} rows={2} onChange={(e) => setText(e.target.value)} onBlur={save}
        placeholder="Valfritt: hur vill du ha det?" className="mt-1 block w-full resize-none rounded-2xl bg-field px-4 py-3 font-normal" />
    </label>
  );
}
