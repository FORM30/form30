/* Bjud in: öppnar telefonens delningsruta med färdig text, annars kopieras texten. */
import { HOME } from '../config/address';
import { INVITE_CODE, inviteLink } from '../config/invitation';
import { formatMonth } from '../logic/date';
import { beforeGroupStart, GROUP_START } from '../logic/program';

/** Kort, för stegen visas när länken öppnas. Före gruppens dag 1 står startdagen med, och att det som görs innan bara är på prov. */
export const inviteText = (): string => {
  const early = beforeGroupStart();
  const start = formatMonth(GROUP_START, { weekday: 'long', day: 'numeric', month: 'long' });
  return [
    `Vill du träna med oss?${early ? ` Vi börjar ${start}.` : ''} Ett pass på 15 minuter om dagen i 30 dagar, hemma och utan utrustning. Appen heter Fysstark och är gratis.`,
    'Öppna länken i mobilen, så ser du steg för steg hur du installerar. Använd Safari på iPhone och Chrome på Android.',
    ...(early ? ['Prova gärna redan nu. Poäng och pass nollställs natten till måndag, men kontot har du kvar.'] : []),
    `Kod om den efterfrågas: ${INVITE_CODE}`,
  ].join('\n\n');
};

export async function invite(): Promise<'klar' | 'kopierad' | 'fel'> {
  const text = inviteText();
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Fysstark', text, url: inviteLink(HOME) });
      return 'klar';
    } catch (error) {
      // Stängde man rutan ska inget mer hända.
      if ((error as Error).name === 'AbortError') return 'klar';
    }
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${inviteLink(HOME)}`);
    return 'kopierad';
  } catch {
    return 'fel';
  }
}
