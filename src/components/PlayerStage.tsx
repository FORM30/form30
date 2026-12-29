/* Den gemensamma visningen i träningspasset och fystestet: banderoll, animation och stor klocka. */
import { ExerciseMedia } from './ExerciseMedia';
import { Sentences } from './Sentences';
import { SoundToggles } from './SoundToggles';

export type StageKind = 'warmup' | 'prep' | 'work' | 'rest' | 'cooldown';

/** veil är texten över animationen. Den är tydligast vid vila, svagare vid uppvärmning och nedräkning. */
const STYLE: Record<StageKind, { banner: string; fill: string; frame: string; tint: string; veil?: { text: string; layer: string; size: string } }> = {
  warmup: { banner: 'UPPVÄRMNING', fill: 'bg-sky-600', frame: 'border-sky-600', tint: 'bg-sky-600/10',
    veil: { text: 'VÄRM UPP', layer: 'bg-sky-600/8 text-sky-600/45', size: 'text-[clamp(44px,15vw,84px)] lying:text-[17cqw]' } },
  prep: { banner: 'NEDRÄKNING', fill: 'bg-orange-500', frame: 'border-orange-500', tint: 'bg-orange-500/10',
    veil: { text: 'REDO', layer: 'bg-orange-500/8 text-orange-500/45', size: 'text-[clamp(56px,min(29vw,15dvh),160px)] lying:text-[32cqw]' } },
  work: { banner: 'ARBETE · KÖR!', fill: 'bg-green-600', frame: 'border-green-600', tint: 'bg-green-600/10' },
  rest: { banner: 'VILA · ÅTERHÄMTNING', fill: 'bg-red-600', frame: 'border-red-600', tint: 'bg-red-600/10',
    veil: { text: 'VILA', layer: 'bg-red-600/20 text-red-600/75', size: 'text-[clamp(56px,min(30vw,15dvh),168px)] lying:text-[34cqw]' } },
  cooldown: { banner: 'NEDVARVNING', fill: 'bg-sky-600', frame: 'border-sky-600', tint: 'bg-sky-600/10',
    veil: { text: 'VARVA NED', layer: 'bg-sky-600/8 text-sky-600/45', size: 'text-[clamp(40px,13.2vw,74px)] lying:text-[15cqw]' } },
};

/** Fystestet: man räknar själv. */
const COUNT = { text: 'RÄKNA', layer: 'bg-green-600/8 text-green-700/60 dark:text-green-400/65', size: 'text-[clamp(56px,min(22.5vw,15dvh),124px)] lying:text-[25cqw]' };
const SWAP = { text: 'BYT SIDA', layer: 'bg-green-600/15 text-green-700/75 dark:text-green-400/80', size: 'text-[clamp(44px,15.5vw,86px)] lying:text-[17.5cqw]' };

/** Täcker hela skärmen. Innehållet är högst 488 px brett. */
export const shell = 'safe-top safe-bottom app-height fixed inset-x-0 top-0 z-40 flex flex-col bg-bg px-[max(16px,calc(50%-244px))]';

/** Överst i spelaren: passets namn och, stort, var i passet man är. Raderna får plats bredvid tal och pip även på smala skärmar. */
export function StageHeader({ name, place }: { name: string; place: string[] }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="min-w-0 text-[clamp(18px,5.6vw,24px)] leading-[1.14] font-extrabold whitespace-nowrap tabular-nums tiny:text-lg tiny:leading-[19px] lying:text-lg lying:leading-[19px]">
        <p className="truncate pb-0.5 text-xs leading-[14px] font-semibold text-muted tiny:pb-0 lying:pb-0">{name}</p>
        {place.map((line) => <p key={line}>{line}</p>)}
      </div>
      <SoundToggles />
    </div>
  );
}

interface Props {
  kind: StageKind;
  exercise: string;
  name: string;
  /** Falskt vid paus. Då stannar animationen och banderollen säger det. */
  playing: boolean;
  /** Det som visas på klockan. Tomt när ingen tid mäts. */
  time?: string;
  /** Sekunder kvar vid nedräkning. De tre sista betonas. */
  left?: number;
  /** 0–1, eller tomt när tiden är obegränsad. */
  progress?: number;
  note?: string;
  /** Egen text i banderollen. */
  banner?: string;
  /** Vad man ska göra, under namnet. */
  task?: string;
  /** Visar RÄKNA över animationen. */
  count?: boolean;
  /** Lugnt pass för återhämtning. */
  calm?: boolean;
  /** Visar BYT SIDA över animationen. */
  swap?: boolean;
  /** Byte mellan vanlig och lättare variant. */
  easier?: { on: boolean; toggle(): void };
}

export function PlayerStage({ kind, exercise, name, playing, time, left, progress, note, banner, task, count, calm, swap, easier }: Props) {
  const style = STYLE[kind];
  const veil = swap ? SWAP : count ? COUNT : style.veil;
  const resting = kind === 'rest';
  const last = left !== undefined && left <= 3 && playing;
  return (
    <>
      <p className={`${playing ? style.fill : 'bg-zinc-600'} rounded-2xl py-2.5 text-center text-xl font-extrabold tracking-wide text-white`}>
        {!playing ? 'PAUSAT' : calm && kind === 'work' ? 'LUGNT TEMPO' : banner ?? style.banner}
      </p>

      <div className={`${style.frame} player-media relative min-h-0 flex-1 overflow-hidden rounded-3xl border-[3px] bg-card`}>
        <ExerciseMedia id={exercise} playing={playing} rate={resting ? 0.4 : 1} />
        {veil && (
          <div aria-hidden className={`${veil.layer} absolute inset-0 grid place-items-center`}>
            <p className={`${veil.size} leading-none font-black tracking-tight whitespace-nowrap`}>{veil.text}</p>
          </div>
        )}
        {easier && (
          <button onClick={easier.toggle} className="absolute right-1 bottom-1 grid h-11 place-items-center px-1">
            <span className="rounded-full border border-line bg-card px-3 py-1.5 text-xs font-semibold">{easier.on ? 'Vanlig variant' : 'Lättare variant'}</span>
          </button>
        )}
      </div>

      <div className={`${style.frame} ${style.tint} player-clock rounded-3xl border-[3px] px-4 py-3 text-center short:py-2 lying:justify-center`}>
        {resting && <p className="text-xs font-bold tracking-[0.18em] text-red-600 dark:text-red-400">NÄSTA ÖVNING</p>}
        <p className="text-2xl leading-tight font-extrabold short:text-xl">{name}</p>
        {task && <p className="mt-0.5 text-lg leading-snug font-semibold short:text-base tiny:hidden">{task}</p>}
        {kind === 'prep' && <p className="mt-1 text-xs font-bold tracking-[0.18em] text-accent-text dark:text-orange-400">STARTAR OM</p>}
        {time !== undefined && (
          <p key={last ? left : 'steady'} role="timer"
            className={`player-time ${time.length > 3 ? 'text-[clamp(64px,min(26vw,17dvh),128px)]' : 'player-seconds text-[clamp(72px,min(34vw,17dvh),168px)]'} leading-none font-extrabold tabular-nums ${last ? 'tick' : ''}`}>
            <span>{time}</span>
          </p>
        )}
        {note && <p className="player-note mt-1 text-sm text-muted"><Sentences text={note} /></p>}
        {progress !== undefined && (
          <div className="mt-2 h-3.5 overflow-hidden rounded-full bg-ink/10">
            <div className={`${style.fill} h-full`} style={{ width: `${Math.min(1, progress) * 100}%` }} />
          </div>
        )}
      </div>
    </>
  );
}
