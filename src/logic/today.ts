/* Det som lyfter fram dagen: de 30 länkarna, vilka i gruppen som är klara och vad ett genomfört pass ger. */
import { earnedMedals, LEVELS, levelOf, MEDALS } from '../data/medals';
import type { Participant } from '../sync/types';
import type { AppData } from '../types';
import { addDays, isoWeek, weekdayIndex } from './date';
import { PROGRAM_DAYS } from './program';
import { isIdle, rank } from './ranking';
import { asSeason, computeSeason, isOpen, type DayState, type SeasonState } from './scoring';
import { computeStats, type Stats } from './stats';

/** kan: missad, men går fortfarande att ta igen. */
export type Link = 'klar' | 'sjuk' | 'idag' | 'kan' | 'missad' | 'kvar';

/** En länk per dag i omgången. Dagar före den egna startdagen räknas inte som missade. */
export const links = (days: DayState[], today: number): Link[] => days.map((d) => {
  if (d.done) return 'klar';
  if (d.sick) return 'sjuk';
  if (d.day === today) return 'idag';
  if (d.day > today || d.before) return 'kvar';
  return isOpen(d, today) && !d.locked ? 'kan' : 'missad';
});

/** Säsongen som dagen hör till. Ett pass i slutet av förra säsongen kan tas igen när en ny har börjat. */
export function seasonOf(data: AppData, date: string, today: string): SeasonState {
  const h = data.history.find((s) => date >= s.startDate && date < addDays(s.startDate, PROGRAM_DAYS));
  return computeSeason(h ? asSeason(data, h) : data, today);
}

/** Namnen på dem som har gjort dagens pass, och hur många som är med. Den som inte använder appen räknas inte. */
export function doneToday(others: Participant[], today: string): { names: string[]; total: number } {
  const active = rank(others, 'Poäng', null).filter((r) => !isIdle(r, today)).map((r) => r.row);
  const { id } = isoWeek(today);
  return { names: active.filter((r) => (r.weeks[id]?.done ?? 0) & (1 << weekdayIndex(today))).map((r) => r.name), total: active.length };
}

/** Så lång får raden bli innan namnen byts mot ett antal. */
const LONGEST = 40;
/** Läget i gruppen i dag, överst i appen. started: dag 1 är här. null när ingen annan är med eller topplistan inte är hämtad. */
export function groupLine(others: Participant[], mine: boolean, started: boolean, today: string): { text: string; someone: boolean } | null {
  const { names, total } = doneToday(others, today);
  if (total === 0) return null;
  if (!started) return { text: `${total + 1} är med i gruppen`, someone: true };
  const who = mine ? ['Du', ...names] : names;
  const all = total + 1;
  if (who.length === 0) return { text: 'Ingen är klar i dag. Bli först.', someone: false };
  const text = who.length === all ? 'Alla är klara i dag'
    : !mine && total > 2 && names.length === total ? 'Alla andra är klara i dag'
    : who.length === 1 ? `${who[0]} är ${mine ? 'först ' : ''}klar i dag`
      : who.length === 2 ? `${who[0]} och ${who[1]} är klara i dag`
        : `${who[0]} och ${who.length - 1} till är klara i dag`;
  return { text: text.length > LONGEST ? `${who.length} av ${all} är klar${who.length === 1 ? '' : 'a'} i dag` : text, someone: true };
}

/** Namnen man går om i veckans topplista när raden ändras, den högst placerade först. */
export function overtaken(others: Participant[], before: Participant, after: Participant, today: string): string[] {
  const list = (mine: Participant) => new Map(rank([...others, mine], 'Poäng', isoWeek(today).id).map((r) => [r.row.id, r.place]));
  const was = list(before);
  const is = list(after);
  return others.filter((o) => was.get(o.id)! < was.get(before.id)! && is.get(o.id)! > is.get(after.id)!)
    .sort((a, b) => was.get(a.id)! - was.get(b.id)!).map((o) => o.name);
}

