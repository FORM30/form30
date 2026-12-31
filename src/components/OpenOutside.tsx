/* Visas när länken har öppnats inne i en annan app, till exempel Messenger. Där går Fysstark inte att installera, så man skickas vidare innan något påbörjas. */
import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { loginOnly, WAY_IN } from '../config/invitation';
import { ADDRESS, HAVE_APP, homeScreen, INSTALL, isApple, outsideLink } from '../utils/platform';
import { showMessage } from './overlays';
import { LookButton } from './Viewing';

const primary = 'flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-accent font-bold text-white';
const quiet = 'grid h-11 w-full place-items-center text-sm font-semibold text-muted';

/** Öppnar Safari eller Chrome. På iPhone måste det gå via ett nytt fönster, annars stoppar Facebook det. */
export function OutsideButton({ onTry }: { onTry?(): void }) {
  const content = <><ExternalLink size={19} strokeWidth={1.75} /> Öppna i {isApple ? 'Safari' : 'Chrome'}</>;
  return isApple
    ? <button onClick={() => { window.open(outsideLink(ADDRESS, 'safari', `${INSTALL}&${WAY_IN}`), '_blank'); onTry?.(); }} className={primary}>{content}</button>
    : <a href={outsideLink(ADDRESS, 'chrome', `${INSTALL}&${WAY_IN}`)} onClick={onTry} className={primary}>{content}</a>;
}

/** Reservvägen, när appen som länken är öppen i stoppar knappen. */
export function OutsideHelp() {
  const short = ADDRESS.replace(/^https?:\/\/|\/$/g, '');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${ADDRESS}?${WAY_IN}`);
      showMessage(`Länken är kopierad. Klistra in den i ${isApple ? 'Safari' : 'Chrome'}.`);
    } catch {
      showMessage(`Skriv ${short} i ${isApple ? 'Safari' : 'Chrome'}.`);
    }
  };
  return (
    <section className="card mt-3 p-4 short:mt-2 short:py-3">
      <h2 className="font-bold">Händer inget?</h2>
      <p className="mt-1 text-sm text-muted">
        {isApple ? 'Tryck på de tre prickarna eller Dela-knappen och välj Öppna i webbläsare eller Öppna i Safari.'
          : 'Tryck på de tre prickarna uppe till höger och välj Öppna i webbläsare.'}
      </p>
      <button onClick={copy} className="mt-3 h-12 w-full rounded-2xl bg-field text-sm font-semibold short:mt-2 short:h-11">Kopiera länken</button>
    </section>
  );
}

/** user: den som redan är inloggad här inne får stanna, till exempel för att läsa av sin återställningskod. onLook: att titta runt utan konto går bra även här. */
export function OpenOutside({ host, user, onLook, onStay }: { host: string; user?: string; onLook?(): void; onStay(): void }) {
  const [tried, setTried] = useState(false);
  const browser = isApple ? 'Safari' : 'Chrome';
  const haveApp = <a href={outsideLink(ADDRESS, 'app', WAY_IN)} className={quiet}>Jag har redan appen</a>;
  const steps = [
    <>Tryck på <strong>Öppna i {browser}</strong>. Får du en fråga väljer du <strong>{isApple ? 'Öppna' : 'Fortsätt'}</strong>.</>,
    isApple ? <>Lägg till appen på {homeScreen}.</> : <>Tryck på <strong>Installera appen</strong>.</>,
    user ? <>Öppna appen och logga in som <strong>{user}</strong>. Allt du har sparat följer med.</>
      : loginOnly ? <>Öppna appen och logga in.</> : <>Öppna appen och skapa ditt konto, eller logga in om du redan har ett.</>,
  ];
  return (
    <div role="dialog" aria-modal="true" aria-label={`Öppna Fysstark i ${browser}`} className="app-height fixed inset-x-0 top-0 z-50 flex flex-col bg-bg">
      <div className="safe-top mx-auto flex w-full max-w-[492px] items-center px-4">
        <p className="flex h-11 items-center text-[22px] leading-none font-extrabold tracking-tight">Fys<span className="text-accent">stark</span></p>
      </div>
      <div className="flex-1 overflow-y-auto overscroll-contain px-4">
        <div className="mx-auto w-full max-w-[460px] pt-4 pb-4 short:pt-1 short:pb-1">
          <h1 className="text-[28px] leading-tight font-extrabold tracking-tight short:text-2xl">Öppna Fysstark i {browser}</h1>
          <p className="mt-1.5 mb-5 text-[15px] text-muted short:mb-3">
            Du är inne i {host}. Appen går inte att installera härifrån{user ? ' och notiser fungerar inte.' : ', och det du gör här följer inte med.'}
          </p>
          <section className="card p-4 short:py-3">
            <ol className="space-y-3 text-sm short:space-y-2">
              {steps.map((step, i) => (
                <li key={i} className="flex gap-3">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-field text-xs font-bold">{i + 1}</span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
          </section>
          <OutsideHelp />
          {isApple && <p className="mt-3 px-1 text-[13px] text-muted">{HAVE_APP}</p>}
        </div>
      </div>
      <div className="safe-bottom px-4 pt-2">
        <div className="mx-auto w-full max-w-[460px]">
          <OutsideButton onTry={() => setTried(true)} />
          {onLook && (
            <div className="mt-2 flex items-center gap-2">
              <LookButton onClick={onLook} />
              {!isApple && haveApp}
            </div>
          )}
          <div className="mt-1 flex">
            {!onLook && !isApple && haveApp}
            {(user || tried) && <button onClick={onStay} className={quiet}>Fortsätt här ändå</button>}
          </div>
        </div>
      </div>
    </div>
  );
}
