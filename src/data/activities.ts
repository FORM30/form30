import type { ActivityOption, ReservePass } from '../types';

/** Fasta alternativ i Passbanken, utöver Extra pass Standard. */
export const ACTIVITIES: ActivityOption[] = [
  { id: 'powerwalk', name: 'Powerwalk', minutes: 60 },
  { id: 'cykling', name: 'Cykling', minutes: 60 },
  { id: 'lopning', name: 'Löpning', minutes: 24 },
];

export const standardMinutes = (mode: ReservePass['mode']): number => (mode === 'vuxen' ? 15 : 10);

export const passLabel = (p: ReservePass): string =>
  p.name ? `${p.name} ${p.minutes} min` : `Extra pass Standard ${standardMinutes(p.mode)} min`;
