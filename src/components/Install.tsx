/* Installationen: första sidan på en telefon, samma steg under Profil och i välkomstguiden. */
import { useEffect, useState, type ReactNode } from 'react';
import { AlignLeft, ArrowDown, Check, ChevronDown, ChevronLeft, Copy, Download, Ellipsis, EllipsisVertical, ExternalLink, LoaderCircle, RotateCw, Share, SquarePlus, type LucideIcon } from 'lucide-react';
import { loginOnly } from '../config/invitation';
import { useAppData } from '../state/store';
import { APP_LINK, failedToOpen, fromOld, HAVE_APP, homeScreen, insideApp, install, isApple, isChrome, isPhone, OLD_NAME, safariVersion, stayInBrowser, useInstall } from '../utils/platform';
import { OutsideButton, OutsideHelp } from './OpenOutside';
import { askConfirm } from './overlays';
import { Sheet } from './Sheet';
import { LookButton } from './Viewing';

/** Text, hjälp om det inte syns och ikonen som den ser ut på telefonen. */
export interface Step { text: string; help?: string; icon?: LucideIcon; picture?: ReactNode; state?: 'nu' | 'klar' }

const primary = 'flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-accent font-bold text-white disabled:opacity-60';
const quiet = 'mt-1 h-11 w-full text-sm font-semibold text-muted';

const isPad = isApple && !/iPhone|iPod/.test(navigator.userAgent);
const safari = isApple ? safariVersion(navigator.userAgent) : 0;
/** Safaris knappar ligger längst ner på iPhone: sidmenyn till vänster om adressen från iOS 27, tre prickar till höger i iOS 26, Dela i mitten före det. */
const pointer = isPad || !safari ? null : safari >= 27 ? 'left-[20%]' : safari === 26 ? 'right-3' : 'left-1/2 -translate-x-1/2';

/** Safaris fält längst ner i iOS 27, med sidmenyn inringad. */
const SafariBar = () => (
  <span aria-hidden className="mt-2 flex h-11 items-center gap-2 text-muted">
    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-field opacity-60"><ChevronLeft size={17} strokeWidth={1.75} /></span>
    <span className="flex h-10 min-w-0 flex-1 items-center justify-between rounded-full bg-field pr-3 pl-1">
      <span className="grid size-8 place-items-center rounded-full bg-card text-accent ring-2 ring-accent"><AlignLeft size={17} strokeWidth={2.25} /></span>
      <span className="text-xs text-ink">fysstark.se</span>
      <RotateCw size={14} strokeWidth={1.75} />
    </span>
    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-field opacity-60"><Copy size={15} strokeWidth={1.75} /></span>
  </span>
);

const APPLE_START: Step[] = !safari ? [{ text: 'Tryck på Dela vid adressfältet.', help: 'Syns den inte? Öppna webbläsarens meny.', icon: Share }]
  : isPad ? [{ text: 'Tryck på Dela uppe till höger.', icon: Share }]
    : safari >= 27 ? [
      { text: 'Tryck på strecken till vänster om adressen.', help: 'Ser du Dela direkt trycker du på den i stället.', picture: <SafariBar /> },
      { text: 'Välj Dela, överst i listan.', icon: Share },
    ] : safari === 26 ? [
      { text: 'Tryck på de tre prickarna längst ner till höger.', help: 'Ser du Dela direkt trycker du på den i stället.', icon: Ellipsis },
      { text: 'Välj Dela.', icon: Share },
    ] : [{ text: 'Tryck på Dela längst ner på skärmen.', icon: Share }];
