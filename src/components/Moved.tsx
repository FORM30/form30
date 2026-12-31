/* Visas i appen från den gamla adressen när den nya fungerar. En ny adress är en ny app för telefonen, så den installeras på nytt. */
import { useEffect, useState, type FormEvent } from 'react';
import { ExternalLink } from 'lucide-react';
import { HOME, HOME_NAME } from '../config/address';
import { checkSignup, MIN_PASSWORD } from '../logic/account';
import { formatMonth } from '../logic/date';
import { beforeGroupStart, GROUP_START } from '../logic/program';
import { checkPassword, setPassword } from '../sync/account';
import type { Account } from '../types';
import { FROM_OLD, homeScreen, insideApp, isAndroid, isApple, isChrome, isInstalled, isPhone, OLD_NAME, outsideLink } from '../utils/platform';
import { disablePush } from '../utils/push';
import { Steps, type Step } from './Install';
import { showMessage } from './overlays';
import { PasswordInput } from './PasswordInput';
import { CurrentPassword } from './Settings';

const primary = 'flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-accent font-bold text-white';
const browser = isApple ? 'Safari' : 'Chrome';
/**
 * Appen på hemskärmen öppnar vanliga länkar i ett eget fönster, och därifrån går det inte att installera. Den här adressen
 * öppnar Safari själv, från iOS 17. Inne i Facebook och Messenger måste det gå via ett nytt fönster.
 */
const openSafari = () => {
  const link = outsideLink(HOME, 'safari', FROM_OLD);
  if (isInstalled()) location.href = link;
  else window.open(link, '_blank');
};
/** Rutan kommer under det som syns på små skärmar. */
const reveal = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest' });

/** Uppgifterna som behövs i den nya appen. Ett bortglömt lösenord går att byta här, för kontots kod ligger kvar i den gamla. */
function Login({ account }: { account: Account }) {
  const [forgotten, setForgotten] = useState(false);
  const [password, setNew] = useState('');
  const [working, setWorking] = useState(false);
  useEffect(() => void checkPassword(), []);
  const change = async (event: FormEvent) => {
    event.preventDefault();
    const problem = checkSignup(account.user, password);
    if (problem) return showMessage(problem);
    setWorking(true);
    const changed = await setPassword(account.code, password).catch(() => null);
    setWorking(false);
    if (!changed) return showMessage('Lösenordet kunde inte bytas. Kontrollera uppkopplingen och försök igen.');
    showMessage('Lösenordet är bytt.');
  };
  return (
    <section className="card mt-3 p-4 short:mt-2 short:py-3">
      <p className="text-xs text-muted">Användarnamn</p>
      <p className="text-lg font-bold wrap-anywhere">{account.user}</p>
      {account.password ? <CurrentPassword key={account.salt} password={account.password} /> : (
        <div className="mt-3 border-t border-line pt-3">
          <p className="text-xs text-muted">Lösenord</p>
          {forgotten ? (
            <form onSubmit={change} className="mt-1">
              <input type="text" autoComplete="username" value={account.user} readOnly hidden />
              <PasswordInput aria-label="Nytt lösenord" autoComplete="new-password" placeholder={`Nytt lösenord, minst ${MIN_PASSWORD} tecken`} value={password} hide={working}
                onChange={(e) => setNew(e.target.value)} className="" box="h-12 w-full rounded-2xl bg-field px-4" />
              <button disabled={!password || working} className="mt-2 h-12 w-full rounded-2xl bg-ink text-sm font-semibold text-bg disabled:opacity-40">Byt lösenord</button>
            </form>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <p className="font-bold">Samma som i dag</p>
              <button onClick={() => setForgotten(true)} className="-my-2 -mr-2 h-11 shrink-0 px-2 text-sm font-semibold text-muted">Glömt lösenordet?</button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export function Moved({ account, onStay }: { account: Account | null; onStay(): void }) {
  const [tried, setTried] = useState(false);
  const leave = () => {
    setTried(true);
    // Annars kommer samma notis från både den gamla och den nya appen.
    void disablePush();
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${HOME}?${FROM_OLD}`);
      showMessage(`Länken är kopierad. Klistra in den i ${browser}.`);
    } catch {
      showMessage(`Skriv ${HOME_NAME} i ${browser}.`);
    }
  };
  const signIn = account ? 'Logga in med uppgifterna här nedanför. Allt du har sparat följer med.' : 'Har du inget konto trycker du på Kom igång.';
  const steps: Step[] = [
    { text: `Tryck på Öppna ${HOME_NAME}.`, help: isPhone ? `Sidan visar hur du ${isApple ? 'lägger till den nya appen på hemskärmen' : 'installerar den nya appen'}.` : undefined },
    { text: `${isPhone ? 'Öppna den nya appen och tryck' : 'Tryck'} på Jag har redan ett konto.`, help: signIn },
    ...(isInstalled() ? [{ text: `Ta bort den gamla appen${isPhone ? ` från ${homeScreen}` : ''}.`, help: `${OLD_NAME.trim()} Det är den som visar den här sidan.` }] : []),
  ];
  const content = <><ExternalLink size={19} strokeWidth={1.75} /> Öppna {HOME_NAME}</>;
  const start = formatMonth(GROUP_START, { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <div role="dialog" aria-modal="true" aria-label="Fysstark har en ny adress" data-idle className="app-height fixed inset-x-0 top-0 z-50 flex flex-col bg-bg">
      <div className="safe-top mx-auto flex w-full max-w-[492px] items-center px-4">
        <p className="flex h-11 items-center text-[22px] leading-none font-extrabold tracking-tight">Fys<span className="text-accent">stark</span></p>
      </div>
      <div className="flex-1 overflow-y-auto overscroll-contain px-4">
        <div className="mx-auto w-full max-w-[460px] pt-4 pb-4 short:pt-1 short:pb-1">
          <h1 className="text-[28px] leading-tight font-extrabold tracking-tight short:text-2xl">Fysstark har en ny adress</h1>
          <p className="mt-1.5 mb-5 text-[15px] text-muted short:mb-3">
            Alla byter till {isPhone ? 'den nya appen' : HOME_NAME}{beforeGroupStart() ? ` före starten ${start}` : ''}. Det tar ett par minuter.
          </p>
          <section className="card p-4 short:py-3"><Steps items={steps} /></section>
          {account && <Login account={account} />}
          {tried && (
            <section ref={reveal} className="card mt-3 p-4 short:mt-2 short:py-3">
              <h2 className="font-bold">Händer inget?</h2>
              <p className="mt-1 text-sm text-muted">Öppna {browser} själv och skriv {HOME_NAME}.</p>
              <button onClick={copy} className="mt-3 h-12 w-full rounded-2xl bg-field text-sm font-semibold short:mt-2 short:h-11">Kopiera länken</button>
            </section>
          )}
        </div>
      </div>
      <div className="safe-bottom px-4 pt-2">
        <div className="mx-auto w-full max-w-[460px]">
          {isApple && (isInstalled() || insideApp)
            ? <button onClick={() => { openSafari(); leave(); }} className={primary}>{content}</button>
            // Chrome öppnar ett eget fönster ovanpå appen och kan installera därifrån. Från andra webbläsare går länken till Chrome.
            : <a href={isAndroid && !isChrome ? outsideLink(HOME, 'chrome', FROM_OLD) : `${HOME}?${FROM_OLD}`} target="_blank" rel="noopener noreferrer" onClick={leave} className={primary}>{content}</a>}
          <button data-back onClick={onStay} className="mt-1 h-11 w-full text-sm font-semibold text-muted">Fortsätt här så länge</button>
        </div>
      </div>
    </div>
  );
}
