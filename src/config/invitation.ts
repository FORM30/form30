/*
 * Startsidan på fysstark.se är öppen för alla. Vidare in i appen kommer man med länken i en inbjudan, eller genom att logga in.
 * Koden ligger öppet i appen, så den håller ute den som råkar hitta sidan men inte den som letar i koden. Vägvalet görs i index.html.
 */
export const INVITE_CODE = 'norrsken27';
export const inviteLink = (home: string): string => `${home}?inbjudan=${INVITE_CODE}`;
/** Kom hit från startsidan med Logga in, utan inbjudan. Då går det varken att titta runt eller att skapa ett konto. */
export const loginOnly = typeof document !== 'undefined' && document.documentElement.dataset.entry === 'logga-in';
/** Följer med när sidan skickas vidare till en annan webbläsare, så att man hamnar på samma ställe där. */
export const WAY_IN = loginOnly ? 'logga-in' : `inbjudan=${INVITE_CODE}`;
