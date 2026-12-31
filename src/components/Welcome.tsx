/* Välkomstguiden: konto, läge och startdag. Visas tills man är klar. Installationen kommer före, i Install.tsx. */
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, CalendarDays, ChartColumn, Clock, Dumbbell, Home, LoaderCircle, Trophy, User, Users, X, type LucideIcon } from 'lucide-react';
import { checkFullName, checkSignup, MIN_PASSWORD } from '../logic/account';
import { loginOnly } from '../config/invitation';
import { readCode } from '../logic/backup';
import { formatMonth, todayKey } from '../logic/date';
import { beforeGroupStart } from '../logic/program';
import { actions, useAppData } from '../state/store';
import { createAccount, login, recover, type LoginResult, type SignupResult } from '../sync/account';
import { connected } from '../sync/supabase';
import type { AppData } from '../types';
import { homeScreen, isInstalled, PREVIEW } from '../utils/platform';
import { ExerciseMedia } from './ExerciseMedia';
import { InfoButton } from './InfoButton';
import { InstallSteps } from './Install';
import { PasswordInput } from './PasswordInput';
import { RecoveryCode } from './Settings';
import { LookButton } from './Viewing';

const wholeDate = (key: string) => formatMonth(key, { weekday: 'long', day: 'numeric', month: 'long' });

/** Startdagen går inte att välja, så att ingen hamnar ur fas med gruppen av misstag. */
function startText({ mode, startDate, joined }: AppData): string {
  const why = 'så att du kan följa din utveckling';
  const test = mode === 'vuxen';
  // Kom med efter gruppens dag 1.
  if (joined) {
    return `Du börjar i dag, ${wholeDate(todayKey())}${test ? `, med ett fystest, ${why}` : ''}. Sedan följer du samma schema som alla andra i gruppen. ${test ? 'Gör du testet' : 'Gör du ditt första pass'} en senare dag blir den dagen din startdag.`;
  }
  const first = test ? ` Dag 1 är ett fystest, ${why}.` : '';
  if (startDate <= todayKey()) return `Alla i gruppen börjar i dag, ${wholeDate(startDate)}.${first}`;
  return `Alla i gruppen börjar ${wholeDate(startDate)}.${first}${beforeGroupStart() ? ' Fram till dess kan du prova appen. Det du gör då nollställs före starten.' : ''}`;
}

type Step = 'start' | 'hemskarm' | 'konto' | 'loggain' | 'glomt' | 'kod' | 'upplagg' | 'flikar';

const primary = 'flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-accent font-bold text-white disabled:opacity-40';
const quiet = 'mt-1 h-11 w-full text-sm font-semibold text-muted';
const box = 'h-13 w-full rounded-2xl border border-line bg-card px-4';
const field = `mt-1 ${box}`;

const ERRORS: Record<Exclude<SignupResult | LoginResult, 'klar'>, string> = {
  upptaget: 'Användarnamnet är upptaget. Välj ett annat, eller logga in om det är ditt.',
  fullt: 'Gruppen är full. Kontakta den som bjöd in dig.',
  saknas: 'Det finns inget konto med de uppgifterna.',
  losenord: 'Lösenordet stämmer inte.',
  last: 'För många försök. Vänta 15 minuter och försök igen.',
  fel: 'Ingen kontakt just nu. Kontrollera uppkopplingen och försök igen.',
};

const PROMISES: [LucideIcon, string, string][] = [
  [Clock, '15 minuter om dagen', 'Färdiga pass med klocka. Barn kör 10 minuter.'],
  [Home, 'Ingen utrustning', 'Bara kroppsvikt och lite golvyta.'],
  [Trophy, 'Poäng och topplista', 'Pass ger 100 p och steg upp till 50 p per dag.'],
];

const TABS: [LucideIcon, string, string][] = [
  [Dumbbell, 'Träna', 'Dagens pass, dagens steg och dagens poäng.'],
  [CalendarDays, 'Schema', 'Alla 30 dagar. Här tar du igen missade pass, fyller i glömda steg och markerar sjukdag.'],
  [Users, 'Deltagare', 'Topplista vecka för vecka, hejarop och gemensamt veckomål.'],
  [ChartColumn, 'Utveckling', 'Statistik, utmärkelser, fystest och vikt. Privat för dig.'],
  [User, 'Profil', 'Konto, notiser, ljud och alla regler.'],
];

