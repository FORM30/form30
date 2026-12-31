/* Appens adress. Den flyttade från form30.github.io/form30 till fysstark.se innan gruppen började den 4 januari 2027. */
export const HOME = 'https://fysstark.se/';
/** Så som den skrivs i webbläsaren. */
export const HOME_NAME = 'fysstark.se';
/** Sant i appen från den första adressen. */
export const OLD_ADDRESS = typeof location !== 'undefined' && location.hostname === 'form30.github.io';

/** Sant när den nya adressen fungerar. Gör den inte det används den gamla som förut, även utan nät. */
export async function hasMoved(): Promise<boolean> {
  if (!OLD_ADDRESS) return false;
  try {
    const reply = await fetch(`${HOME}manifest.webmanifest`, { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(6000) });
    return reply.ok && ((await reply.json()) as { name?: string }).name === 'Fysstark';
  } catch {
    return false;
  }
}
