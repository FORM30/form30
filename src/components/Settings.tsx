/* Undersidorna i Profil: notiser, ljud och pass, konto och installation. */
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ChevronRight, Copy, Download, EllipsisVertical, ImageDown, LoaderCircle, Share, SquarePlus, Trash2, Upload, type LucideIcon } from 'lucide-react';
import { actions, useAppData } from '../state/store';
import { checkSignup } from '../logic/account';
import { formatCode, parse, serialize } from '../logic/backup';
import { formatDate, todayKey } from '../logic/date';
import { isLeader, restartAll } from '../sync/round';
import { deleteAccount, importCopy, logout, setPassword, useAccountStatus } from '../sync/account';
import { listMembers, removeMember, type Member } from '../sync/members';
import { signal, speak, unlockAudio } from '../utils/audio';
import { saveFile } from '../utils/download';
import { clearDrafts } from '../utils/drafts';
import { drawCode } from '../utils/codeImage';
import { canVibrate, homeScreen, insideApp, install, isAndroid, isApple, isChrome, isInstalled, isPhone, useInstall } from '../utils/platform';
import { disablePush, enablePush, pushSupport, savePush, type PushSupport } from '../utils/push';
import { OutsideButton, OutsideHelp } from './OpenOutside';
import { askConfirm, showMessage } from './overlays';
import { Sheet } from './Sheet';

const wide = 'flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-semibold disabled:opacity-40';

export function LinkRow({ icon: Icon, label, value, onClick }: { icon: LucideIcon; label: string; value?: string; onClick(): void }) {
  return (
    <button onClick={onClick} className="flex min-h-14 w-full items-center gap-3 px-4 text-left">
      <Icon size={18} strokeWidth={1.6} className="shrink-0 text-accent" />
      <span className="flex-1 text-sm font-semibold">{label}</span>
      {value && <span className="text-xs text-muted">{value}</span>}
      <ChevronRight size={18} strokeWidth={1.6} className="shrink-0 text-muted" />
    </button>
  );
}

