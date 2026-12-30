/* Bjud in: öppnar telefonens delningsruta med färdig text, annars kopieras texten. */
const TEXT = 'Vill du komma i form tillsammans med oss? Fysstark ger dig ett pass på 15 minuter om dagen i 30 dagar, hemma och utan utrustning. Appen visar övningarna, räknar poäng för pass och steg och har en topplista som börjar om varje måndag. Den är gratis.\n\nÖppna länken i mobilen. Du kan titta runt först, utan konto. Vill du vara med installerar du appen och skapar ett konto. Ingen e-post behövs.';
/** Nya deltagare ska till den egna adressen, även när den som bjuder in har appen från den första. */
const LINK = 'https://fysstark.se/';

export async function invite(): Promise<'klar' | 'kopierad' | 'fel'> {
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Fysstark', text: TEXT, url: LINK });
      return 'klar';
    } catch (error) {
      // Stängde man rutan ska inget mer hända.
      if ((error as Error).name === 'AbortError') return 'klar';
    }
  }
  try {
    await navigator.clipboard.writeText(`${TEXT}\n${LINK}`);
    return 'kopierad';
  } catch {
    return 'fel';
  }
}
