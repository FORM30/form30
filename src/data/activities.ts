import type { ActivityOption, Mode } from '../types';

/** Namnet på ett genomfört Extra pass i loggen. */
export const EXTRA_NAME = 'Extra pass';
/** Fasta alternativ för extra träning, utöver Extra pass. */
export const ACTIVITIES: ActivityOption[] = [
  { id: 'powerwalk', name: 'Powerwalk', minutes: 60 },
  { id: 'cykling', name: 'Cykling', minutes: 60 },
  { id: 'lopning', name: 'Löpning', minutes: 24 },
];

export const standardMinutes = (mode: Mode): number => (mode === 'vuxen' ? 15 : 10);
