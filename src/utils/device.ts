/* Vad feedbacken behöver veta om enheten. Läses av automatiskt och visas för den som skickar. */
import { isAndroid, isApple } from './platform';

export const DEVICES = ['Apple', 'Android', 'Dator'] as const;
export type Device = (typeof DEVICES)[number];
export const thisDevice: Device = isApple ? 'Apple' : isAndroid ? 'Android' : 'Dator';

/** Uppgifter som Chrome och Samsung Internet lämnar ut på begäran. Safari och Firefox saknar dem. */
export interface Hints {
  platform?: string;
  platformVersion?: string;
  model?: string;
  fullVersionList?: { brand: string; version: string }[];
}

/** System, modell och webbläsare, till exempel Android 16, Pixel 9 och Chrome 143. */
export function describe(agent: string, hints: Hints = {}, newApple = false): string[] {
  const major = (version = '') => version.split('.')[0];
  const listed = hints.fullVersionList?.find((b) => !/not.*brand|chromium/i.test(b.brand));
  const [, name, version] = /(Firefox|SamsungBrowser|EdgA?|CriOS|Chrome)\/(\d+)/.exec(agent) ?? [];
  const browser = listed ? `${listed.brand.replace('Google ', '')} ${major(listed.version)}`
    : name && `${name === 'SamsungBrowser' ? 'Samsung Internet' : name === 'CriOS' ? 'Chrome' : name.startsWith('Edg') ? 'Edge' : name} ${version}`;

  const phone = /iPhone|iPad|iPod/.exec(agent)?.[0];
  if (phone || (isApple && /Macintosh/.test(agent))) {
    // Från iOS 26 står systemet kvar på 18 i Safari. Den riktiga versionen är Safaris egen, som saknas på hemskärmen.
    const safari = /Version\/(\d+(?:\.\d+)?)/.exec(agent)?.[1];
    const system = /OS (\d+)_(\d+)/.exec(agent);
    const ios = safari ?? (system?.[1] === '18' && newApple ? '26 eller senare' : system ? `${system[1]}.${system[2]}` : '');
    return [phone ?? 'iPad', `iOS ${ios}`.trim(), browser ?? ''].filter(Boolean);
  }
  if (isAndroid || /Android/.test(agent)) {
    // "Android 10; K" är en utfyllnad som Chrome skickar i stället för de riktiga värdena.
    const [, old, model] = /Android (\d+)[^;)]*; ([^;)]+)/.exec(agent) ?? [];
    const real = !!model && model !== 'K';
    return [`Android ${major(hints.platformVersion) || (real ? old : '')}`.trim(), hints.model || (real && model !== 'Mobile' ? model.replace(/ Build.*/, '') : ''), browser ?? ''].filter(Boolean);
  }
  return [hints.platform || (/Windows/.test(agent) ? 'Windows' : /Macintosh/.test(agent) ? 'macOS' : 'Dator'), browser ?? (/Safari/.test(agent) ? 'Safari' : '')].filter(Boolean);
}

export async function readDevice(): Promise<string[]> {
  const source = (navigator as { userAgentData?: { getHighEntropyValues(names: string[]): Promise<Hints> } }).userAgentData;
  const hints = await source?.getHighEntropyValues(['platformVersion', 'model', 'fullVersionList']).catch(() => undefined);
  return describe(navigator.userAgent, hints, CSS.supports('anchor-name', '--a'));
}
