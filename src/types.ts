export type Mode = 'vuxen' | 'barn';
export type Theme = 'ljust' | 'morkt';
export type TestDay = 1 | 15 | 30;
export type Category = 'Puls' | 'Ben' | 'Överkropp' | 'Bål';
/** Huvudsaklig belastning. Används för muskelrotationen (PHA). */
export type Load = 'kondition' | 'ben' | 'overkropp' | 'bal' | 'helkropp' | 'rygg';
export type TabId = 'trana' | 'schema' | 'deltagare' | 'utveckling' | 'profil';

/** Från tiden med Passbank. */
export interface ReservePass {
  id: string;
  createdAt: string;
  mode: Mode;
  /** Aktivitet som lagts till för hand. Saknas för Extra pass Standard. */
  name?: string;
  minutes?: number;
}

export interface ActivityOption {
  id: string;
  name: string;
  minutes: number;
}

export interface DayLog {
  steps?: number;
  sick?: boolean;
  /** late: antal dagar för sent. reserve finns bara i uppgifter från tiden med Passbank. */
  pass?: { kind: 'pass' | 'reserve'; mode: Mode; at: string; late?: number; reserve?: ReservePass };
}

export interface FitnessResult {
  values: number[];
  savedAt: string;
  /** Antal dagar för sent. */
  late?: number;
  /** Dagen vars pass testet ersatte. Saknas när testet hör till sin egen dag. */
  date?: string;
}

/** Vilket fystest: säsongen och dagen det hör till. */
export interface TestRef {
  season: number;
  day: TestDay;
}

export interface SeasonSummary {
  season: number;
  startDate: string;
  points: number;
  passes: number;
  /** Omgångens fystest. */
  fitness?: Partial<Record<TestDay, FitnessResult>>;
}

/** Extra repetitioner eller sekunder till gruppens veckomål. */
export interface ExtraEntry {
  id: string;
  date: string;
  kind: string;
  amount: number;
}

export interface LoggedActivity {
  id: string;
  date: string;
  name: string;
  minutes: number;
}

export interface BodyEntry {
  weight?: number;
  waist?: number;
}

export interface AppData {
  version: 1;
  deviceId: string;
  secret: string;
  name: string;
  mode: Mode;
  theme: Theme;
  voice: boolean;
  /** Klockans pip under passet. */
  beeps: boolean;
  /** Uppvärmning före passen. */
  warmup: boolean;
  /** Gruppens dag 1 i den här säsongen. Under provperioden den dag man började prova. */
  startDate: string;
  season: number;
  /** Dagen man kom med, om det var efter gruppens dag 1. Annars tom. Den egna startdagen räknas fram i startDay. */
  joined: string;
  /** Nyckel: datum YYYY-MM-DD. */
  days: Record<string, DayLog>;
  fitness: Partial<Record<TestDay, FitnessResult>>;
  /** Används inte längre. Innehållet visas som extra träning, och fältet behövs för telefoner med en äldre version. */
  passbank: ReservePass[];
  /** Egna alternativ för extra träning. */
  options: ActivityOption[];
  history: SeasonSummary[];
  extras: ExtraEntry[];
  /** Extra träning. Räknas i statistik och utmärkelser men ger inga poäng. */
  activities: LoggedActivity[];
  /** ISO-veckor då gruppens veckomål nåddes och man själv bidrog. */
  goalWeeks: string[];
  /** Hela veckor då man hade flest steg i gruppen. id är ISO-veckan. */
  stepWins: { id: string }[];
  /** Utmärkelser som redan har visats. */
  seenMedals: string[];
  reminderTime: string;
  /** Kroppsmått. Privata, finns bara här och i kontots krypterade kopia. */
  height: number | null;
  age: number | null;
  goalWeight: number | null;
  body: Record<string, BodyEntry>;
  /** Vem man har hejat på, och senaste dagen. */
  sentCheers: Record<string, string>;
  /** Mottagna hejarop som redan har visats. */
  seenCheers: string[];
  /** Säsonger vars diplom har visats automatiskt. */
  seenDiplomas: number[];
  vibration: boolean;
  push: PushSettings;
  /** Veckosummeringen i appen, och veckan som senast visades. */
  weekReport: boolean;
  seenWeek: string;
  /** Övningar som visas i sin lättare variant. */
  easier: string[];
  /** Den gemensamma omstart som uppgifterna hör till. */
  round: number;
  /** Hur många gånger man själv har börjat om. */
  restart: number;
  /** För- och efternamn. Finns på kontot och visas bara för den som ansvarar för gruppen. */
  fullName: string;
  seenWelcome: boolean;
  /** Hälsorutan före det första passet har visats. */
  seenHealth: boolean;
  /** Frågan om daglig påminnelse har visats. */
  seenReminder: boolean;
  /** Kontot på den här enheten. Följer aldrig med i kopian. */
  account: Account | null;
}

export interface PushSettings {
  on: boolean;
  reminder: boolean;
  cheer: boolean;
  weekly: boolean;
  /** Ny feedback. Bara för den som ansvarar för gruppen. På tills den stängs av. */
  feedback?: boolean;
}

export interface Account {
  user: string;
  /** Återställningskoden. Krypterar allt som skickas till databasen. */
  code: string;
  /** Den senaste version av kopian som den här enheten har sett. */
  rev: number;
  savedAt: string;
  /** Visas med ögat under Konto. Finns bara i telefonen, efter inloggning, nytt konto eller byte här. */
  password?: string;
  /** Lösenordets salt. Har databasen ett annat är lösenordet bytt på en annan enhet. */
  salt?: string;
}