const APPLE: Step[] = [
  ...APPLE_START,
  ...(safari >= 26 ? [
    { text: 'Tryck på Visa mer.', help: 'Hoppa över det om du redan ser nästa val.', icon: ChevronDown },
    { text: 'Välj Lägg till på hemskärmen.', icon: SquarePlus },
  ] : [{ text: 'Välj Lägg till på hemskärmen.', help: 'Bläddra nedåt i listan. Syns det inte trycker du på Visa mer.', icon: SquarePlus }]),
  { text: 'Tryck på Lägg till.', help: 'Finns valet Öppna som webbapp ska det vara på.' },
];
const ANDROID: Step[] = [
  { text: 'Tryck på de tre prickarna i Chrome.', icon: EllipsisVertical },
  { text: 'Välj Installera och skapa genväg.', help: 'I äldre Chrome heter det Installera appen eller Lägg till på startskärmen.' },
  { text: 'Tryck på Installera.', help: 'Kommer frågan en gång till trycker du på Installera igen.' },
];
const FIND = 'Syns inte ikonen där? Svep uppåt, så visas alla dina appar.';

/** Chrome och Samsungs webbläsare kan installera med en knapp. Den blir tillgänglig någon sekund efter att sidan har öppnats. */
const PATIENCE = performance.now() + 5000;
function useWaiting() {
  const [waiting, setWaiting] = useState(() => performance.now() < PATIENCE);
  useEffect(() => {
    const id = setTimeout(() => setWaiting(false), Math.max(0, PATIENCE - performance.now()));
    return () => clearTimeout(id);
  }, []);
  return waiting;
}

/** intro: får inte plats på de minsta skärmarna. working: installationen pågår, och då får sidan inte laddas om. */
interface View { title: string; intro?: string; text?: string; steps: Step[]; note?: string; button?: ReactNode; working?: boolean }

/** Det som gäller på den här telefonen just nu. */
function useView(): View {
  const { prompt, installed, ready } = useInstall();
  const waiting = useWaiting();
  const user = useAppData().account?.user;
  const signUp: Step = loginOnly ? { text: 'Logga in.' } : { text: 'Skapa ditt konto.', help: 'Eller logga in om du redan har ett.' };
  const intro = user ? 'Då öppnas den som en vanlig app, i helskärm och med notiser.' : isApple ? 'Appen är gratis och finns inte i App Store. Du lägger till den härifrån, på en minut.'
    : '30 dagar med korta pass hemma. Appen är gratis och klar att använda på en minut.';

  if (isApple) {
    return {
      title: 'Lägg till appen på hemskärmen', intro,
      steps: [...APPLE, { text: 'Öppna Fysstark från hemskärmen.', help: user ? `Logga in som ${user}, så följer allt med.` : loginOnly ? 'Där loggar du in.' : 'Där skapar du ditt konto eller loggar in.' }],
      note: user ? 'Har du glömt lösenordet? Fortsätt här i webbläsaren. Koden för att välja ett nytt finns under Profil, Konto.'
        : fromOld ? 'Den gamla appen tar du bort när du har loggat in i den nya.' : HAVE_APP,
    };
  }
  // På Android delar appen lagring med webbläsaren som den installeras från.
  const last: Step = user ? { text: 'Klart att träna.', help: `Du är redan inloggad som ${user}.` } : signUp;
  const open = <a href={APP_LINK} target="_blank" rel="noopener noreferrer" className={primary}><ExternalLink size={19} strokeWidth={1.75} /> Öppna Fysstark</a>;
  if (failedToOpen) {
    return {
      title: 'Öppna appen från startskärmen', text: 'Webbläsaren kunde inte öppna den åt dig.',
      steps: [
        { text: 'Gå till startskärmen och tryck på Fysstark.', help: `${FIND}${OLD_NAME}` },
        { text: 'Går det inte?', help: 'Tryck på de tre prickarna i Chrome och välj Öppna Fysstark. Är appen nyss installerad kan den behöva en minut till.', icon: EllipsisVertical },
      ],
    };
  }
  const nextTime = `Nästa gång öppnar du den från startskärmen. ${FIND}`;
  if (installed === 'redan') {
    return { title: 'Appen finns på telefonen', text: 'Öppna den i stället för webbsidan.', steps: [{ text: 'Tryck på Öppna Fysstark.', help: `${nextTime}${OLD_NAME}`, state: 'nu' }], button: open };
  }
  if (installed) {
    return {
      title: ready ? 'Appen är installerad' : 'Appen installeras',
      text: ready ? 'Öppna den, så kommer du rätt direkt.' : 'Det kan ta upp till en minut. Vänta kvar här.',
      steps: [
        { text: 'Installera appen.', state: ready ? 'klar' : 'nu' },
        { text: 'Öppna den.', help: ready ? nextTime : 'Knappen här nere byts när installationen är klar.', state: ready ? 'nu' : undefined },
        last,
      ],
      working: !ready,
      button: ready ? open : <button disabled className={primary}><LoaderCircle size={19} strokeWidth={2} className="animate-spin" /> Installeras</button>,
    };
  }
  if (prompt || waiting) {
    return {
      title: 'Installera appen', intro,
      steps: [
        { text: 'Tryck på Installera appen.', help: 'Telefonen frågar en gång till. Tryck på Installera.', state: 'nu' },
        { text: 'Öppna den.', help: 'Knappen här nere byts när installationen är klar.' },
        last,
      ],
      button: (
        <button onClick={() => prompt && void install(prompt)} disabled={!prompt} className={primary}>
          {prompt ? <Download size={19} strokeWidth={1.75} /> : <LoaderCircle size={19} strokeWidth={2} className="animate-spin" />} Installera appen
        </button>
      ),
    };
  }
  if (isChrome) return { title: 'Installera appen', intro, steps: [...ANDROID, { text: 'Öppna Fysstark från startskärmen.', help: FIND }] };
  return {
    title: 'Installera appen', intro,
    steps: [
      { text: 'Öppna sidan i Chrome.', help: 'Där går det att installera med en knapp.', state: 'nu' },
      { text: 'Tryck på Installera appen.' },
      user ? { text: `Öppna appen och logga in som ${user}.`, help: 'Allt du har sparat följer med.' } : { ...signUp, text: loginOnly ? 'Öppna appen och logga in.' : 'Öppna appen och skapa ditt konto.' },
    ],
    button: <OutsideButton />,
  };
}

