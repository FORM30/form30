import { afterEach, describe, expect, it, vi } from 'vitest';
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
  it('utan dem från och med dag 1', () => {
    for (const time of ['2027-01-04T08:00:00+01:00', '2027-02-20T08:00:00+01:00']) expect(on(time)).not.toMatch(/4 januari|nollställs|undefined/);
  });
});
