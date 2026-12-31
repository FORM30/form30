import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { Facts, type Fact } from './Facts';
import { together } from '../utils/text';
import { InfoButton } from './InfoButton';

/** Dagens pass eller fystest är genomfört, eller alla dagens poäng är samlade. */
export const Done = ({ children = 'Genomfört' }: { children?: ReactNode }) => (
  <p className="flex shrink-0 items-center gap-1 rounded-full bg-green-700 py-1 pr-3 pl-2.5 text-sm leading-5 font-bold text-white tabular-nums">
    <Check size={16} strokeWidth={2.75} /> <span>{children}</span>
  </p>
);

/** Kortet för en dags pass eller fystest. Samma under Träna och Schema. */
export function Frame({ eyebrow, done, status, topic, line, title, text, hook, facts, next, children }: {
  eyebrow: string; done?: boolean; status?: string; topic?: 'pass' | 'test'; title: string; text?: string; facts?: Fact[]; children: ReactNode;
  /** De 30 länkarna. hook: det som passet skulle ge. next: det som väntar i morgon, i stället för faktarutan. */
  line?: ReactNode; hook?: ReactNode; next?: ReactNode;
}) {
  return (
    <section className="card p-5 snug:p-4.5 short:p-4 tiny:p-3.5">
      <div className="flex h-6 items-center justify-between">
        <p className="text-sm font-bold text-accent-text">{eyebrow}</p>
        <div className="flex items-center gap-2">
          {done ? <Done /> : status && <p className="rounded-full bg-field px-2.5 py-1 text-xs font-semibold">{status}</p>}
          {topic && <InfoButton topic={topic} />}
        </div>
      </div>
      {line}
      <h1 className="mt-2 text-[26px] leading-tight font-extrabold tracking-tight short:mt-1 short:text-[22px]">{title}</h1>
      {/* På de lägsta skärmarna får raden inte plats under Träna utan rullning. */}
      {text && <p className={`mt-1 text-[13px] text-muted ${line && facts ? '[@media(max-height:630px)]:hidden' : ''}`}>{together(text)}</p>}
      {hook}
      {next ?? (facts && <Facts items={facts} />)}
      <div className="mt-4 space-y-2 short:mt-3">{children}</div>
    </section>
  );
}
