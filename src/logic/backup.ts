/* Kopians format, återställningskod och kryptering. Används av kontot och av kopian som fil. */
import type { AppData } from '../types';

/** Utan I, O, 0 och 1, som lätt förväxlas. 20 tecken ger 100 bitars slump. */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const LENGTH = 20;

export const newCode = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(LENGTH)), (b) => ALPHABET[b % 32]).join('');

/** Fem tecken i taget: ABCDE-FGHJK-LMNPQ-RSTUV. */
export const formatCode = (code: string): string => code.match(/.{1,5}/g)?.join('-') ?? '';

/** Tar bort mellanslag och bindestreck. Ger null om koden inte är fullständig. */
export function readCode(input: string): string | null {
  const code = input.toUpperCase().replace(/[\s-]/g, '');
  return code.length === LENGTH && [...code].every((c) => ALPHABET.includes(c)) ? code : null;
}

const digest = (text: string) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
const base64 = (bytes: Uint8Array): string => {
  let text = '';
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
};

/** Databasens nyckel till kopian. Koden går inte att räkna ut ur den. */
export const storageKey = async (code: string): Promise<string> =>
  Array.from(new Uint8Array(await digest(`form30:plats:${code}`)), (b) => b.toString(16).padStart(2, '0')).join('');

const cipherKey = async (code: string) =>
  crypto.subtle.importKey('raw', await digest(`form30:nyckel:${code}`), 'AES-GCM', false, ['encrypt', 'decrypt']);

export async function encrypt(text: string, code: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await cipherKey(code), new TextEncoder().encode(text)));
  const out = new Uint8Array(12 + data.length);
  out.set(iv);
  out.set(data, 12);
  return base64(out);
}

export async function decrypt(payload: string, code: string): Promise<string> {
  const bytes = Uint8Array.from(atob(payload), (c) => c.charCodeAt(0));
  const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.subarray(0, 12) }, await cipherKey(code), bytes.subarray(12));
  return new TextDecoder().decode(data);
}

/** Allt utom det som bara gäller den här enheten: kontots kod och om notiser är på. */
export const serialize = ({ account: _account, push, ...data }: AppData): string =>
  JSON.stringify({ app: 'form30', data: { ...data, push: { ...push, on: false } } });

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Läser en kopia. Ger null om filen inte är en kopia från Fysstark. */
export function parse(text: string): Partial<AppData> | null {
  try {
    const file: unknown = JSON.parse(text);
    if (!isObject(file) || file.app !== 'form30' || !isObject(file.data)) return null;
    const d = file.data;
    const lists = ['passbank', 'options', 'history', 'extras', 'activities', 'goalWeeks', 'stepWins', 'seenMedals'];
    const ok = d.version === 1 && typeof d.deviceId === 'string' && typeof d.secret === 'string'
      && /^\d{4}-\d{2}-\d{2}$/.test(String(d.startDate)) && isObject(d.days) && isObject(d.fitness)
      && lists.every((key) => d[key] === undefined || Array.isArray(d[key]));
    return ok ? (d as Partial<AppData>) : null;
  } catch {
    return null;
  }
}
