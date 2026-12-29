/* Slår ihop ändringar från två enheter utifrån den version de senast hade gemensamt. */
type Json = unknown;
const isObject = (v: Json): v is Record<string, Json> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function same(a: Json, b: Json): boolean {
  if (a === b) return true;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((v, i) => same(v, b[i]));
  if (!isObject(a) || !isObject(b)) return false;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => same(a[k], b[k]));
}

/** Poster känns igen på id eller säsong, annars på sitt värde. */
const keyOf = (v: Json): string => (isObject(v) ? String(v.id ?? v.season ?? JSON.stringify(v)) : JSON.stringify(v));
/** Ett pass eller ett fystest är en enda uppgift. Fälten hör ihop och blandas aldrig mellan två enheter. */
const isWhole = (v: Record<string, Json>): boolean => 'values' in v || ('at' in v && 'kind' in v);
const byKey = (list: Json): Map<string, Json> => new Map((Array.isArray(list) ? list : []).map((v) => [keyOf(v), v]));

/**
 * Det som bara har ändrats på ena sidan vinner. Har båda ändrat samma värde gäller den här enheten,
 * och en ändring går före en borttagning. undefined betyder att värdet saknas.
 */
export function merge(base: Json, mine: Json, theirs: Json): Json {
  if (same(mine, theirs) || same(base, theirs)) return mine;
  if (same(base, mine)) return theirs;
  if (Array.isArray(mine) && Array.isArray(theirs)) {
    const [b, m, t] = [byKey(base), byKey(mine), byKey(theirs)];
    return [...new Set([...t.keys(), ...m.keys()])]
      .map((k) => merge(b.get(k), m.get(k), t.get(k))).filter((v) => v !== undefined);
  }
  if (isObject(mine) && isObject(theirs)) {
    if (isWhole(mine)) return mine;
    const b = isObject(base) ? base : {};
    return Object.fromEntries([...new Set([...Object.keys(theirs), ...Object.keys(mine)])]
      .map((k) => [k, merge(b[k], mine[k], theirs[k])]).filter(([, v]) => v !== undefined));
  }
  return mine === undefined ? theirs : mine;
}
