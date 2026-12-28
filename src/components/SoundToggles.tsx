/* Uppvärmning, tal och pip stängs av var för sig. Valen sparas. */
import { Bell, BellOff, Volume2, VolumeX, Zap, ZapOff } from 'lucide-react';
import { actions, useAppData } from '../state/store';
import { signal, speak, stopSpeech, unlockAudio } from '../utils/audio';
import { isApple } from '../utils/platform';

/** I spelaren: små knappar i sidhuvudet. */
export function SoundToggles() {
  const { voice, beeps } = useAppData();
  const toggleVoice = () => {
    actions.setVoice(!voice);
    if (voice) stopSpeech();
  };
  const items = [
    { label: 'Tal', on: voice, Icon: voice ? Volume2 : VolumeX, toggle: toggleVoice },
    { label: 'Pip', on: beeps, Icon: beeps ? Bell : BellOff, toggle: () => actions.setBeeps(!beeps) },
  ];
  return (
    <div className="flex shrink-0 gap-1.5">
      {items.map(({ label, on, Icon, toggle }) => (
        <button key={label} onClick={toggle} role="switch" aria-checked={on} aria-label={label === 'Tal' ? 'Tal under passet' : 'Pip från klockan'}
          className={`card flex h-11 items-center justify-center gap-1 px-2.5 text-[13px] font-semibold whitespace-nowrap ${on ? '' : 'text-muted'}`}>
          <Icon size={17} strokeWidth={1.75} /> {label}<span className="max-[359px]:hidden lying:max-[800px]:hidden"> {on ? 'på' : 'av'}</span>
        </button>
      ))}
    </div>
  );
}

/** Under startknappen i översikten. Tal och pip spelar ett kort prov när de slås på. */
export function StartOptions({ warmupChoice }: { warmupChoice: boolean }) {
  const { warmup, voice, beeps } = useAppData();
  const items = [
    { label: 'Uppvärmning', on: warmup, Icon: warmup ? Zap : ZapOff, toggle: () => actions.setWarmup(!warmup) },
    { label: 'Tal', on: voice, Icon: voice ? Volume2 : VolumeX, toggle: () => {
      actions.setVoice(!voice);
      if (voice) stopSpeech();
      else { unlockAudio(); void speak('kor'); }
    } },
    { label: 'Pip', on: beeps, Icon: beeps ? Bell : BellOff, toggle: () => {
      actions.setBeeps(!beeps);
      if (!beeps) { unlockAudio(); signal.count(); }
    } },
  ];
  return (
    <>
      <div className={`grid gap-2 ${warmupChoice ? 'grid-cols-[1.35fr_1fr_1fr]' : 'grid-cols-2'}`}>
        {items.slice(warmupChoice ? 0 : 1).map(({ label, on, Icon, toggle }) => (
          <button key={label} role="switch" aria-checked={on} aria-label={label} onClick={toggle}
            className={`flex h-16 flex-col items-center justify-center gap-1 rounded-2xl border text-xs font-semibold ${on ? 'border-accent bg-accent/8' : 'border-line bg-card text-muted'}`}>
            <Icon size={18} strokeWidth={1.75} className={on ? 'text-accent' : ''} />
            <span className="whitespace-nowrap">{label} {on ? 'på' : 'av'}</span>
          </button>
        ))}
      </div>
      {/* På iPhone tystas ljud från webbappar av ljudlöst läge. Det går inte att läsa av härifrån. */}
      {isApple && (voice || beeps) && <p className="mt-2 text-center text-xs text-muted">Hörs inget? Slå av ljudlöst läge på telefonen.</p>}
    </>
  );
}
