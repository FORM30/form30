/* Appens adress. Den byts från form30.github.io/form30 till fysstark.se innan gruppen börjar den 4 januari 2027. */
export const HOME = 'https://fysstark.se/';
/** Så som den skrivs i webbläsaren. */
export const HOME_NAME = 'fysstark.se';
const OLD_HOST = 'form30.github.io';

/** Sant när appen är öppnad från den gamla adressen och den nya fungerar. */
export async function hasMoved(): Promise<boolean> {
  if (location.hostname !== OLD_HOST) return false;
  try {
    // Skickar adressen bara vidare hit har appen inte flyttat.
    const reply = await fetch(`${HOME}manifest.webmanifest`, { cache: 'no-store', redirect: 'error' });
    return reply.ok && ((await reply.json()) as { name?: string }).name === 'Fysstark';
  } catch {
    return false;
  }
}