function Rows({ items }: { items: [LucideIcon, string, string][] }) {
  return (
    <ul className="card divide-y divide-line">
      {items.map(([Icon, title, text]) => (
        <li key={title} className="flex items-center gap-4 px-4 py-3">
          <Icon size={22} strokeWidth={1.6} className="shrink-0 text-accent" />
          <div>
            <p className="text-sm font-bold">{title}</p>
            <p className="text-[13px] text-muted">{text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** replay: öppnad från Profil. Då visas bara det som är läsning. first: öppnar formuläret direkt. onLook: tittar runt utan konto. */
export function Welcome({ replay = false, first, onLook, onClose }: { replay?: boolean; first?: 'konto' | 'loggain'; onLook?(): void; onClose(): void }) {
  const data = useAppData();
  const [name, setName] = useState(data.name);
  const [fullName, setFullName] = useState(data.fullName);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  /** Alla fel om användarnamnet börjar så och visas under det fältet. Övriga visas under lösenordet. */
  const nameError = error.startsWith('Användarnamnet');
  const fullNameError = error !== '' && error === checkFullName(fullName);

  const install: Step[] = PREVIEW || (replay && !isInstalled()) ? ['hemskarm'] : [];
  const path: Step[] = replay ? ['start', ...install, 'flikar']
    : ['start', ...install, 'konto', ...(PREVIEW ? [] : ['kod'] as Step[]), 'upplagg', 'flikar'];
  // Efter att kontot har skapats går det inte att backa till formuläret, inte heller om sidan laddas om.
  const [step, show] = useState<Step>(!replay && data.account ? 'kod' : first ?? 'start');
  const setStep = (to: Step) => {
    setError('');
    show(to);
  };
  const [wantsLogin, setWantsLogin] = useState(first === 'loggain');
  const at = path.indexOf(step === 'loggain' || step === 'glomt' ? 'konto' : step);

  const next = () => {
    const target = path[at + 1];
    if (!target) return onClose();
    setStep(target === 'konto' && wantsLogin ? 'loggain' : target);
  };
  const back = step === 'glomt' ? () => setStep('loggain')
    : at > 0 && (replay || step === 'hemskarm' || step === 'konto' || step === 'loggain' || (step === 'upplagg' && PREVIEW) || step === 'flikar')
      ? () => setStep(path[at - 1]) : null;

  useEffect(actions.suggestStart, []);
  const begin = (existing: boolean) => {
    // Sidan kan ha legat öppen i flera dagar.
    actions.suggestStart();
    setWantsLogin(existing);
    const target = path[1];
    setStep(target === 'konto' && existing ? 'loggain' : target);
  };

  const attempt = async (work: () => Promise<SignupResult | LoginResult>, done: () => void) => {
    setError('');
    setWorking(true);
    const result = await work();
    setWorking(false);
    if (result === 'klar') {
      setPassword('');
      done();
    } else setError(ERRORS[result]);
  };
  // Den som loggar in har redan valt läge och startdag.
  const loggedIn = () => {
    actions.markWelcomeSeen();
    onClose();
  };

  const signUp = (event: FormEvent) => {
    event.preventDefault();
    if (!connected) {
      if (name.trim().length < 2) return setError('Användarnamnet ska ha minst 2 tecken.');
      actions.setName(name);
      return next();
    }
    const problem = checkFullName(fullName) ?? checkSignup(name, password);
    if (problem) return setError(problem);
    void attempt(() => createAccount(name, password, fullName), () => setStep('kod'));
  };
  const signIn = (event: FormEvent) => {
    event.preventDefault();
    void attempt(() => login(name, password), loggedIn);
  };
  const reset = (event: FormEvent) => {
    event.preventDefault();
    const valid = readCode(code);
    if (!valid) return setError('Koden ska ha 20 tecken. Kontrollera att allt kom med.');
    if (password.length < MIN_PASSWORD) return setError(`Lösenordet ska ha minst ${MIN_PASSWORD} tecken.`);
    void attempt(() => recover(valid, password), loggedIn);
  };

  const problem = (text: string) => <p role="alert" className={`text-sm font-semibold text-red-600 dark:text-red-400 ${text ? '' : 'hidden'}`}>{text}</p>;
  const problemText = problem(nameError || fullNameError ? '' : error);
  const wrong = 'border-red-600 dark:border-red-400';
  const fullNameField = (
    <div className="space-y-2">
      <label className="block text-sm font-semibold">För- och efternamn
        <input name="fullname" autoComplete="name" autoCapitalize="words" autoCorrect="off" spellCheck={false} maxLength={60} value={fullName} aria-invalid={fullNameError}
          onChange={(e) => { setFullName(e.target.value); setError(''); }} className={`${field} ${fullNameError ? wrong : ''}`} />
      </label>
      {problem(fullNameError ? error : '')}
    </div>
  );
  /** note: visas bara när kontot skapas. */
  const nameField = (note?: string) => (
    <div className="space-y-2">
      <label className="block text-sm font-semibold">Användarnamn
        {note && <span className="block text-[13px] font-normal text-muted">{note}</span>}
        <input name="username" autoComplete="username" autoCapitalize="words" autoCorrect="off" spellCheck={false} maxLength={30} value={name} aria-invalid={nameError}
          onChange={(e) => { setName(e.target.value); setError(''); }} className={`${field} ${nameError ? wrong : ''}`} />
      </label>
      {problem(nameError ? error : '')}
    </div>
  );
  const passwordField = (label: string, kind: 'new-password' | 'current-password') => (
    <div className="text-sm font-semibold">
      <label htmlFor="password" className="block">{label}</label>
      <PasswordInput id="password" name="password" autoComplete={kind} value={password} hide={working} onChange={(e) => { setPassword(e.target.value); setError(''); }}
        className="mt-1" box={box} />
    </div>
  );
  const submit = (label: string, ready: boolean) => (
    <button type="submit" form="form" disabled={working || !ready} className={primary}>
      {working && <LoaderCircle size={19} strokeWidth={2} className="animate-spin" />}{label}
    </button>
  );

  const view: Record<Step, { title: string; text: string; body: ReactNode; footer: ReactNode }> = {
    start: {
      title: 'Välkommen till Fysstark', text: '30 dagar med korta pass hemma.',
      body: (
        <>
          <div aria-hidden className={`card mb-3 overflow-hidden ${onLook ? 'h-[clamp(104px,16dvh,250px)]' : 'h-[clamp(130px,26dvh,250px)]'}`}><ExerciseMedia id="krysshopp" playing /></div>
          <Rows items={PROMISES} />
        </>
      ),
      footer: (
        <>
          <button onClick={() => (replay ? next() : begin(loginOnly))} className={primary}>{replay ? 'Nästa' : loginOnly ? 'Logga in' : 'Kom igång'}</button>
          {onLook && <div className="mt-2"><LookButton onClick={onLook} /></div>}
          {!replay && connected && (loginOnly ? <a href="./?start" className={`${quiet} grid place-items-center`}>Jag har en inbjudan</a>
            : <button onClick={() => begin(true)} className={quiet}>Jag har redan ett konto</button>)}
        </>
      ),
    },
    hemskarm: {
      title: `Lägg Fysstark på ${homeScreen}`, text: 'Då öppnas den som en vanlig app, i helskärm och med notiser.',
      body: (
        <>
          <InstallSteps />
          {PREVIEW && <p className="text-[13px] text-muted">Testversion: gör detta först när appen har en egen adress.</p>}
        </>
      ),
      footer: <button onClick={next} className={primary}>Nästa</button>,
    },
    konto: {
      title: 'Skapa ditt konto', text: 'Med ett konto försvinner inget om du byter telefon eller rensar webbläsaren.',
      body: (
        <form id="form" onSubmit={signUp} className="space-y-4">
          {connected && fullNameField}
          {nameField('Visas för övriga deltagare.')}
          {connected && passwordField(`Lösenord, minst ${MIN_PASSWORD} tecken`, 'new-password')}
          {problemText}
          <p className="text-[13px] text-muted">
            {connected ? 'Ingen e-post behövs. Låt gärna telefonen spara lösenordet.'
              : 'Testversion: inget konto skapas. I den färdiga appen fyller du även i för- och efternamn och ett lösenord, och får en återställningskod.'}
          </p>
        </form>
      ),
      footer: (
        <>
          {submit(connected ? 'Skapa konto' : 'Nästa', !!name.trim() && (!connected || (!!password && !!fullName.trim())))}
          {connected && <button onClick={() => { setWantsLogin(true); setStep('loggain'); }} className={quiet}>Jag har redan ett konto</button>}
        </>
      ),
    },
    loggain: {
      title: 'Logga in', text: 'Alla dina uppgifter hämtas hit.',
      body: <form id="form" onSubmit={signIn} className="space-y-4">{nameField()}{passwordField('Lösenord', 'current-password')}{problemText}</form>,
      footer: (
        <>
          {submit('Logga in', !!name.trim() && !!password)}
          <div className={loginOnly ? '' : 'grid grid-cols-2'}>
            <button onClick={() => setStep('glomt')} className={quiet}>Glömt lösenordet?</button>
            {!loginOnly && <button onClick={() => { setWantsLogin(false); setStep('konto'); }} className={quiet}>Skapa konto</button>}
          </div>
        </>
      ),
    },
    glomt: {
      title: 'Glömt lösenordet', text: 'Skriv in återställningskoden som du fick när kontot skapades och välj ett nytt lösenord.',
      body: (
        <form id="form" onSubmit={reset} className="space-y-4">
          <label className="block text-sm font-semibold">Återställningskod
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} autoCapitalize="characters" autoComplete="off" spellCheck={false}
              placeholder="ABCDE-FGHJK-LMNPQ-RSTUV" className={`${field} text-center font-mono`} />
          </label>
          {passwordField(`Nytt lösenord, minst ${MIN_PASSWORD} tecken`, 'new-password')}
          {problemText}
          <p className="text-[13px] text-muted">Saknar du koden men är inloggad på en annan enhet? Byt lösenord där, under Profil, Konto.</p>
        </form>
      ),
      footer: submit('Byt lösenord och logga in', !!code.trim() && !!password),
    },
    kod: {
      title: 'Spara din återställningskod', text: 'Den behövs bara om du glömmer lösenordet. Utan den kan ingen hjälpa dig in.',
      body: data.account && (
        <>
          <RecoveryCode user={data.account.user} code={data.account.code} hint="Koden finns även under Profil, Konto." />
        </>
      ),
      footer: <button onClick={next} className={primary}>Jag har sparat koden</button>,
    },
    upplagg: {
      title: 'Ditt upplägg', text: 'Träningsläget kan ändras senare.',
      body: (
        <>
          <section className="card p-4">
            <div className="flex items-center justify-between"><h2 className="font-bold">Träningsläge</h2><InfoButton topic="lage" /></div>
            <div role="radiogroup" aria-label="Träningsläge" className="mt-3 grid grid-cols-2 gap-2">
              {([['vuxen', 'Vuxen', '15 min per pass'], ['barn', 'Barn', '10 min per pass']] as const).map(([mode, label, text]) => (
                <button key={mode} role="radio" aria-checked={data.mode === mode} onClick={() => actions.setMode(mode)}
                  className={`rounded-2xl border px-3 py-3 ${data.mode === mode ? 'border-accent bg-accent/8' : 'border-line'}`}>
                  <span className="block font-bold">{label}</span><span className="block text-xs text-muted">{text}</span>
                </button>
              ))}
            </div>
          </section>
          <section className="card mt-3 p-4">
            <h2 className="font-bold">Startdag</h2>
            <p className="text-[13px] text-muted">{startText(data)}</p>
          </section>
        </>
      ),
      footer: <button onClick={next} className={primary}>Nästa</button>,
    },
    flikar: {
      title: 'Så hittar du', text: 'Fem flikar. Tryck på info-symbolen när du undrar över något.',
      body: <Rows items={TABS} />,
      footer: <button onClick={() => { actions.markWelcomeSeen(); onClose(); }} className={primary}>{replay ? 'Klar' : 'Börja'}</button>,
    },
  };
  const { title, text, body, footer } = view[step];

  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="app-height fixed inset-x-0 top-0 z-50 flex flex-col bg-bg">
      <div className="safe-top mx-auto w-full max-w-[492px] px-4">
        <div className="flex h-11 items-center justify-between">
          {back ? <button data-back aria-label="Tillbaka" onClick={back} className="card grid size-11 place-items-center"><ArrowLeft size={20} strokeWidth={1.75} /></button>
            : <p className="text-[22px] leading-none font-extrabold tracking-tight">Fys<span className="text-accent">stark</span></p>}
          {replay && <button data-back aria-label="Stäng" onClick={onClose} className="card grid size-11 place-items-center"><X size={20} strokeWidth={1.75} /></button>}
        </div>
        <div aria-hidden className="mt-3 flex gap-1.5">
          {path.map((id, i) => <span key={id} className={`h-1 flex-1 rounded-full ${i <= at ? 'bg-accent' : 'bg-ink/10'}`} />)}
        </div>
      </div>
      <div key={step} className="flex-1 overflow-y-auto overscroll-contain px-4">
        <div className="mx-auto w-full max-w-[460px] pt-6 pb-4 short:pt-4">
          <h1 className="text-[28px] leading-tight font-extrabold tracking-tight short:text-2xl">{title}</h1>
          <p className="mt-1.5 mb-5 text-[15px] text-muted short:mb-3">{text}</p>
          {body}
        </div>
      </div>
      <div className="safe-bottom px-4 pt-2"><div className="mx-auto w-full max-w-[460px]">{footer}</div></div>
    </div>
  );
}
