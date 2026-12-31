/*
 * Lösenordet lämnar aldrig telefonen. Ur det räknas två nycklar fram: en som visar för
 * databasen att man är rätt person, och en som låser upp kontots återställningskod.
 */
import type { AppData } from '../types';

export const MIN_PASSWORD = 8;
const ITERATIONS = 600_000;

/** Användarnamnet som det skrevs, utan extra mellanslag. */
export const typedName = (name: string): string => name.normalize('NFC').trim().replace(/\s+/g, ' ');
/** Stora och små bokstäver spelar ingen roll vid inloggning. */
export const loginName = (name: string): string => typedName(name).toLowerCase();
/** Kontot får samma stora och små bokstäver som namnet i topplistan, om det är samma namn. Äldre versioner sparade bara små. */
export function withTypedUser(d: AppData): AppData {
  const { name, account } = d;
  // Är någon av uppgifterna trasig ändras inget.
  if (typeof name !== 'string' || typeof account?.user !== 'string' || loginName(name) !== loginName(account.user)) return d;
  return { ...d, account: { ...account, user: typedName(name) } };
}

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
export const newSalt = (): string => hex(crypto.getRandomValues(new Uint8Array(16)));

export async function derive(password: string, salt: string): Promise<{ proof: string; key: string }> {
  const text = new TextEncoder();
  const secret = await crypto.subtle.importKey('raw', text.encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: text.encode(salt), iterations: ITERATIONS }, secret, 512));
  return { proof: hex(bits.subarray(0, 32)), key: hex(bits.subarray(32)) };
}

/** För- och efternamnet ger den ansvarige besked om vem som är vem. Ger ett felmeddelande, eller null när det duger. */
export const checkFullName = (name: string): string | null =>
  (/^\S.* .*\S$/.test(typedName(name)) && typedName(name).length <= 60 ? null : 'Skriv både för- och efternamn.');

/** Ger ett felmeddelande, eller null när uppgifterna duger. */
export function checkSignup(name: string, password: string): string | null {
  const length = loginName(name).length;
  if (length < 2 || length > 30) return 'Användarnamnet ska ha mellan 2 och 30 tecken.';
  if (password.length < MIN_PASSWORD) return `Lösenordet ska ha minst ${MIN_PASSWORD} tecken.`;
  if (loginName(password) === loginName(name)) return 'Lösenordet får inte vara samma som användarnamnet.';
  return null;
}
