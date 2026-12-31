/* Konto och synk mellan enheter. Allt krypteras i telefonen innan det skickas. */
import { useSyncExternalStore } from 'react';
import type { Account, AppData } from '../types';
import { actions, getData, subscribe } from '../state/store';
import { decrypt, encrypt, newCode, parse, serialize, storageKey } from '../logic/backup';
import { derive, loginName, newSalt, typedName } from '../logic/account';
import { same } from '../logic/merge';
import { showInfo } from '../components/overlays';
import { clearDrafts, clearFeedbackDraft } from '../utils/drafts';
import { forgetAsked } from '../utils/push';
import { syncRound } from './round';
import { connected, rpc } from './supabase';

type Status = 'av' | 'sparar' | 'sparad' | 'fel';
let status: Status = getData().account ? 'sparad' : 'av';
const listeners = new Set<() => void>();
const set = (next: Status) => {
  status = next;
  listeners.forEach((l) => l());
};

/** Den version som telefonen och databasen senast hade gemensamt. Följer uppgifterna när två fönster är öppna, se state/store.ts. */
const BASE_KEY = 'form30:bas';
let base: string | null = null;
/** Det som ligger i lagringen, så långt den här sidan vet. */
let written: string | null = null;
function getBase(): string | null {
  try {
    const found = localStorage.getItem(BASE_KEY);
    if (found !== written) base = written = found;
  } catch { /* Spärrad lagring: allt jämförs mot databasen i stället. */ }
  return base;
}
function setBase(text: string | null) {
  base = text;
  try {
    if (text === null) localStorage.removeItem(BASE_KEY);
    else localStorage.setItem(BASE_KEY, text);
    written = text;
  } catch { /* Se ovan. */ }
}

/** Jämför innehållet, inte texten: ordningen på fälten kan skilja mellan två enheter. */
const isSaved = (text: string) => {
  const last = getBase();
  return last !== null && (text === last || same(parse(text), parse(last)));
};

interface Stored { rev: number; payload: string | null }

/** Hämtar nyare uppgifter om det finns några och slår ihop dem med telefonens. */
async function pull(code: string, rev: number): Promise<void> {
  const row = await rpc<Stored | null>('form30_backup_load', { p_key: await storageKey(code), p_known: rev });
  // Kontot är borttaget. Uppgifterna ligger kvar i telefonen och följer med om man skapar ett nytt.
  if (!row) {
    actions.setAccount(null);
    return showInfo('Kontot finns inte längre', ['Det har raderats av den som ansvarar för gruppen eller från en annan enhet.', 'Det du har loggat finns kvar i den här telefonen och följer med om du skapar ett nytt konto.']);
  }
  if (!row.payload) return;
  const text = await decrypt(row.payload, code);
  const theirs = parse(text);
  if (!theirs || getData().account?.code !== code) return;
  const last = getBase();
  actions.mergeCloud(last ? parse(last) : null, theirs, row.rev);
  setBase(text);
}

let running: Promise<void> | null = null;
let again = false;
let timer: ReturnType<typeof setTimeout> | undefined;

async function run(fetchFirst: boolean): Promise<void> {
  // Före allt annat, så att gamla uppgifter aldrig sparas efter en omstart.
  await syncRound();
  let look = fetchFirst;
  for (let attempt = 0; attempt < 5; attempt++) {
    const { account } = getData();
    if (!account) return set('av');
    if (look) await pull(account.code, account.rev);
    const now = getData();
    if (now.account?.code !== account.code) return set('av');
    const text = serialize(now);
    if (isSaved(text)) return set('sparad');
    set('sparar');
    const rev = await rpc<number>('form30_backup_save', {
      p_key: await storageKey(account.code), p_rev: now.account.rev, p_payload: await encrypt(text, account.code),
    });
    if (getData().account?.code !== account.code) return;
    if (rev > 0) {
      setBase(text);
      actions.markSaved(rev);
      look = false;
    } else look = true; // En annan enhet hann före: hämta, slå ihop och försök igen.
  }
}

export async function syncAccount(fetchFirst = true): Promise<void> {
  if (!connected || !getData().account) return;
  if (running) {
    again = true;
    return running;
  }
  running = run(fetchFirst).catch(() => {
    set('fel');
    clearTimeout(timer);
    timer = setTimeout(() => void syncAccount(), 60_000);
  }).finally(() => {
    running = null;
    if (again) {
      again = false;
      void syncAccount();
    }
  });
  return running;
}

const unsaved = () => !!getData().account && !isSaved(serialize(getData()));

/** Klar när telefonen har fått det senaste från andra enheter, eller när det inte gick. */
export async function startAccount(): Promise<void> {
  if (!connected) return;
  // Den som inte har konto än ska få gruppens startdag i välkomstguiden.
  if (!getData().account) await syncRound().catch(() => {});
  subscribe(() => {
    clearTimeout(timer);
    timer = setTimeout(() => { if (unsaved()) void syncAccount(false); }, 2000);
  });
  window.addEventListener('online', () => void syncAccount());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void syncAccount();
    else if (unsaved()) void syncAccount(false);
  });
  await syncAccount();
}

export type SignupResult = 'klar' | 'upptaget' | 'fullt' | 'fel';
export type LoginResult = 'klar' | 'saknas' | 'losenord' | 'last' | 'fel';

