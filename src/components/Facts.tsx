export type Fact = [value: string, label: string];

/** Tre korta fakta i rad, lika för pass och fystest. */
export function Facts({ items }: { items: Fact[] }) {
  return (
    <dl className="mt-3 grid grid-cols-[1.25fr_1fr_1fr] divide-x divide-line rounded-2xl bg-field py-2.5 text-center short:mt-2 short:py-2 tiny:py-1.5">
      {items.map(([value, label]) => (
        <div key={label} className="flex flex-col-reverse px-1">
          <dt className="text-[11px] whitespace-nowrap text-muted">{label}</dt>
          <dd className="text-[15px] font-bold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
