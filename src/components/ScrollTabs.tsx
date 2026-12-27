/* Horisontell flikrad med pilar och tonade kanter. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface Props<T extends string> {
  label: string;
  items: readonly T[];
  active: NoInfer<T>;
  onChange(item: NoInfer<T>): void;
}

export function ScrollTabs<T extends string>({ label, items, active, onChange }: Props<T>) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ overflow: false, left: false, right: false });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const left = el.scrollLeft > 2;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setEdges({ overflow: el.scrollWidth > el.clientWidth + 2, left, right });
  }, []);

  useEffect(() => {
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, [measure]);

  useEffect(() => {
    const el = ref.current;
    const chip = el?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (el && chip) el.scrollTo({ left: chip.offsetLeft - (el.clientWidth - chip.offsetWidth) / 2, behavior: 'smooth' });
  }, [active]);

  const index = items.indexOf(active);
  const step = (dir: -1 | 1) => {
    if (edges.overflow) ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.6, behavior: 'smooth' });
    else onChange(items[Math.min(items.length - 1, Math.max(0, index + dir))]);
  };
  const disabled = (dir: -1 | 1) =>
    edges.overflow ? !(dir < 0 ? edges.left : edges.right) : index === (dir < 0 ? 0 : items.length - 1);

  const mask = `linear-gradient(to right, transparent, #000 ${edges.left ? 28 : 0}px, #000 calc(100% - ${edges.right ? 28 : 0}px), transparent)`;
  const arrow = 'grid size-9 shrink-0 place-items-center rounded-full border border-line bg-card disabled:opacity-35';

  return (
    <div className="flex items-center gap-1.5">
      <button className={arrow} aria-label="Bläddra åt vänster" disabled={disabled(-1)} onClick={() => step(-1)}>
        <ChevronLeft size={18} strokeWidth={1.75} />
      </button>
      <div
        ref={ref}
        role="tablist"
        aria-label={label}
        onScroll={measure}
        className="no-scrollbar relative flex min-w-0 flex-1 gap-1.5 overflow-x-auto py-1"
        style={{ maskImage: mask, WebkitMaskImage: mask }}
      >
        {items.map((item) => (
          <button
            key={item}
            role="tab"
            aria-selected={item === active}
            onClick={() => onChange(item)}
            className={`h-10 shrink-0 rounded-full px-4 text-sm font-semibold whitespace-nowrap ${item === active ? 'bg-ink text-bg' : 'border border-line bg-card text-muted'}`}
          >
            {item}
          </button>
        ))}
      </div>
      <button className={arrow} aria-label="Bläddra åt höger" disabled={disabled(1)} onClick={() => step(1)}>
        <ChevronRight size={18} strokeWidth={1.75} />
      </button>
    </div>
  );
}