export async function createAccount(name: string, password: string, typedFullName: string): Promise<SignupResult> {
  try {
    await syncRound();
    const code = newCode();
    const salt = newSalt();
    const { proof, key } = await derive(password, salt);
    const fullName = typedName(typedFullName);
    const text = serialize({ ...getData(), name: name.trim().slice(0, 40), fullName });
    const result = await rpc<SignupResult>('form30_signup', {
      p_user: loginName(name), p_proof: proof, p_salt: salt, p_wrapped: await encrypt(code, key),
      p_key: await storageKey(code), p_payload: await encrypt(text, code), p_full: fullName,
    });
    if (result !== 'klar') return result;
    setBase(text);
    actions.setName(name);
    actions.setFullName(fullName);
    actions.setAccount({ user: loginName(name), code, rev: 1, savedAt: new Date().toISOString(), password, salt });
    set('sparad');
    return 'klar';
  } catch {
    return 'fel';
  }
}

/** Sparar för- och efternamnet på kontot, eller hämtar det som är sparat när name är null. */
async function accountName(name: string | null): Promise<string | null> {
  const saved = await rpc<unknown>('form30_account_name', { p_key: await storageKey(getData().account!.code), p_name: name });
  if (typeof saved === 'string') actions.setFullName(saved);
  return saved as string | null;
}

export const saveFullName = (name: string): Promise<boolean> => accountName(typedName(name)).then((saved) => !!saved, () => false);
/** Saknas för- och efternamnet på kontot? Utan svar från databasen antas det finnas, så att frågan inte kommer i onödan. */
export const lacksFullName = (): Promise<boolean> => accountName(null).then((saved) => saved === null, () => false);

type Secret = Pick<Account, 'password' | 'salt'>;

async function open(user: string, code: string, secret: Secret): Promise<LoginResult> {
  const row = await rpc<Stored | null>('form30_backup_load', { p_key: await storageKey(code), p_known: 0 });
  const text = row?.payload && await decrypt(row.payload, code);
  const data = text && parse(text);
  if (!row || !data) return 'saknas';
  setBase(text);
  actions.restore(data, { user, code, rev: row.rev, savedAt: new Date().toISOString(), ...secret });
  await syncRound();
  set('sparad');
  return 'klar';
}

export async function login(name: string, password: string): Promise<LoginResult> {
  try {
    const user = loginName(name);
    const salt = await rpc<string | null>('form30_account_salt', { p_user: user });
    if (!salt) return 'saknas';
    const { proof, key } = await derive(password, salt);
    const reply = await rpc<{ status: 'klar' | 'losenord' | 'last'; wrapped?: string }>('form30_account_login', { p_user: user, p_proof: proof });
    return reply.wrapped ? await open(typedName(name), await decrypt(reply.wrapped, key), { password, salt }) : reply.status;
  } catch {
    return 'fel';
  }
}

/** Kräver återställningskoden, som även ligger sparad i en inloggad telefon. */
export async function setPassword(code: string, password: string): Promise<{ user: string; salt: string } | null> {
  const salt = newSalt();
  const { proof, key } = await derive(password, salt);
  const user = await rpc<string | null>('form30_account_password', {
    p_key: await storageKey(code), p_proof: proof, p_salt: salt, p_wrapped: await encrypt(code, key),
  });
  if (!user) return null;
  if (getData().account?.code === code) actions.rememberPassword({ password, salt });
  return { user, salt };
}

/** Har lösenordet bytts på en annan enhet glöms det här, så att ögat aldrig visar ett gammalt. */
export async function checkPassword(): Promise<void> {
  const { account } = getData();
  if (!connected || !account?.password) return;
  const salt = await rpc<string | null>('form30_account_salt', { p_user: loginName(account.user) }).catch(() => null);
  if (salt && salt !== account.salt && getData().account?.salt === account.salt) actions.rememberPassword({});
}

/** Glömt lösenord: koden ger ett nytt lösenord och loggar in. */
export async function recover(code: string, password: string): Promise<LoginResult> {
  try {
    const changed = await setPassword(code, password);
    return changed ? await open(changed.user, code, { password, salt: changed.salt }) : 'saknas';
  } catch {
    return 'fel';
  }
}

function clear() {
  setBase(null);
  actions.clearDevice();
  clearDrafts();
  clearFeedbackDraft();
  forgetAsked();
  set('av');
}

/** Sparar det sista. Ger false om något inte hann sparas, och då loggas man inte ut. */
export async function logout(force = false): Promise<boolean> {
  if (!force) {
    await running;
    if (unsaved()) await syncAccount(false);
    if (unsaved()) return false;
  }
  clear();
  return true;
}

/** Raderar kontot, kopian och raden i topplistan. */
export async function deleteAccount(): Promise<boolean> {
  const { account, deviceId, secret } = getData();
  if (!account) return false;
  try {
    await rpc('form30_account_remove', { p_key: await storageKey(account.code) });
    await rpc('form30_remove', { p_id: deviceId, p_secret: secret });
  } catch {
    return false;
  }
  clear();
  return true;
}

/** Läser in en kopia från fil. */
export function importCopy(copy: Partial<AppData>) {
  const { deviceId, secret, account } = getData();
  // Med konto behålls raden i topplistan, så att den inte blir dubbel.
  actions.restore(account ? { ...copy, deviceId, secret } : copy, account);
}

export const useAccountStatus = () =>
  useSyncExternalStore((l) => { listeners.add(l); return () => void listeners.delete(l); }, () => status);
