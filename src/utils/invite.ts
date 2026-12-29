/* Bjud in: öppnar telefonens delningsruta med färdig text, annars kopieras texten. */
import { ADDRESS } from './platform';

const TEXT = 'Vill du komma i form tillsammans med oss? Fysstark ger dig ett pass på 15 minuter om dagen i 30 dagar, hemma och utan utrustning. Appen visar övningarna, räknar poäng för pass och steg och har en topplista som börjar om varje måndag. Den är gratis.\n\nÖppna länken i mobilen, installera appen och skapa ett konto. Ingen e-post behövs.';
/** Tillägget gör att Messenger hämtar den nya förhandsvisningen i stället för en sparad. Appen är densamma. */
const link = () => `${ADDRESS}?fysstark`;

export async function invite(): Promise<'klar' | 'kopierad' | 'fel'> {
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Fysstark', text: TEXT, url: link() });
      return 'klar';
    } catch (error) {
      // Stängde man rutan ska inget mer hända.
      if ((error as Error).name === 'AbortError') return 'klar';
    }
  }
  try {
    await navigator.clipboard.writeText(`${TEXT}\n${link()}`);
    return 'kopierad';
  } catch {
    return 'fel';
  }
}
