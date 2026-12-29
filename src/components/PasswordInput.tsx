/* Lösenordsfält med ett öga som visar det man skriver. */
import { useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';

/**
 * className gäller ramen runt fältet och box själva fältet. hide döljer lösenordet medan det skickas, så att telefonens
 * lösenordshanterare känner igen fältet.
 */
export function PasswordInput({ box, hide, className, ...rest }: { box: string; hide: boolean } & InputHTMLAttributes<HTMLInputElement>) {
  const [wanted, setWanted] = useState(false);
  const shown = wanted && !hide;
  const Icon = shown ? EyeOff : Eye;
  return (
    <span className={`relative block ${className}`}>
      {/* När tecknen syns är det ett vanligt textfält. Då får telefonen varken rätta eller börja med stor bokstav. Edge har ett eget öga, som döljs. */}
      <input {...rest} type={shown ? 'text' : 'password'} autoCapitalize="none" autoCorrect="off" spellCheck={false} className={`${box} pr-12 [&::-ms-reveal]:hidden`} />
      {/* preventDefault: fältet behåller markören och tangentbordet står kvar. */}
      <button type="button" aria-label={shown ? 'Dölj lösenordet' : 'Visa lösenordet'} onMouseDown={(e) => e.preventDefault()} onClick={() => setWanted(!shown)}
        className="absolute inset-y-0 right-0 grid w-12 place-items-center text-muted">
        <Icon size={20} strokeWidth={1.75} />
      </button>
    </span>
  );
}
