/* Utmärkelser i fyra valörer. Gränserna ändras här. */
import type { LucideIcon } from 'lucide-react';
import {
  Bike, CalendarCheck, ChartNoAxesCombined, CircleCheckBig, Crown, Dumbbell, Flame, Footprints, Mountain, Rabbit, Route,
  Star, Sunrise, Target, Timer, Undo2, Users,
} from 'lucide-react';
import type { Stats } from '../logic/stats';

export interface Medal {
  id: string;
  name: string;
  /** Beskriver vad som krävs, till exempel "dagar i rad". */
  unit: string;
  icon: LucideIcon;
  levels: number[];
  value(s: Stats): number;
}

export const LEVELS = ['Brons', 'Silver', 'Guld', 'Platina'] as const;
/** Fyllning, kant och ikon per valör. */
export const TONES = [
  ['#b9713f', '#8d4f26', '#ffffff'],
  ['#c3c8d0', '#8b929e', '#27272a'],
  ['#edbd3f', '#b4841a', '#3f2d05'],
  ['#2b3442', '#7dd3fc', '#e0f2fe'],
] as const;

export const MEDALS: Medal[] = [
  { id: 'streak', name: 'Streak', unit: 'dagar i rad', icon: Flame, levels: [3, 7, 14, 30], value: (s) => s.bestStreak },
  { id: 'pass', name: 'Genomförda pass', unit: 'pass', icon: CircleCheckBig, levels: [1, 10, 20, 30], value: (s) => s.passes },
  { id: 'vecka', name: 'Perfekt vecka', unit: 'hela veckor, måndag till söndag', icon: CalendarCheck, levels: [1, 2, 3, 4], value: (s) => s.perfectWeeks },
  { id: 'morgon', name: 'Morgonpass', unit: 'pass klara före kl. 07', icon: Sunrise, levels: [1, 5, 10, 20], value: (s) => s.early },
  { id: 'comeback', name: 'Comeback', unit: 'gånger tillbaka direkt efter en missad dag', icon: Undo2, levels: [1, 2, 3, 5], value: (s) => s.comebacks },
  { id: 'stegdag', name: 'Stegdag', unit: 'steg på en dag', icon: Footprints, levels: [10_000, 15_000, 20_000, 30_000], value: (s) => s.maxSteps },
  { id: 'stegvecka', name: 'Stegvecka', unit: 'steg per dag i snitt en hel vecka', icon: Route, levels: [8_000, 10_000, 12_000, 15_000], value: (s) => s.bestStepWeek },
  { id: 'flestasteg', name: 'Flest steg', unit: '× flest steg i gruppen under en hel vecka', icon: Crown, levels: [1, 2, 3, 4], value: (s) => s.stepWins },
  { id: 'lopning', name: 'Löpning', unit: 'löppass', icon: Rabbit, levels: [1, 5, 10, 20], value: (s) => s.activity('Löpning') },
  { id: 'cykling', name: 'Cykling', unit: 'cykelpass', icon: Bike, levels: [1, 5, 10, 20], value: (s) => s.activity('Cykling') },
  { id: 'powerwalk', name: 'Powerwalk', unit: 'promenader', icon: Mountain, levels: [1, 5, 10, 20], value: (s) => s.activity('Powerwalk') },
  { id: 'armhavningar', name: 'Armhävningar', unit: 'i rad i fystestet', icon: Dumbbell, levels: [10, 20, 35, 50], value: (s) => s.bestPushUps },
  { id: 'situps', name: 'Sit-ups', unit: 'i rad i fystestet', icon: Target, levels: [20, 40, 60, 100], value: (s) => s.bestSitUps },
  { id: 'planka', name: 'Planka', unit: 'sekunder i fystestet', icon: Timer, levels: [60, 120, 180, 300], value: (s) => s.bestPlank },
  { id: 'forbattring', name: 'Förbättring', unit: '% bättre än förra fystestet', icon: ChartNoAxesCombined, levels: [10, 25, 50, 100], value: (s) => s.bestImprovement },
  { id: 'veckomal', name: 'Veckomål', unit: 'gemensamma veckomål nådda', icon: Users, levels: [1, 2, 3, 4], value: (s) => s.goalWeeks },
];

/** Poängmedaljen är sexkantig, visas för sig och syns vid namnet i topplistan. Man kan få högst 4 500 p på en säsong, och den bästa säsongen gäller. */
export const POINT_MEDAL: Medal = { id: 'poang', name: 'Poängmedalj', unit: 'p på en säsong', icon: Star, levels: [1000, 2000, 3000, 4000], value: (s) => s.seasonPoints };
export const isPointMedal = (id: string): boolean => id.startsWith(`${POINT_MEDAL.id}:`);

/** Antal uppnådda valörer, 0–4. */
export const levelOf = (medal: Medal, stats: Stats): number => medal.levels.filter((l) => medal.value(stats) >= l).length;

/** Alla uppnådda valörer som "id:valör". */
export const earnedMedals = (stats: Stats): string[] =>
  [...MEDALS, POINT_MEDAL].flatMap((m) => Array.from({ length: levelOf(m, stats) }, (_, i) => `${m.id}:${i + 1}`));
