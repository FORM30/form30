/* Genvägarna när man håller inne ikonen på Android. De öppnar appen med ett av namnen i adressen och står i public/manifest.webmanifest. */
const NAMES = ['pass', 'steg', 'topplista'] as const;
export type Launch = (typeof NAMES)[number];

export const readLaunch = (search: string): Launch | null => NAMES.find((name) => new URLSearchParams(search).has(name)) ?? null;

export const launch = typeof location === 'undefined' ? null : readLaunch(location.search);
// Adressen städas, så att en omladdning öppnar appen som vanligt.
if (launch) history.replaceState(history.state, '', location.pathname);
