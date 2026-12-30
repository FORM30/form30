/* Påhittade resultat efter två veckor. De visas under Utveckling i visningsläget och sparas aldrig. */
import { addDays } from '../logic/date';
import { defaultData } from '../state/store';
import type { AppData, FitnessResult } from '../types';

/** Dagen i dag är dag 17: två fystest är gjorda, ett pass är missat och dagens återstår. */
const STEPS = [8420, 10350, 7310, 11240, 9150, 13480, 6890, 10720, 12060, 8930, 10410, 9680, 14250, 7540, 10980, 11730, 5200];
const MISSED = 9;
/** I samma ordning som MOMENTS: armhävningar, sit-ups, planka, knäböj, utfall, halva burpees (används inte längre) och burpees. */
const TESTS: [1 | 15, number[]][] = [[1, [12, 22, 45, 31, 18, 0, 8]], [15, [17, 29, 65, 38, 23, 0, 11]]];
const WEIGHT = [82.4, 82.1, 81.6, 81.3, 80.9];

export function exampleData(today: string): AppData {
  const start = addDays(today, 1 - STEPS.length);
  const date = (day: number) => addDays(start, day - 1);
  const at = (day: number) => `${date(day)}T16:30:00.000Z`;
  const days: AppData['days'] = {};
  STEPS.forEach((steps, i) => {
    const day = i + 1;
    const trained = day < STEPS.length && day !== MISSED && !TESTS.some(([test]) => test === day);
    days[date(day)] = { steps, ...(trained && { pass: { kind: 'pass', mode: 'vuxen', at: at(day) } }) };
  });
  return {
    ...defaultData({ deviceId: 'exempel', secret: 'exempel' }),
    name: 'Exempel', startDate: start, days, round: 1, height: 176, goalWeight: 78,
    fitness: Object.fromEntries(TESTS.map(([day, values]): [number, FitnessResult] => [day, { values, savedAt: at(day) }])),
    body: Object.fromEntries(WEIGHT.map((weight, i) => [date(1 + i * 4), { weight, waist: 94 - i }])),
    activities: [{ id: 'exempel-1', date: date(6), name: 'Löpning', minutes: 30 }, { id: 'exempel-2', date: date(13), name: 'Powerwalk', minutes: 45 }],
  };
}
