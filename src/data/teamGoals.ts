/*
 * Gruppens veckomål utöver passen. Målet är per aktiv deltagare (activeCount i src/logic/team.ts). Nivån är vald så att
 * det räcker om hälften hjälps åt: då blir det ungefär en kvart extra i veckan för var och en av dem.
 */
export interface TeamGoal {
  id: string;
  name: string;
  unit: 'st' | 's';
  perPerson: number;
}

export const TEAM_GOALS: TeamGoal[] = [
  { id: 'armhavningar', name: 'Armhävningar', unit: 'st', perPerson: 30 },
  { id: 'situps', name: 'Sit-ups', unit: 'st', perPerson: 40 },
  { id: 'knaboj', name: 'Knäböj', unit: 'st', perPerson: 40 },
  { id: 'planka', name: 'Planka', unit: 's', perPerson: 120 },
];

/** Antal i stycken, tid som minuter och sekunder. */
export const formatAmount = (amount: number, unit: TeamGoal['unit']): string => {
  if (unit === 'st') return amount.toLocaleString('sv-SE');
  const seconds = amount % 60;
  return `${Math.floor(amount / 60)} min${seconds ? ` ${seconds} s` : ''}`;
};
