/* Gruppens veckomål utöver passen. Målet är per person och multipliceras med antalet deltagare. */
export interface TeamGoal {
  id: string;
  name: string;
  unit: 'st' | 's';
  perPerson: number;
}

export const TEAM_GOALS: TeamGoal[] = [
  { id: 'armhavningar', name: 'Armhävningar', unit: 'st', perPerson: 70 },
  { id: 'situps', name: 'Sit-ups', unit: 'st', perPerson: 100 },
  { id: 'knaboj', name: 'Knäböj', unit: 'st', perPerson: 100 },
  { id: 'planka', name: 'Planka', unit: 's', perPerson: 300 },
];

/** Antal i stycken, tid som minuter och sekunder. */
export const formatAmount = (amount: number, unit: TeamGoal['unit']): string => {
  if (unit === 'st') return amount.toLocaleString('sv-SE');
  const seconds = amount % 60;
  return `${Math.floor(amount / 60)} min${seconds ? ` ${seconds} s` : ''}`;
};