function Toggle({ label, text, on, disabled, onChange }: { label: string; text?: string; on: boolean; disabled?: boolean; onChange(on: boolean): void }) {
  return (
    <button role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange(!on)}
      className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left disabled:opacity-45">
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{label}</span>
        {text && <span className="block text-xs text-muted">{text}</span>}
      </span>
      <span aria-hidden className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 ${on ? 'justify-end bg-accent' : 'justify-start bg-ink/20'}`}>
        <span className="size-5 rounded-full bg-white" />
      </span>
    </button>
  );
}

const Group = ({ children }: { children: ReactNode }) => <section className="card divide-y divide-line overflow-hidden">{children}</section>;

const SUPPORT: Record<Exclude<PushSupport, 'redo'>, string> = {
  testversion: 'Notiser fungerar inte i testversionen. De går att slå på när appen har en egen adress.',
  databas: 'Notiser går att slå på när databasen är ansluten.',
  hemskarm: 'Lägg först till appen på hemskärmen och öppna den därifrån. Det krävs för notiser på iPhone.',
  nekad: 'Notiser är blockerade för FORM 30. Tillåt dem i telefonens inställningar.',
  saknas: 'Den här webbläsaren stöder inte notiser.',
};

export function NotificationSettings({ onClose }: { onClose(): void }) {
  const { push, reminderTime, weekReport, name } = useAppData();
  const [support, setSupport] = useState(pushSupport);
  const [working, setWorking] = useState(false);
  const [leader, setLeader] = useState(false);
  useEffect(() => void isLeader().then(setLeader), []);

  const master = async (on: boolean) => {
    if (on && !name) return showMessage('Ange först ett användarnamn under Profil.');
    setWorking(true);
    if (on) {
      const ok = await enablePush();
      if (ok) actions.setPush({ on: true });
      else showMessage('Notiserna kunde inte slås på.');
      setSupport(pushSupport());
    } else {
      await disablePush();
      actions.setPush({ on: false });
    }
    setWorking(false);
  };
  const change = (patch: Partial<typeof push>) => {
    actions.setPush(patch);
    void savePush();
  };

  return (
    <Sheet title="Notiser" onClose={onClose}>
      <Group>
        <Toggle label="Pushnotiser" text="Visas även när appen är stängd" on={push.on && support === 'redo'} disabled={support !== 'redo' || working} onChange={(on) => void master(on)} />
      </Group>
      {support !== 'redo' && <p className="px-1 pt-2 text-xs text-muted">{SUPPORT[support]}</p>}
      <h3 className="mt-5 mb-2 text-sm font-bold">Det här vill jag få</h3>
      <Group>
        <Toggle label="Daglig påminnelse" text="Bara om dagens pass inte är gjort" on={push.reminder} onChange={(reminder) => change({ reminder })} />
        {push.reminder && (
          <div className="flex min-h-14 items-center justify-between gap-3 px-4">
            <label htmlFor="remind" className="text-sm font-semibold">Tid</label>
            <input id="remind" type="time" value={reminderTime} className="h-11 rounded-2xl bg-field px-3 font-semibold"
              onChange={(e) => { if (e.target.value) { actions.setReminderTime(e.target.value); void savePush(); } }} />
          </div>
        )}
        <Toggle label="Hejarop" text="När någon hejar på dig" on={push.cheer} onChange={(cheer) => change({ cheer })} />
        <Toggle label="Veckans vinnare" text="Måndag kl. 12" on={push.weekly} onChange={(weekly) => change({ weekly })} />
        {leader && <Toggle label="Ny feedback" text="Direkt när någon skickar. Bara du ser det här valet." on={push.feedback !== false} onChange={(feedback) => change({ feedback })} />}
      </Group>
      <h3 className="mt-5 mb-2 text-sm font-bold">I appen</h3>
      <Group>
        <Toggle label="Veckosummering" text="Visas första gången du öppnar appen en ny vecka" on={weekReport} onChange={actions.setWeekReport} />
      </Group>
    </Sheet>
  );
}

export function SoundSettings({ onClose }: { onClose(): void }) {
  const { voice, beeps, vibration, warmup } = useAppData();
  const test = () => {
    unlockAudio();
    if (beeps) signal.start();
    if (voice) void speak('kor', beeps ? 0.5 : 0);
    if (vibration && canVibrate) navigator.vibrate(200);
    if (!voice && !beeps) showMessage('Både tal och pip är avstängda.');
  };
  return (
    <Sheet title="Ljud och pass" onClose={onClose}>
      <Group>
        <Toggle label="Tal" text="Kör och Vila" on={voice} onChange={actions.setVoice} />
        <Toggle label="Pip" text="Tre korta pip räknar ner, sedan en lång ton" on={beeps} onChange={actions.setBeeps} />
        {canVibrate && <Toggle label="Vibration" text="Vid varje byte" on={vibration} onChange={actions.setVibration} />}
      </Group>
      <button onClick={test} className={`${wide} card mt-3`}>Testa ljudet</button>
      <p className="px-1 pt-2 text-xs text-muted">Hörs inget? Höj volymen och stäng av ljudlöst läge på telefonen.</p>
      <h3 className="mt-5 mb-2 text-sm font-bold">Pass</h3>
      <Group>
        <Toggle label="Uppvärmning" text="2 minuter före pass och fystest" on={warmup} onChange={actions.setWarmup} />
      </Group>
    </Sheet>
  );
}

const time = (iso: string) => new Date(iso).toLocaleString('sv-SE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const input = 'h-12 w-full rounded-2xl bg-field px-4';

/** Koden, med knappar för att spara den. Visas när kontot skapas och under Konto. */
export function RecoveryCode({ user, code, hint = '' }: { user: string; code: string; hint?: string }) {
  /** Ritas i förväg, eftersom iPhone bara delar en bild i samma stund som man trycker. */
  const picture = useRef<Blob | null>(null);
  useEffect(() => {
    try {
      drawCode(user, formatCode(code)).toBlob((blob) => { picture.current = blob; }, 'image/png');
    } catch { /* Koden visas ändå, och knappen föreslår en skärmbild. */ }
  }, [user, code]);
  const save = async () => {
    const ok = !!picture.current && await saveFile('form30-aterstallningskod.png', picture.current, { share: isApple });
    if (!ok) showMessage('Bilden kunde inte sparas. Ta en skärmbild i stället.');
    else if (!isApple) showMessage('Bilden är sparad bland hämtade filer och syns i telefonens galleri.');
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(formatCode(code));
      showMessage('Koden är kopierad. Spara den på ett säkert ställe.');
    } catch {
      showMessage('Koden kunde inte kopieras. Skriv av den i stället.');
    }
  };
  return (
    <>
      <p className="rounded-2xl bg-field px-2 py-3 text-center font-mono text-[15px] font-bold tracking-wide break-all select-all">{formatCode(code)}</p>
      <div className={`mt-2 grid gap-2 ${insideApp ? '' : 'grid-cols-2'}`}>
        {/* Inne i en annan app går det inte att spara filer. */}
        {!insideApp && <button type="button" onClick={save} className={`${wide} bg-ink text-bg`}><ImageDown size={16} strokeWidth={1.75} /> Spara som bild</button>}
        <button type="button" onClick={copy} className={`${wide} bg-field`}><Copy size={16} strokeWidth={1.75} /> Kopiera koden</button>
      </div>
      <p className="mt-2 text-[13px] text-muted">
        {isApple && !insideApp ? 'Välj Spara bild i rutan som öppnas, så hamnar den i Bilder. ' : ''}En skärmbild fungerar lika bra. {hint}
      </p>
    </>
  );
}

/** Egen omstart. De andra deltagarna påverkas inte. */
export function StartOver({ onClose }: { onClose(): void }) {
  const [start, setStart] = useState(todayKey);
  const restart = async () => {
    const ok = await askConfirm({
      title: 'Börja om?',
      body: `Dag 1 blir ${formatDate(start)}. Dina pass, steg, poäng, fystest, utmärkelser och din vikt raderas. Det går inte att ångra.`,
      action: 'Börja om',
    });
    if (!ok) return;
    clearDrafts();
    actions.startOver(start);
    showMessage(`Klart. Dag 1 är ${formatDate(start)}.`);
    onClose();
  };
  return (
    <Sheet title="Börja om" onClose={onClose}>
      <section className="card p-4">
        <p className="text-sm">Nollställer allt du har loggat: pass, steg, poäng, fystest, extra träning, utmärkelser och vikt. Du börjar om på 0 p i topplistan.</p>
        <p className="mt-2 text-sm text-muted">Ditt konto, namn och dina inställningar ligger kvar. De andra deltagarna påverkas inte.</p>
        <label htmlFor="start-over" className="mt-4 block text-sm font-semibold">Dag 1</label>
        <input id="start-over" type="date" min={todayKey()} value={start} onChange={(e) => setStart(e.target.value)} className={`${input} mt-1 min-w-0 font-semibold`} />
        <button onClick={restart} disabled={!start} className={`${wide} mt-2 bg-red-600/10 text-red-600 dark:text-red-400`}>Börja om från dag 1</button>
      </section>
    </Sheet>
  );
}

/** Visas bara för den som ansvarar för gruppen. */
function RestartAll() {
  const [start, setStart] = useState(todayKey);
  const [working, setWorking] = useState(false);
  const restart = async () => {
    const ok = await askConfirm({
      title: 'Nollställa för alla?',
      body: `Alla deltagare börjar om med dag 1 den ${formatDate(start)}. Pass, steg, poäng, fystest, utmärkelser och vikt raderas. Det går inte att ångra.`,
      action: 'Nollställ',
    });
    if (!ok) return;
    setWorking(true);
    if (!(await restartAll(start))) showMessage('Det gick inte att nollställa. Kontrollera uppkopplingen och försök igen.');
    setWorking(false);
  };
  return (
    <section className="card mt-3 p-4">
      <h3 className="font-bold">Ny start för alla</h3>
      <p className="mt-1 text-sm text-muted">Nollställer allt som är loggat, för alla deltagare. Konton, namn och inställningar ligger kvar. Bara du ser det här valet.</p>
      <label htmlFor="restart" className="mt-3 block text-sm font-semibold">Dag 1</label>
      <input id="restart" type="date" min={todayKey()} value={start} onChange={(e) => setStart(e.target.value)} className={`${input} mt-1 min-w-0 font-semibold`} />
      <button onClick={restart} disabled={!start || working} className={`${wide} mt-2 bg-red-600/10 text-red-600 dark:text-red-400`}>Nollställ för alla</button>
    </section>
  );
}

/** Visas bara för den som ansvarar för gruppen. */
function RemoveMembers() {
  const [members, setMembers] = useState<Member[]>([]);
  const [working, setWorking] = useState(false);
  const load = () => listMembers().then((list) => setMembers(list.filter((m) => !m.leader)), () => {});
  useEffect(() => void load(), []);

  const remove = async ({ username, name }: Member) => {
    const ok = await askConfirm({
      title: `Radera ${name}?`,
      body: 'Kontot, det som är sparat där, personens feedback och raden i topplistan raderas. Det går inte att ångra.',
      action: 'Radera',
    });
    if (!ok) return;
    setWorking(true);
    showMessage((await removeMember(username)) ? `${name} är raderad.` : 'Det gick inte att radera. Kontrollera uppkopplingen och försök igen.');
    await load();
    setWorking(false);
  };
  return (
    <section className="card mt-3 p-4">
      <h3 className="font-bold">Radera en deltagare</h3>
      <p className="mt-1 text-sm text-muted">Tar bort kontot och raden i topplistan. Bara du ser det här valet.</p>
      <ul className="mt-2 divide-y divide-line">
        {members.map((m) => (
          <li key={m.username} className="flex items-center gap-3 py-2">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{m.name}</span>
              <span className="block text-xs text-muted">
                {m.name.toLowerCase() === m.username ? '' : `Loggar in som ${m.username}. `}Senast sparat {time(m.saved_at)}
              </span>
            </span>
            <button aria-label={`Radera ${m.name}`} disabled={working} onClick={() => void remove(m)}
              className="grid size-11 shrink-0 place-items-center rounded-2xl bg-red-600/10 text-red-600 disabled:opacity-40 dark:text-red-400">
              <Trash2 size={18} strokeWidth={1.75} />
            </button>
          </li>
        ))}
      </ul>
      {members.length === 0 && <p className="text-sm text-muted">Det finns inga andra konton.</p>}
    </section>
  );
}

export function AccountSettings({ onClose }: { onClose(): void }) {
  const data = useAppData();
  const status = useAccountStatus();
  const [password, setNew] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [working, setWorking] = useState(false);
  const [leader, setLeader] = useState(false);
  const [startOver, setStartOver] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const { account } = data;
  useEffect(() => void isLeader().then(setLeader), []);

  const changePassword = async (event: FormEvent) => {
    event.preventDefault();
    const problem = checkSignup(account!.user, password);
    if (problem) return showMessage(problem);
    setWorking(true);
    const user = await setPassword(account!.code, password).catch(() => null);
    setWorking(false);
    if (!user) return showMessage('Lösenordet kunde inte bytas. Kontrollera uppkopplingen och försök igen.');
    setNew('');
    showMessage('Lösenordet är bytt.');
  };

  const leave = async () => {
    const ok = await askConfirm({ title: 'Logga ut?', body: 'Allt finns kvar i kontot och hämtas när du loggar in igen.', action: 'Logga ut' });
    if (!ok) return;
    setWorking(true);
    if (data.push.on) await disablePush();
    if (await logout()) return;
    setWorking(false);
    const force = await askConfirm({ title: 'Allt är inte sparat', body: 'Det senaste har inte kunnat skickas till kontot. Loggar du ut nu försvinner det.', action: 'Logga ut ändå' });
    if (force) await logout(true);
  };

  const erase = async () => {
    const alone = leader ? 'Du ansvarar för gruppen. Raderas ditt konto kan ingen längre nollställa för alla, radera deltagare eller läsa feedback. ' : '';
    const ok = await askConfirm({ title: 'Radera ditt konto?', body: `${alone}Alla uppgifter raderas överallt, även din rad i topplistan. Det går inte att ångra.`, action: 'Radera' });
    if (!ok) return;
    setWorking(true);
    if (data.push.on) await disablePush();
    if (await deleteAccount()) return;
    setWorking(false);
    showMessage('Kontot kunde inte raderas. Kontrollera uppkopplingen och försök igen.');
  };

  const exportFile = async () => {
    const ok = await saveFile(`form30-kopia-${todayKey()}.json`, new Blob([serialize(data)], { type: 'application/json' }), { share: true });
    if (!ok) showMessage('Filen kunde inte sparas här.');
  };

  const importFile = async (picked: File | undefined) => {
    if (!picked) return;
    const content = picked.size < 5_000_000 ? parse(await picked.text()) : null;
    if (file.current) file.current.value = '';
    if (!content) return showMessage('Filen är inte en kopia från FORM 30.');
    const ok = await askConfirm({ title: 'Ersätta uppgifterna?', body: 'Allt du har sparat byts ut mot innehållet i filen.', action: 'Ersätt' });
    if (!ok) return;
    importCopy(content);
    showMessage('Klart. Kopian är inläst.');
  };

  return (
    <Sheet title="Konto" onClose={onClose}>
      {account ? (
        <>
          <section className="card p-4">
            <p className="text-xs text-muted">Inloggad som</p>
            <p className="text-lg font-bold">{account.user}</p>
            <p className="mt-1 text-sm text-muted">
              {status === 'fel' ? 'Ingen kontakt just nu. Nytt försök görs automatiskt.' : status === 'sparar' ? 'Sparar' : `Senast sparat ${time(account.savedAt)}`}
            </p>
          </section>

          <section className="card mt-3 p-4">
            <h3 className="font-bold">Återställningskod</h3>
            <p className="mt-1 mb-3 text-sm text-muted">Behövs om du glömmer lösenordet. Ingen annan kan ta fram den åt dig.</p>
            {showCode ? <RecoveryCode user={account.user} code={account.code} /> : <button onClick={() => setShowCode(true)} className={`${wide} bg-field`}>Visa koden</button>}
          </section>

          <form onSubmit={changePassword} className="card mt-3 p-4">
            <label htmlFor="new-password" className="font-bold">Byt lösenord</label>
            <input type="text" autoComplete="username" value={account.user} readOnly hidden />
            <input id="new-password" type="password" autoComplete="new-password" placeholder="Nytt lösenord, minst 8 tecken" value={password}
              onChange={(e) => setNew(e.target.value)} className={`${input} mt-2`} />
            <button disabled={!password || working} className={`${wide} mt-2 bg-ink text-bg`}>Byt lösenord</button>
          </form>
        </>
      ) : (
        <section className="card p-4">
          <h3 className="font-bold">Testversion</h3>
          <p className="mt-1 text-sm text-muted">Konton finns när appen har en egen adress. Här sparas allt bara i den här webbläsaren.</p>
        </section>
      )}

      <section className="card mt-3 p-4">
        <h3 className="font-bold">Kopia som fil</h3>
        <p className="mt-1 text-sm text-muted">Filen innehåller allt, även vikt och fystest. Den är inte krypterad.</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button onClick={exportFile} className={`${wide} bg-field`}><Download size={16} strokeWidth={1.75} /> Spara fil</button>
          <button onClick={() => file.current?.click()} className={`${wide} bg-field`}><Upload size={16} strokeWidth={1.75} /> Läs in fil</button>
        </div>
        <input ref={file} type="file" accept=".json,application/json" aria-label="Läs in fil" onChange={(e) => void importFile(e.target.files?.[0])} className="hidden" />
      </section>

      {account && leader && (
        <>
          <section className="card mt-3 p-4">
            <h3 className="font-bold">Nollställ bara mig</h3>
            <p className="mt-1 text-sm text-muted">Raderar det du själv har loggat. Kontot ligger kvar och de andra påverkas inte.</p>
            <button onClick={() => setStartOver(true)} className={`${wide} mt-3 bg-red-600/10 text-red-600 dark:text-red-400`}>Nollställ bara mig</button>
          </section>
          <RestartAll />
          <RemoveMembers />
        </>
      )}
      {startOver && <StartOver onClose={() => setStartOver(false)} />}

      {account && (
        <>
          <button onClick={leave} disabled={working} className={`${wide} card mt-3`}>Logga ut</button>
          <button onClick={erase} disabled={working} className="mt-1 h-11 w-full text-sm text-red-600 dark:text-red-400 underline underline-offset-4">Radera kontot</button>
        </>
      )}
    </Sheet>
  );
}

/** Text, hjälp om det inte syns och ikonen som den ser ut på telefonen. */
type InstallStep = [text: string, help?: string, icon?: LucideIcon];
const GUIDES: { title: string; browser: string; steps: InstallStep[] }[] = [
  { title: 'iPhone och iPad', browser: 'Safari', steps: [
    ['Tryck på Dela.', 'Syns den inte? Öppna menyn vid adressfältet, ofta tre prickar.', Share],
    ['Välj Lägg till på hemskärmen.', 'Bläddra nedåt i listan. Syns det inte trycker du på Visa mer.', SquarePlus],
    ['Tryck på Lägg till.', 'Finns valet Öppna som webbapp ska det vara på.'],
    ['Öppna FORM 30 från hemskärmen.'],
  ] },
  { title: 'Android', browser: 'Chrome', steps: [
    ['Tryck på de tre prickarna uppe till höger.', undefined, EllipsisVertical],
    ['Välj Lägg till på startskärmen och sedan Installera.'],
    ['Öppna FORM 30 från startskärmen.'],
  ] },
];

/** Chrome och Samsungs webbläsare kan installera med en knapp. Den blir tillgänglig någon sekund efter att sidan har öppnats. */
const PATIENCE = 4000;
export function useInstaller() {
  const { prompt, installed } = useInstall();
  const [waiting, setWaiting] = useState(() => isAndroid && !insideApp && !isInstalled() && performance.now() < PATIENCE);
  useEffect(() => {
    const id = setTimeout(() => setWaiting(false), Math.max(0, PATIENCE - performance.now()));
    return () => clearTimeout(id);
  }, []);
  return { prompt, installed, waiting: waiting && !prompt && !installed };
}

function AppCard({ children }: { children: ReactNode }) {
  return (
    <section className="card mb-3 flex items-center gap-4 p-4">
      <img src="./icon-192.png" alt="" className="size-14 shrink-0 rounded-2xl border border-line" />
      <p className="text-sm">{children}</p>
    </section>
  );
}

export function InstallButton({ prompt, waiting }: Pick<ReturnType<typeof useInstaller>, 'prompt' | 'waiting'>) {
  return (
    <button onClick={() => prompt && void install(prompt)} disabled={waiting} className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-accent font-bold text-white disabled:opacity-60">
      {waiting ? <LoaderCircle size={19} strokeWidth={2} className="animate-spin" /> : <Download size={19} strokeWidth={1.75} />} Installera FORM 30
    </button>
  );
}

/** På en telefon visas bara det som gäller i den webbläsare man är i. button: guiden har knappen längst ner i stället. */
export function InstallSteps({ button = true }: { button?: boolean }) {
  const { prompt, installed, waiting } = useInstaller();
  if (insideApp) return <><OutsideButton /><OutsideHelp /></>;
  if (installed) {
    return (
      <AppCard>
        {installed === 'nu' ? 'Installationen kan ta upp till en minut.' : 'Appen finns redan på telefonen.'} Ikonen ligger på startskärmen eller bland dina andra appar.
      </AppCard>
    );
  }
  if (isPhone && (prompt || waiting)) {
    return (
      <>
        <AppCard>Tryck på <strong>Installera FORM 30</strong> och bekräfta med <strong>Installera</strong>. Ikonen hamnar på startskärmen.</AppCard>
        {button && <InstallButton prompt={prompt} waiting={waiting} />}
      </>
    );
  }
  return (
    <>
      {prompt && <div className="mb-3"><InstallButton prompt={prompt} waiting={false} /></div>}
      {isAndroid && !isChrome && <><p className="mb-2 px-1 text-sm">Enklast går det i Chrome.</p><div className="mb-3"><OutsideButton /></div></>}
      {(isPhone ? [GUIDES[isApple ? 0 : 1]] : GUIDES).map(({ title, browser, steps }) => (
        <section key={title} className="card mb-3 p-4">
          <h3 className="font-bold">{title}</h3>
          <ol className="mt-3 space-y-3 text-sm">
            {[...(isPhone ? [] : [[`Öppna länken i ${browser} på telefonen.`] as InstallStep]), ...steps].map(([step, help, Icon], i) => (
              <li key={step} className="flex gap-3">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-field text-xs font-bold">{i + 1}</span>
                <span className="min-w-0 flex-1 pt-0.5">{step}{help && <span className="block text-xs text-muted">{help}</span>}</span>
                {Icon && <Icon aria-hidden size={22} strokeWidth={1.6} className="shrink-0 text-accent" />}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </>
  );
}

export function InstallGuide({ onClose }: { onClose(): void }) {
  return (
    <Sheet title={`Lägg till på ${homeScreen}`} onClose={onClose}>
      <p className="mb-3 text-sm text-muted">Då öppnas FORM 30 som en vanlig app: i helskärm, utan nät och med notiser. Behöver du logga in där använder du samma konto, så följer allt med.</p>
      <InstallSteps />
      {isInstalled() && <p className="text-center text-sm text-muted">Appen är redan tillagd.</p>}
    </Sheet>
  );
}
