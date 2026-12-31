/* Vem som använder appen och hur ofta, de senaste sju dagarna. Bara för den som ansvarar för gruppen. */
import { useEffect, useState } from 'react';
import { todayKey } from '../logic/date';
import { groupUsage, moment, times, weekUsage, type Usage } from '../logic/usage';
import { listUsage } from '../sync/members';
import { FullName } from './FullName';
import { Sheet } from './Sheet';

/** Från den här dagen täcker räkningen hela veckan. */
const COUNTED_WEEK = '2027-01-04';

export function UsageSheet({ onClose }: { onClose(): void }) {
  const [people, setPeople] = useState<Usage[] | null>(null);
  const [failed, setFailed] = useState(false);
  const today = todayKey();
  useEffect(() => void listUsage().then(setPeople, () => setFailed(true)), []);

  const group = groupUsage(people ?? [], today);
  return (
    <Sheet title="Användning" onClose={onClose}>
      {!people && <p className="card p-4 text-sm text-muted">{failed ? 'Användningen kunde inte hämtas. Kontrollera uppkopplingen och försök igen.' : 'Hämtar'}</p>}
      {people && (
        <>
          <section className="card grid grid-cols-2 divide-x divide-line py-4 text-center">
            {([['I dag', group.today], ['Senaste 7 dagarna', group.week]] as const).map(([label, count]) => (
              <div key={label}>
                <p className="text-2xl font-extrabold tabular-nums">{count} <span className="text-sm font-semibold text-muted">av {people.length}</span></p>
                <p className="mt-0.5 text-xs text-muted">{label}</p>
              </div>
            ))}
          </section>
          <ul className="card mt-3 divide-y divide-line">
            {people.map((person) => {
              const { days, visits, dots } = weekUsage(person, today);
              return (
                <li key={person.username} className="flex min-h-16 items-center gap-3 px-4 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{person.name}</span>
                    <FullName of={person} />
                    <span className="block text-xs text-muted">Senast {moment(person.last_at, today)}</span>
                    {days > 0 && <span className="block text-xs text-muted">{times(visits)} på {days} {days === 1 ? 'dag' : 'dagar'}</span>}
                  </span>
                  <span aria-hidden className="flex shrink-0 gap-1">
                    {dots.map((used, i) => <span key={i} className={`size-2 rounded-full ${used ? 'bg-accent' : 'bg-ink/15'}`} />)}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 px-1 text-xs text-muted">
            Visar när appen har öppnats, inte om något pass är gjort. Antalet gånger och prickarna gäller de senaste 7 dagarna. {today < COUNTED_WEEK && 'Räkningen började 29 december. '}En ny gång räknas efter en halvtimmes uppehåll. Bara du ser det här.
          </p>
        </>
      )}
    </Sheet>
  );
}
