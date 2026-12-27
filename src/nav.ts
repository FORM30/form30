import type { TabId, TestDay } from './types';

export interface Nav {
  goTo(tab: TabId): void;
  /** Översikten för en valfri dags pass eller fystest. Därifrån startas det. */
  openPass(day: number): void;
  /** Översikten för Extra pass. */
  openExtra(): void;
  /** Resultaten från ett genomfört fystest. */
  openTest(day: TestDay): void;
  openLibrary(): void;
  openPassbank(): void;
  openDiploma(season: number): void;
}
