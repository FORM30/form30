import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('flytten till fysstark.se', () => {
  const asked: string[] = [];
  const at = async (hostname: string, reply: () => unknown) => {
    vi.resetModules();
    asked.length = 0;
    vi.stubGlobal('location', { hostname });
    vi.stubGlobal('fetch', async (url: string, options: RequestInit) => {
      // Skickar den nya adressen vidare någon annanstans, eller svarar den inte, har appen inte flyttat.
      expect(options).toMatchObject({ cache: 'no-store', redirect: 'error' });
      expect(options.signal).toBeInstanceOf(AbortSignal);
      asked.push(url);
      return reply();
    });
    return (await import('../src/config/address')).hasMoved();
  };
  const page = (name: string, ok = true) => () => ({ ok, json: async () => ({ name }) });

  it('visar vägen från den gamla adressen när den nya fungerar', async () => {
    expect(await at('form30.github.io', page('Fysstark'))).toBe(true);
    expect(asked).toEqual(['https://fysstark.se/manifest.webmanifest']);
  });
  it('låter den gamla appen vara i fred när den nya inte svarar rätt', async () => {
    for (const reply of [
      () => { throw new TypeError('Failed to fetch'); },
      () => { throw new DOMException('Tiden är ute', 'TimeoutError'); },
      page('Fysstark', false),
      page('Strato'),
      () => ({ ok: true, json: async () => { throw new SyntaxError(); } }),
    ]) expect(await at('form30.github.io', reply)).toBe(false);
  });
  it('frågar inte ens på andra adresser', async () => {
    for (const host of ['fysstark.se', 'www.fysstark.se', 'localhost', 'claude.ai']) {
      expect(await at(host, page('Fysstark'))).toBe(false);
      expect(asked).toEqual([]);
    }
  });
  it('öppnar installationen i Safari eller Chrome och talar om att man kommer från den gamla appen', async () => {
    const { FROM_OLD, outsideLink } = await import('../src/utils/platform');
    const { HOME } = await import('../src/config/address');
    expect(outsideLink(HOME, 'safari', FROM_OLD)).toBe('x-safari-https://fysstark.se/?flytt');
    expect(outsideLink(HOME, 'chrome', FROM_OLD)).toMatch(/^intent:\/\/fysstark\.se\/\?flytt#Intent;.*package=com\.android\.chrome;/);
  });
});

describe('frågan om notiser', () => {
  it('ställs en gång per installation, och på nytt efter en utloggning', async () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k),
    });
    const { askedHere, markAsked, forgetAsked } = await import('../src/utils/push');
    expect(askedHere()).toBe(false);
    markAsked();
    expect(askedHere()).toBe(true);
    forgetAsked();
    expect(askedHere()).toBe(false);
  });
  it('ställs inte när lagringen är spärrad, för då skulle den komma varje gång', async () => {
    const { askedHere, markAsked, forgetAsked } = await import('../src/utils/push');
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error(); }, setItem: () => { throw new Error(); }, removeItem: () => { throw new Error(); } });
    markAsked();
    forgetAsked();
    expect(askedHere()).toBe(true);
  });
});
