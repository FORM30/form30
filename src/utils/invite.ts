/* Bjud in: öppnar telefonens delningsruta med färdig text, annars kopieras texten. */
import { ADDRESS } from './platform';

const TEXT = 'Vill du komma i form tillsammans med oss? FORM 30 ger dig ett pass på 15 minuter om dagen i 30 dagar, hemma och utan utrustning. Appen visar övningarna, räknar poäng för pass och steg och har en topplista som börjar om varje måndag. Den är gratis.\n\nÖppna länken i mobilen, lägg appen på startskärmen och skapa ett konto. Ingen e-post behövs.';
/** Tillägget gör att Messenger hämtar den nya förhandsvisningen i stället för en sparad. Appen är densamma. */
const link = () => `${ADDRESS}?inbjudan`;

export async function invite(): Promise<'klar' | 'kopierad' | 'fel'> {
  if (navigator.share) {
    try {
      await navigator.share({ title: 'FORM 30', text: TEXT, url: link() });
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
