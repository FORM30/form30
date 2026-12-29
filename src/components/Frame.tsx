import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { Facts, type Fact } from './Facts';
import { together } from '../utils/text';
import { InfoButton } from './InfoButton';

/** Dagens pass eller fystest är genomfört. */
export const Done = () => (
  <p className="flex shrink-0 items-center gap-1 rounded-full bg-green-700 py-1 pr-3 pl-2.5 text-sm leading-5 font-bold text-white">
    <Check size={16} strokeWidth={2.75} /> Genomfört
  </p>
);

/** Kortet för en dags pass eller fystest. Samma under Träna och Schema. */
export function Frame({ eyebrow, done, status, topic, title, text, facts, children }: {
  eyebrow: string; done?: boolean; status?: string; topic?: 'pass' | 'test'; title: string; text?: string; facts?: Fact[]; children: ReactNode;
}) {
  return (
    <section className="card p-5 short:p-4 tiny:p-3.5">
      <div className="flex h-6 items-center justify-between">
        <p className="text-sm font-bold text-accent-text">{eyebrow}</p>
        <div className="flex items-center gap-2">
          {done ? <Done /> : status && <p className="rounded-full bg-field px-2.5 py-1 text-xs font-semibold">{status}</p>}
          {topic && <InfoButton topic={topic} />}
        </div>
      </div>
      <h1 className="mt-2 text-[26px] leading-tight font-extrabold tracking-tight short:mt-1 short:text-[22px]">{title}</h1>
      {/* På de lägsta skärmarna får raden inte plats tillsammans med faktarutan. */}
      {text && <p className={`mt-1 text-[13px] text-muted ${facts ? 'tiny:hidden' : ''}`}>{together(text)}</p>}
      {facts && <Facts items={facts} />}
      <div className="mt-4 space-y-2 short:mt-3">{children}</div>
    </section>
  );
}
