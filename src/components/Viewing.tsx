/* Visningsläget: raden som alltid syns, frågan om att skapa konto och det som visas i stället för topplistan. */
import { Check, Eye, Lock } from 'lucide-react';
import { closeQuestion } from '../utils/viewing';

const primary = 'flex w-full items-center justify-center rounded-2xl bg-accent font-bold text-white';
const TITLE = 'Skapa ett konto först';
const WITH_ACCOUNT = ['Göra fystest och alla pass', 'Samla poäng för pass och steg', 'Se topplistan, utmärkelser och dina resultat'];

/** Knappen till visningsläget, på första sidan och i välkomstguiden. */
export const LookButton = ({ onClick }: { onClick(): void }) => (
  <button onClick={onClick} className="card flex h-13 w-full items-center justify-center gap-2 rounded-2xl! font-semibold whitespace-nowrap short:h-12 max-[359px]:text-sm">
    <Eye size={19} strokeWidth={1.75} /> Titta runt först
  </button>
);

/** Ligger ovanför flikarna i alla vyer, så att det aldrig råder någon tvekan om vad som krävs. */
export function ViewingBar({ onJoin }: { onJoin(): void }) {
  return (
    <section aria-label="Visningsläge" className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom,0px)+82px)] z-30 mx-auto w-[calc(100%-20px)] max-w-[440px]">
      <div className="card flex items-center gap-3 rounded-[22px]! border-accent/50! py-2 pr-2 pl-4 shadow-[0_10px_30px_rgba(0,0,0,0.18)]">
        <Eye size={20} strokeWidth={1.75} className="shrink-0 text-accent" />
        <p className="min-w-0 flex-1 text-sm leading-tight font-bold">Visningsläge<span className="block text-xs font-normal text-muted">Full tillgång kräver konto</span></p>
        <button onClick={onJoin} className="h-11 shrink-0 rounded-2xl bg-accent px-4 text-sm font-bold text-white">Skapa konto</button>
      </div>
    </section>
  );
}

/** Visas när man trycker på något som kräver ett konto. */
export function AccountQuestion({ onJoin }: { onJoin(existing: boolean): void }) {
  return (
    <div className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-black/55 p-6" onClick={closeQuestion}>
      <div role="dialog" aria-modal="true" aria-label={TITLE} onClick={(e) => e.stopPropagation()} className="card w-full max-w-sm p-5">
        <h2 className="text-lg font-bold">{TITLE}</h2>
        <p className="mt-1 text-sm text-muted">Du är i visningsläget och kan titta runt. Med ett konto kan du:</p>
        <ul className="mt-3 space-y-2">
          {WITH_ACCOUNT.map((text) => (
            <li key={text} className="flex gap-2.5 text-sm font-semibold"><Check size={18} strokeWidth={2} className="mt-px shrink-0 text-accent" /> {text}</li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted">Kontot är gratis. Ingen e-post behövs.</p>
        <button onClick={() => onJoin(false)} className={`${primary} mt-4 h-13`}>Skapa konto</button>
        <button data-back onClick={closeQuestion} className="mt-2 h-12 w-full rounded-2xl bg-field font-semibold">Fortsätt titta</button>
        <button onClick={() => onJoin(true)} className="mt-1 h-11 w-full text-sm font-semibold text-muted">Jag har redan ett konto</button>
      </div>
    </div>
  );
}

/** Under Deltagare. Listan hämtas inte till telefonen förrän det finns ett konto. */
export function HiddenList({ onJoin }: { onJoin(): void }) {
  return (
    <div className="space-y-3">
      <h1 className="flex min-h-10 items-center text-xl font-extrabold">Deltagare</h1>
      <section className="card p-5 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-field"><Lock size={24} strokeWidth={1.6} className="text-accent" /></span>
        <h2 className="mt-3 text-lg font-bold">Topplistan är dold</h2>
        <p className="mt-1 text-sm text-muted">Den visas bara för deltagare med konto. Där jämför ni poäng, pass och steg vecka för vecka, hejar på varandra och når veckomål tillsammans.</p>
        <button onClick={onJoin} className={`${primary} mt-4 h-13`}>Skapa konto</button>
      </section>
    </div>
  );
}

/** Överst under Utveckling, som i visningsläget fylls med påhittade resultat. */
export const ExampleNote = () => (
  <section className="flex items-start gap-3 rounded-3xl bg-accent/10 p-4 wide:[column-span:all]">
    <Eye size={20} strokeWidth={1.75} className="mt-px shrink-0 text-accent" />
    <p className="text-sm"><b>Exempel.</b> Så här kan det se ut efter två veckor. Med ett konto ser du dina egna resultat, och bara du ser dem.</p>
  </section>
);
