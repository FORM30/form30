/* Bjud in: öppnar telefonens delningsruta med färdig text, annars kopieras texten. */
import { HOME } from '../config/address';
import { INVITE_CODE, inviteLink } from '../config/invitation';
import { formatMonth } from '../logic/date';
import { beforeGroupStart, GROUP_START } from '../logic/program';

/** Stegen följer den senaste Safari, se components/Install.tsx. */
const IPHONE = ['Öppna länken och tryck på Öppna i Safari om knappen visas.', 'Tryck på strecken till vänster om adressen. På äldre iPhone: de tre prickarna eller Dela.', 'Välj Dela och sedan Visa mer.', 'Välj Lägg till på hemskärmen och tryck på Lägg till.', 'Öppna Fysstark från hemskärmen och skapa ditt konto där.'];
const ANDROID = ['Öppna länken och tryck på Öppna i Chrome om knappen visas.', 'Tryck på Installera appen och vänta tills den är klar.', 'Tryck på Öppna Fysstark och skapa ditt konto.'];
const list = (name: string, steps: string[]): string => [`${name}:`, ...steps.map((step, i) => `${i + 1}. ${step}`)].join('\n');

/** Före gruppens dag 1 står startdagen med, och att det som görs innan bara är på prov. */
export const inviteText = (): string => {
  const early = beforeGroupStart();
  const start = formatMonth(GROUP_START, { weekday: 'long', day: 'numeric', month: 'long' });
  return [
    `Vill du komma i form tillsammans med oss?${early ? ` Vi börjar ${start}.` : ''} Fysstark ger dig ett pass på 15 minuter om dagen i 30 dagar, hemma och utan utrustning. Appen visar övningarna, räknar poäng för pass och steg och har en topplista som börjar om varje måndag. Den är gratis.`,
    'Öppna länken i mobilen. Du kan titta runt först, utan konto. Så här installerar du appen när du vill vara med. Ingen e-post behövs.',
    list('iPhone', IPHONE),
    list('Android', ANDROID),
    ...(early ? ['Installera gärna redan nu och prova ett pass. Poäng och pass nollställs natten till måndag, så att alla börjar på noll. Kontot har du kvar.'] : []),
    `Inbjudningskoden finns redan i länken. Frågar sidan ändå efter den skriver du ${INVITE_CODE}.`,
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
