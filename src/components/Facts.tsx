export type Fact = [value: string, label: string];

/** Korta fakta i rad, oftast tre, lika för pass och fystest. card: när raden ligger direkt på bakgrunden. */
export function Facts({ items, card }: { items: Fact[]; card?: boolean }) {
  return (
    <dl className={`mt-3 grid ${items.length === 3 ? 'grid-cols-[1.25fr_1fr_1fr]' : 'auto-cols-fr grid-flow-col'} divide-x divide-line rounded-2xl py-2.5 text-center short:mt-2 short:py-2 tiny:py-1.5 ${card ? 'border border-line bg-card' : 'bg-field'}`}>
      {items.map(([value, label]) => (
        <div key={label} className="flex flex-col-reverse px-1">
          <dt className="text-[11px] whitespace-nowrap text-muted">{label}</dt>
          <dd className="text-[15px] font-bold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
