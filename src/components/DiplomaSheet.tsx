import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { useAppData } from '../state/store';
import { diplomaData } from '../logic/diploma';
import { drawDiploma } from '../utils/diploma';
import { saveFile } from '../utils/download';
import { showMessage } from './overlays';
import { Sheet } from './Sheet';

export function DiplomaSheet({ season, onClose }: { season: number; onClose(): void }) {
  const data = useAppData();
  const [withTests, setWithTests] = useState(true);
  const diploma = useMemo(() => diplomaData(data, season), [data, season]);
  const canvas = useMemo(() => drawDiploma(data.name, diploma, withTests), [data.name, diploma, withTests]);
  const image = useMemo(() => canvas.toDataURL('image/png'), [canvas]);

  const save = () => canvas.toBlob(async (blob) => {
    if (!blob || !(await saveFile(`fysstark-diplom-sasong-${season}.png`, blob, { share: true }))) showMessage('Diplomet sparades inte.');
  }, 'image/png');

  return (
    <Sheet title={`Diplom · Säsong ${season}`} onClose={onClose}>
      <img src={image} alt={`Diplom för Säsong ${season}: ${diploma.state.points} poäng och ${diploma.state.passes} genomförda pass`}
        className="w-full rounded-3xl border border-line" />
      {diploma.tests && (
        <button role="switch" aria-checked={withTests} onClick={() => setWithTests(!withTests)}
          className="card mt-3 flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Visa fystestet</span>
            <span className="block text-xs text-muted">Stäng av om du vill dela diplomet utan resultat.</span>
          </span>
          <span aria-hidden className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 ${withTests ? 'justify-end bg-accent' : 'justify-start bg-ink/20'}`}>
            <span className="size-5 rounded-full bg-white" />
          </span>
        </button>
      )}
      <button onClick={save} className="mt-3 flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent font-semibold text-white">
        <Download size={18} strokeWidth={1.75} /> Spara diplom (PNG)
      </button>
    </Sheet>
  );
}
