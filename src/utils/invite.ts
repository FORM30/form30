/* Bjud in: öppnar telefonens delningsruta med färdig text, annars kopieras texten. */
import { ADDRESS } from './platform';

const TEXT = 'Häng med på FORM 30: 30 dagar med korta pass hemma, 15 minuter om dagen och ingen utrustning. Appen visar övningarna, räknar poängen och har en topplista där alla börjar om från noll varje måndag. Den är gratis och du är igång på några minuter.';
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
