import { Info } from 'lucide-react';
import { INFO } from '../data/info';
import { showInfo } from './overlays';

export function InfoButton({ topic }: { topic: keyof typeof INFO }) {
  const [title, ...lines] = INFO[topic];
  return (
    <button type="button" aria-label={`Information om ${title}`} onClick={() => showInfo(title, lines)}
      className="-my-3 -mr-2 grid size-11 shrink-0 place-items-center text-muted">
      <Info size={17} strokeWidth={1.6} />
    </button>
  );
}
