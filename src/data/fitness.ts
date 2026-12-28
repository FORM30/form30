export interface Moment {
  name: string;
  short: string;
  /** Övningen som visas i animationen. */
  exercise: string;
  unit: 'st' | 's';
  /** antal: räkna själv, ingen klocka. minut: räkna själv i 60 sekunder. tid: appen tar tiden. */
  kind: 'antal' | 'minut' | 'tid';
  hint?: string;
}

/** Resultaten sparas i den här ordningen. Ändra den aldrig, för då hamnar gamla resultat på fel övning. Nya övningar läggs sist. Halva burpees ingår inte längre i testet. */
export const MOMENTS: Moment[] = [
  { name: 'Max antal armhävningar', short: 'Armhävningar', exercise: 'armhavningar', unit: 'st', kind: 'antal', hint: 'På tå eller knä, men likadant varje gång.' },
  { name: 'Max antal sit-ups', short: 'Sit-ups', exercise: 'situps', unit: 'st', kind: 'antal' },
  { name: 'Maxtid i planka', short: 'Planka', exercise: 'planka', unit: 's', kind: 'tid' },
  { name: 'Max antal knäböj', short: 'Knäböj', exercise: 'knaboj', unit: 'st', kind: 'minut' },
  { name: 'Max antal utfall', short: 'Utfall', exercise: 'utfall-framat', unit: 'st', kind: 'minut' },
  { name: 'Max antal halva burpees', short: 'Halva burpees', exercise: 'halva-burpees', unit: 'st', kind: 'minut' },
  { name: 'Max antal burpees', short: 'Burpees', exercise: 'hela-burpees', unit: 'st', kind: 'minut', hint: 'Bröstet till golvet, upphopp och klapp.' },
];

/** Övningarna i testet, i den ordning de görs och visas. Siffrorna är platser i MOMENTS. */
export const TEST_ORDER = [0, 1, 3, 2, 4, 6];

/** note: i listan före start. task: vad man ska göra, under vilan före. banner: samma sak i korthet, medan övningen pågår. */
export const KINDS: Record<Moment['kind'], { note: string; task: string; banner: string }> = {
  antal: { note: 'Antal', task: 'Räkna så många du orkar', banner: 'SÅ MÅNGA DU ORKAR' },
  minut: { note: 'Antal på 60 s', task: 'Så många du hinner på 60\u00a0s', banner: 'SÅ MÅNGA DU HINNER' },
  tid: { note: 'Tid', task: 'Håll så länge du kan', banner: 'SÅ LÄNGE DU KAN' },
};

export const TEST_WORK_SECONDS = 60;
/** Frivillig vila mellan övningarna. Sedan startar nästa övning. Med 90 sekunder tar testet ungefär lika lång tid som ett pass. */
export const TEST_REST_SECONDS = 90;
/** Så lång vila återstår minst när resultatet är inskrivet, så att nästa övning aldrig startar oväntat. */
export const TEST_LEAD_SECONDS = 10;
/** Ungefärlig tid utan uppvärmning, räknat på samma sätt som för passen. Kontrolleras i tests/. */
export const TEST_MINUTES = 15;
