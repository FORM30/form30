import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { INVITE_CODE, inviteLink } from '../src/config/invitation';
import { inviteText } from '../src/utils/invite';

afterEach(() => vi.useRealTimers());
const on = (time: string) => { vi.useFakeTimers(); vi.setSystemTime(new Date(time)); return inviteText(); };

describe('texten i Bjud in', () => {
  it('har med startdagen och nollställningen före den 4 januari', () => {
    for (const time of ['2026-12-31T11:00:00+01:00', '2027-01-03T22:00:00+01:00']) {
      expect(on(time)).toContain('Vi börjar måndag 4 januari.');
      expect(on(time)).toContain('Poäng och pass nollställs natten till måndag');
    }
  });
  it('har med stegen för båda telefonerna och inbjudningskoden', () => {
    for (const time of ['2026-12-31T11:00:00+01:00', '2027-02-20T08:00:00+01:00']) {
      for (const part of ['iPhone:\n1. ', 'Visa mer', 'Lägg till på hemskärmen', 'Android:\n1. ', 'Installera appen', INVITE_CODE]) expect(on(time)).toContain(part);
    }
  });
  it('utan dem från och med dag 1', () => {
    for (const time of ['2027-01-04T08:00:00+01:00', '2027-02-20T08:00:00+01:00']) expect(on(time)).not.toMatch(/4 januari|nollställs|undefined/);
  });
});

/** Kör vägvalet ur index.html med påhittad telefon och lagring. */
function entry(url: string, { data = {}, invited = false, installed = false, iPhone = false } = {}) {
  const html = readFileSync('index.html', 'utf8');
  const code = /<script>\s*\/\/ app: den som[\s\S]*?<\/script>/.exec(html)![0].replace(/<\/?script>/g, '').replace('__INBJUDAN__', INVITE_CODE);
  const at = new URL(url);
  const store = new Map(Object.entries({ 'form30:v1': JSON.stringify(data), ...(invited && { 'form30:inbjuden': '1' }) }));
  const manifest = { href: './manifest.webmanifest', remove: () => { manifest.href = ''; }, setAttribute: (_: string, v: string) => { manifest.href = v; } };
  const root = { dataset: {} as Record<string, string> };
  let shown = at.pathname + at.search;
  new Function('document', 'location', 'navigator', 'localStorage', 'matchMedia', 'history', code)(
    { documentElement: root, querySelector: () => manifest, title: '' }, at, { userAgent: iPhone ? 'iPhone' : 'Android', maxTouchPoints: 5, standalone: iPhone && installed },
    { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) }, () => ({ matches: installed }), { state: null, replaceState: (_s: unknown, _t: string, u: string) => { shown = u; } });
  return { entry: root.dataset.entry, manifest: manifest.href, saved: store.get('form30:inbjuden') === '1', shown };
}
const HOME = 'https://fysstark.se/';

describe('startsidan och inbjudan', () => {
  it('visar startsidan för den som hittar hit själv', () => {
    expect(entry(HOME)).toMatchObject({ entry: 'start', manifest: '', saved: false });
    expect(entry(`${HOME}?inbjudan=fel`)).toMatchObject({ entry: 'start', saved: false });
    expect(entry(`${HOME}?fbclid=abc`).entry).toBe('start');
    // En genväg på iPhone öppnar startsidan igen, inte appen.
    expect(entry(HOME, { iPhone: true }).shown).toBe('/?start');
    expect(entry(`${HOME}?start`, { iPhone: true, installed: true }).entry).toBe('start');
  });
  it('släpper in den som är inbjuden, och kommer ihåg det', () => {
    expect(inviteLink(HOME)).toBe(`${HOME}?inbjudan=${INVITE_CODE}`);
    expect(entry(inviteLink(HOME))).toMatchObject({ entry: 'app', manifest: './manifest.webmanifest', saved: true });
    expect(entry(`${HOME}?inbjudan=%20${INVITE_CODE.toUpperCase()}%20&fbclid=abc`).entry).toBe('app');
    expect(entry(HOME, { invited: true }).entry).toBe('app');
    expect(entry(`${HOME}?installera&inbjudan=${INVITE_CODE}`).entry).toBe('app');
  });
  it('rör inte den som redan är med eller byter från den gamla adressen', () => {
    expect(entry(HOME, { data: { account: { user: 'Anna' } } })).toMatchObject({ entry: 'app', saved: true });
    for (const way of ['flytt', 'oppna', 'pass', 'steg', 'topplista', 'installera']) expect(entry(`${HOME}?${way}`).entry).toBe('app');
    expect(entry('https://form30.github.io/form30/').entry).toBe('app');
  });
  it('appen på hemskärmen på iPhone öppnas direkt, för där syns inte att man är inbjuden', () => {
    expect(entry(HOME, { iPhone: true, installed: true }).entry).toBe('app');
    expect(entry(HOME, { installed: true }).entry).toBe('logga-in');
  });
  it('den som bara loggar in får inte skapa konto, inte heller i appen', () => {
    expect(entry(`${HOME}?logga-in`)).toMatchObject({ entry: 'logga-in', manifest: './manifest.webmanifest', saved: false });
    expect(entry(`${HOME}?installera&logga-in`).entry).toBe('logga-in');
    expect(entry(`${HOME}?logga-in`, { iPhone: true }).manifest).toBe('./manifest-logga-in.webmanifest');
    expect(entry(`${HOME}?logga-in`, { iPhone: true, installed: true }).entry).toBe('logga-in');
    expect(JSON.parse(readFileSync('public/manifest-logga-in.webmanifest', 'utf8')).start_url).toBe('./?logga-in');
  });
});
