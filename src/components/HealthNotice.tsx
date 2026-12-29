/* Visas en gång, före det första passet eller fystestet. */
export const HEALTH = [
  'Träna på din egen nivå och välj en lättare variant när du behöver.',
  'Avbryt om du får ont, blir yr eller mår illa. Ring 112 vid bröstsmärta eller svårt att andas.',
  'Fråga vården först om du är gravid, nyligen har fött barn eller har en sjukdom eller skada som påverkar träningen.',
  'Barn tränar tillsammans med en vuxen.',
];

export function HealthNotice({ onAccept, onClose }: { onAccept(): void; onClose(): void }) {
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-black/55 p-6">
      <div role="alertdialog" aria-modal="true" aria-label="Innan du börjar" className="card w-full max-w-sm p-5">
        <h2 className="text-lg font-bold">Innan du börjar</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm">{HEALTH.map((line) => <li key={line}>{line}</li>)}</ul>
        <button onClick={onAccept} className="mt-5 h-13 w-full rounded-2xl bg-accent font-semibold text-white">Jag förstår, starta</button>
        <button data-back onClick={onClose} className="mt-1 h-11 w-full text-sm font-semibold text-muted">Tillbaka</button>
      </div>
    </div>
  );
}
