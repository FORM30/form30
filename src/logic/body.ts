/* Vikt, midjemått och BMI. Uppgifterna är privata och ingår aldrig i topplistan. */
import type { AppData } from '../types';

export type BodyMetric = 'vikt' | 'midja' | 'bmi';
export interface BodyPoint { date: string; value: number }

export const LIMITS = { weight: [25, 300], waist: [40, 200], height: [100, 230], age: [5, 110] } as const;
/** Under det här värdet räknas en vuxen som underviktig. En lägre målvikt sparas inte. */
export const LOWEST_GOAL_BMI = 18.5;

export const inRange = (value: number, [min, max]: readonly [number, number]): boolean => value >= min && value <= max;

/** Läser ett tal med komma eller punkt. Tomt eller ogiltigt ger null. */
export const parseNumber = (raw: string): number | null => {
  const value = Number(raw.trim().replace(',', '.'));
  return raw.trim() && Number.isFinite(value) ? Math.round(value * 10) / 10 : null;
};

export const bmi = (weight: number, height: number): number => Math.round((weight / (height / 100) ** 2) * 10) / 10;

/** BMI och målvikt tolkas annorlunda för barn, så loggen visas bara för vuxna. */
export const bodyLogVisible = (data: AppData): boolean => data.mode === 'vuxen' && (data.age === null || data.age >= 18);

export function bodySeries(data: AppData, metric: BodyMetric): BodyPoint[] {
  return Object.keys(data.body).sort().flatMap((date): BodyPoint[] => {
    const { weight, waist } = data.body[date];
    if (metric === 'midja') return waist === undefined ? [] : [{ date, value: waist }];
    if (weight === undefined) return [];
    if (metric === 'vikt') return [{ date, value: weight }];
    return data.height ? [{ date, value: bmi(weight, data.height) }] : [];
  });
}

/** Jämna skalsteg som täcker alla värden, tre till sex stycken. */
export function scale(values: number[]): number[] {
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const span = Math.max(high - low, 1);
  const step = [0.5, 1, 2, 5, 10, 20, 50].find((s) => span / s <= 4) ?? 100;
  const from = Math.floor(low / step) * step;
  const to = Math.max(Math.ceil(high / step) * step, from + 2 * step);
  return Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);
}
