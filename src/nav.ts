import type { TabId, TestRef } from './types';

export interface Nav {
  goTo(tab: TabId): void;
  /** Översikten för ett valfritt datums pass eller fystest. Därifrån startas det. */
  openPass(date: string): void;
  /** Översikten för Extra pass. */
  openExtra(): void;
  /** Resultaten från ett genomfört fystest. */
  openTest(test: TestRef): void;
  openLibrary(): void;
  /** Extra träning: starta ett Extra pass eller logga en aktivitet. */
  openTraining(): void;
  openDiploma(season: number): void;
}
