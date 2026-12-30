/* Visas i appen från den gamla adressen när den nya fungerar. En ny adress är en ny app för telefonen, så den installeras på nytt. */
import { ExternalLink } from 'lucide-react';
import { HOME, HOME_NAME } from '../config/address';
import { homeScreen, isApple, isChrome, isAndroid, outsideLink } from '../utils/platform';
import { disablePush } from '../utils/push';
import { Steps } from './Install';
import { showMessage } from './overlays';

const primary = 'flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-accent font-bold text-white';
const browser = isApple ? 'Safari' : 'Chrome';
/** Från andra webbläsare än Chrome går länken direkt till Chrome, som kan installera med en knapp. */
const link = isAndroid && !isChrome ? outsideLink(HOME, 'chrome') : `${HOME}?installera`;

export function Moved({ user, onStay }: { user?: string; onStay(): void }) {
  // Annars kommer samma notis från både den gamla och den nya appen.
  const leave = () => void disablePush();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(HOME);
      showMessage(`Länken är kopierad. Klistra in den i ${browser}.`);
    } catch {
      showMessage(`Skriv ${HOME_NAME} i ${browser}.`);
    }
  };
  const content = <><ExternalLink size={19} strokeWidth={1.75} /> Öppna {HOME_NAME}</>;
  return (
    <div role="dialog" aria-modal="true" aria-label="Fysstark har en ny adress" className="app-height fixed inset-x-0 top-0 z-50 flex flex-col bg-bg">
      <div className="safe-top mx-auto flex w-full max-w-[492px] items-center px-4">
        <p className="flex h-11 items-center text-[22px] leading-none font-extrabold tracking-tight">Fys<span className="text-accent">stark</span></p>
      </div>
      <div className="flex-1 overflow-y-auto overscroll-contain px-4">
        <div className="mx-auto w-full max-w-[460px] pt-4 pb-4 short:pt-1 short:pb-1">
          <h1 className="text-[28px] leading-tight font-extrabold tracking-tight short:text-2xl">Fysstark har en ny adress</h1>
          <p className="mt-1.5 mb-5 text-[15px] text-muted short:mb-3">Installera appen på nytt från {HOME_NAME}. Den här versionen får inga fler uppdateringar.</p>
          <section className="card p-4 short:py-3">
            <Steps items={[
              { text: `Öppna ${HOME_NAME} i ${browser} och installera appen.` },
              { text: user ? `Logga in som ${user} med samma lösenord.` : 'Logga in med samma namn och lösenord.', help: 'Allt du har sparat följer med. Har du glömt lösenordet väljer du Fortsätt här så länge och byter det under Profil, Konto.' },
              { text: `Ta bort den gamla ikonen från ${homeScreen}.`, help: 'Vill du ha notiser slår du på dem igen i den nya appen.' },
            ]} />
          </section>
          <section className="card mt-3 p-4 short:mt-2 short:py-3">
            <h2 className="font-bold">Händer inget?</h2>
            <p className="mt-1 text-sm text-muted">Öppna {browser} själv och skriv {HOME_NAME}.</p>
            <button onClick={copy} className="mt-3 h-12 w-full rounded-2xl bg-field text-sm font-semibold short:mt-2 short:h-11">Kopiera länken</button>
          </section>
        </div>
      </div>
      <div className="safe-bottom px-4 pt-2">
        <div className="mx-auto w-full max-w-[460px]">
          {isApple
            ? <button onClick={() => { window.open(outsideLink(HOME, 'safari'), '_blank'); leave(); }} className={primary}>{content}</button>
            : <a href={link} target="_blank" rel="noopener noreferrer" onClick={leave} className={primary}>{content}</a>}
          <button data-back onClick={onStay} className="mt-1 h-11 w-full text-sm font-semibold text-muted">Fortsätt här så länge</button>
        </div>
      </div>
    </div>
  );
}