export function Steps({ items }: { items: Step[] }) {
  return (
    <ol className="space-y-3 text-sm short:space-y-2.5">
      {items.map(({ text, help, icon: Icon, picture, state }, i) => (
        <li key={text} aria-current={state === 'nu' ? 'step' : undefined} className="flex gap-3">
          <span className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold ${state === 'nu' ? 'bg-ink text-bg' : state ? 'bg-accent text-white' : 'bg-field'}`}>
            {state === 'klar' ? <Check aria-label="Klart" size={14} strokeWidth={2.5} /> : i + 1}
          </span>
          <span className="min-w-0 flex-1 pt-0.5">{text}{help && <span className="block text-xs text-muted">{help}</span>}{picture}</span>
          {Icon && <Icon aria-hidden size={22} strokeWidth={1.6} className="shrink-0 text-accent" />}
        </li>
      ))}
    </ol>
  );
}

/** Första sidan när länken öppnas på en telefon. onStay: fortsätter i webbläsaren. onLook: tittar runt utan konto. joining: tryckte på Skapa konto i visningsläget. */
export function InstallPage({ onStay, onLook, joining = false }: { onStay(): void; onLook?(): void; joining?: boolean }) {
  const view = useView();
  const { title, intro, steps, note, button, working } = view;
  /** På iPhone behöver det sägas varför man hamnar här igen. Annars ser det ut som att knappen inte fungerar. */
  const explain = joining && isApple;
  const text = explain ? 'Kontot skapar du i appen. Lägg först till den så här, det tar en minut.' : view.text;
  /** Den som redan har installerat ska öppna appen. */
  const { installed } = useInstall();
  /** På iPhone sparar appen på hemskärmen för sig, skild från webbläsaren. På Android är de samma. */
  const stay = async () => {
    const ok = !isApple || await askConfirm({
      title: 'Fortsätta i webbläsaren?',
      body: 'Notiser fungerar bara i appen på hemskärmen. Lägger du till den senare behöver du logga in där.',
      action: 'Fortsätt här',
    });
    if (!ok) return;
    stayInBrowser();
    onStay();
  };
  return (
    <div role="dialog" aria-modal="true" aria-label={title} data-idle={working ? undefined : true} className="app-height fixed inset-x-0 top-0 z-50 flex flex-col bg-bg">
      <div className="flex-1 overflow-y-auto overscroll-contain px-4">
        <div className="safe-top mx-auto w-full max-w-[460px] pb-4">
          <div className="mb-5 flex items-center gap-3 short:mb-3 tiny:mb-2">
            <img src="./icon-192.png" alt="" className="size-14 rounded-2xl short:size-11 short:rounded-xl tiny:size-9" />
            <p className="text-[22px] leading-none font-extrabold tracking-tight">Fys<span className="text-accent">stark</span></p>
          </div>
          <div aria-live="polite">
            <h1 className="text-[28px] leading-tight font-extrabold tracking-tight short:text-2xl">{title}</h1>
            <p className={`mt-1.5 text-[15px] text-muted ${text ? '' : 'tiny:hidden'}`}>{text ?? intro}</p>
          </div>
          <section className="card mt-5 p-4 short:mt-3"><Steps items={steps} /></section>
          {note && <p className="mt-3 px-1 text-[13px] text-muted">{note}</p>}
        </div>
      </div>
      <div className="safe-bottom px-4 pt-2">
        <div className="relative mx-auto w-full max-w-[460px]">
          {button}
          {onLook && !installed && !failedToOpen && <div className="mt-2"><LookButton onClick={onLook} /></div>}
          <button onClick={() => void stay()} className={`${quiet} ${pointer === 'left-[20%]' ? 'pl-24' : ''}`}>{explain ? 'Skapa konto här i stället' : 'Fortsätt här i webbläsaren'}</button>
          {pointer && <ArrowDown aria-hidden size={26} strokeWidth={2} className={`pointer-events-none text-accent motion-safe:animate-bounce ${pointer.startsWith('left-1/2') ? 'mx-auto' : `absolute bottom-1 ${pointer}`}`} />}
        </div>
      </div>
    </div>
  );
}

/** Stegen utan egen sida. På en dator visas de för båda sorternas telefoner. */
export function InstallSteps() {
  const { title, steps, note, button } = useView();
  if (insideApp) return <><OutsideButton /><OutsideHelp /></>;
  if (isPhone) {
    return (
      <>
        <section className="card p-4">
          <h3 className="mb-3 font-bold">{title}</h3>
          <Steps items={steps} />
        </section>
        {note && <p className="mt-2 px-1 text-[13px] text-muted">{note}</p>}
        {button && <div className="mt-3">{button}</div>}
      </>
    );
  }
  return (
    <>
      {([
        ['iPhone och iPad', 'Safari', [{ text: 'Tryck på Dela.', help: 'Syns den inte trycker du först på strecken eller de tre prickarna vid adressen.', icon: Share }, ...APPLE.slice(-2), { text: 'Öppna Fysstark från hemskärmen.' }]],
        ['Android', 'Chrome', [{ text: 'Tryck på Installera appen.', help: 'Telefonen frågar en gång till. Tryck på Installera.' }, { text: 'Tryck på Öppna Fysstark när det är klart.' }]],
      ] as [string, string, Step[]][]).map(([name, browser, list]) => (
        <section key={name} className="card mb-3 p-4">
          <h3 className="mb-3 font-bold">{name}</h3>
          <Steps items={[{ text: `Öppna länken i ${browser} på telefonen.` }, ...list]} />
        </section>
      ))}
    </>
  );
}

export function InstallGuide({ onClose }: { onClose(): void }) {
  return (
    <Sheet title={`Lägg till på ${homeScreen}`} onClose={onClose}>
      <p className="mb-3 text-sm text-muted">Då öppnas Fysstark som en vanlig app: i helskärm, utan nät och med notiser.</p>
      <InstallSteps />
    </Sheet>
  );
}
