import type { WeekSummary } from '../logic/stats';

/** Allt som lämnar enheten. Fystestets resultat ingår medvetet inte. */
export interface Participant {
  id: string;
  name: string;
  points: number;
  passes: number;
  streak: number;
  streakDate: string | null;
  /** Stegsnitt per dag, nyckel: ISO-vecka. */
  weekSteps: Record<string, number>;
  /** Snittpoäng per dag. */
  average: number;
  /** Extra antal till veckomålet, per ISO-vecka och moment. */
  /** Snitt av steg per dag sedan start. */
  averageSteps: number;
  /** Första dagen i första omgången. */
  since: string;
  /** Antal utmärkelser. Vilka det är skickas inte. */
  medals: number;
  /** Poäng, pass och genomförda dagar för innevarande och förra veckan. */
  weeks: Record<string, WeekSummary>;
  weekExtras: Record<string, Record<string, number>>;
  /** Databasen tar inte emot rader från tiden före en omstart. */
  round?: number;
}

export interface Cheer {
  from: string;
  name: string;
  day: string;
}

export interface SyncAdapter {
  /** Radens id för den här användaren. */
  selfId: string;
  publish(row: Participant): Promise<void>;
  list(): Promise<Participant[]>;
  /** Hejar på en annan deltagare, högst en gång per dag. */
  cheer(to: string): Promise<void>;
  /** Hejarop till den egna raden de senaste två veckorna. */
  cheers(): Promise<Cheer[]>;
}
