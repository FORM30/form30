import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkFullName, checkSignup } from '../src/logic/account';
import { parse, serialize } from '../src/logic/backup';
import { GROUP_START } from '../src/logic/program';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
let lib: typeof import('../src/state/store');
let sync: typeof import('../src/sync/sync');
beforeAll(async () => {
  lib = await import('../src/state/store');
  sync = await import('../src/sync/sync');
});
beforeEach(() => lib.actions.clearDevice());

describe('för- och efternamn', () => {
  it('kräver två namn', () => {
    for (const ok of ['Anna Berg', ' Anna  Berg ', 'Bo Ek', 'Anna-Karin von Berg', 'Åsa Öst', 'J. Berg']) expect(checkFullName(ok)).toBeNull();
    for (const wrong of ['', '  ', 'Anna', ' Anna ', 'Anna\u00a0', `Anna ${'b'.repeat(60)}`]) expect(checkFullName(wrong)).toBe('Skriv både för- och efternamn.');
  });
  it('blandas inte ihop med felen om användarnamnet', () => {
    expect(checkSignup('A', 'hemligt-123')).toMatch(/^Användarnamnet/);
  });
  it('syns aldrig i raden till topplistan', () => {
    lib.actions.setName('Annan');
    lib.actions.setFullName('Anna Berg');
    expect(JSON.stringify(sync.buildRow(lib.getData(), 'jag', '2027-01-05'))).not.toContain('Berg');
  });
  it('följer med kontots kopia och ligger kvar vid en omstart', () => {
    const { actions, getData } = lib;
    actions.setFullName('Anna Berg');
    actions.markWelcomeSeen();
    actions.saveSteps(GROUP_START, 4000);
    expect(parse(serialize(getData()))?.fullName).toBe('Anna Berg');
    actions.startOver();
    expect(getData().fullName).toBe('Anna Berg');
    actions.applyRound(1, GROUP_START);
    expect(getData()).toMatchObject({ fullName: 'Anna Berg', days: {}, round: 1 });
  });
  it('en kopia från en äldre version saknar namnet', () => {
    const { fullName: _, ...old } = lib.getData();
    expect(lib.read(JSON.stringify(old)).fullName).toBe('');
    expect(lib.read(JSON.stringify({ ...old, fullName: 7 })).fullName).toBe('');
  });
});