/** Passet ger en valör som inte redan har visats. */
function givesMedal(before: AppData, after: AppData, today: string): boolean {
  const known = [...before.seenMedals, ...earnedMedals(computeStats(before, today))];
  return earnedMedals(computeStats(after, today)).some((id) => !known.includes(id));
}

/** Längre namn än så byts mot ett antal, så att texten får plats på en rad. */
const ONE_LINE = 40;
/**
 * Det dagens pass skulle ge just nu, innan det är gjort. null när det inte finns något särskilt att säga.
 * was och is är den egna raden utan och med passet.
 */
export function reward(before: AppData, after: AppData, today: string, others: Participant[], was: Participant, is: Participant): { text: string; medal: boolean } | null {
  const at = (mine: Participant) => rank([...others, mine], 'Poäng', isoWeek(today).id).find((r) => r.row === mine)!;
  const [from, to] = [at(was), at(is)];
  // Den som saknar poäng har ingen plats än.
  if (others.length > 0 && to.place === 1 && (from.place > 1 || from.value === 0)) return { text: 'Nu kan du ta första platsen.', medal: false };
  const passed = overtaken(others, was, is, today);
  if (passed.length > 0) {
    const names = `Nu kan du gå om ${passed.join(' och ')}.`;
    return { text: passed.length < 3 && names.length <= ONE_LINE ? names : `Nu kan du gå om ${passed.length === 1 ? 'en person' : `${passed.length} personer`}.`, medal: false };
  }
  return givesMedal(before, after, today) ? { text: 'Nu kan du få en ny utmärkelse.', medal: true } : null;
}

/** Utmärkelserna som är på väg mot nästa valör, den som är närmast först. share är andelen av vägen dit. */
export function nearest(stats: Stats) {
  return MEDALS.flatMap((medal) => {
    const level = levelOf(medal, stats);
    const next = medal.levels[level];
    const from = medal.levels[level - 1] ?? 0;
    const value = medal.value(stats);
    return next ? [{ medal, level, next, value, left: next - value, share: (value - from) / (next - from) }] : [];
  }).filter((m) => m.share > 0).sort((a, b) => b.share - a.share);
}

/** Så nära ska nästa valör vara för att nämnas efter ett pass. */
const CLOSE = 3;
/**
 * En rad om det som passet ger, det roligaste först. before och after är uppgifterna utan och med passet.
 * rows är de andras rader, tom när topplistan inte är hämtad.
 */
export function passLine(before: AppData, after: AppData, date: string, today: string, passed: string[], others: Participant[]): string {
  if (givesMedal(before, after, today)) return 'Du får en ny utmärkelse när du sparar.';
  if (passed.length > 0) return `Du går om ${passed.length === 1 ? passed[0] : passed.length === 2 ? passed.join(' och ') : `${passed.length} personer`} i veckans topplista.`;
  if (rescued(before, after, today)) return 'Din streak är räddad.';
  const { names, total } = doneToday(others, today);
  if (date === today && total > 0 && names.length === 0) return 'Du är först klar i dag.';
  if (date === today && total > 0 && names.length === total) return 'Nu är alla klara i dag.';
  const close = nearest(computeStats(after, today)).filter((m) => ['pass', 'streak'].includes(m.medal.id) && m.left <= CLOSE).sort((a, b) => a.left - b.left)[0];
  if (close) {
    const what = close.medal.id === 'pass' ? 'pass' : close.left === 1 ? 'dag i rad' : 'dagar i rad';
    return `${close.left} ${what} till, så får du ${LEVELS[close.level].toLowerCase()}.`;
  }
  return date === today && total > 0 ? `${names.length + 1} av ${total + 1} är klara i dag.` : 'Bra jobbat.';
}

/** Ett pass som tas igen kan laga en bruten streak. Ger dagarna den får då, annars 0. Den nya dagen räknas inte som en räddning i sig. */
export function rescued(before: AppData, after: AppData, today: string): number {
  const { streak } = computeSeason(after, today);
  return streak >= 3 && streak > computeSeason(before, today).streak + 1 ? streak : 0;
}
