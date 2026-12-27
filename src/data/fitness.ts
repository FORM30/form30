export interface Moment {
  name: string;
  short: string;
  /** Övningen som visas i animationen. */
  exercise: string;
  unit: 'st' | 's';
  /** Stoppur räknar uppåt, nedräkning går från 60 sekunder. */
  timer: 'stoppur' | '60s';
}

export const MOMENTS: Moment[] = [
  { name: 'Max antal armhävningar', short: 'Armhävningar', exercise: 'armhavningar', unit: 'st', timer: 'stoppur' },
  { name: 'Max antal sit-ups', short: 'Sit-ups', exercise: 'situps', unit: 'st', timer: 'stoppur' },
  { name: 'Maxtid i planka', short: 'Planka', exercise: 'planka', unit: 's', timer: 'stoppur' },
  { name: '60 sekunder knäböj', short: 'Knäböj', exercise: 'knaboj', unit: 'st', timer: '60s' },
  { name: '60 sekunder utfall', short: 'Utfall', exercise: 'utfall-framat', unit: 'st', timer: '60s' },
  { name: '60 sekunder halva burpees', short: 'Halva burpees', exercise: 'halva-burpees', unit: 'st', timer: '60s' },
];

export const TEST_PREP_SECONDS = 10;
export const TEST_WORK_SECONDS = 60;
/** Rekommenderad vila mellan momenten. Nästa moment startas alltid för hand. */
export const TEST_REST_SECONDS = 150;
