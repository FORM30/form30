/*
 * Utbytbar mediakomponent. Källan per övning anges i src/config/media.ts.
 * Saknas media, eller går den inte att läsa in, visas den ritade animationen.
 */
import { useEffect, useRef, useState } from 'react';
import type { AnimationItem } from 'lottie-web';
import { Dumbbell, Footprints, HeartPulse, Target } from 'lucide-react';
import { EXERCISE_MEDIA, type MediaSource } from '../config/media';
import { BY_ID } from '../data/exercises';
import { FigureAnimation } from './FigureAnimation';

export const CATEGORY_ICON = { Puls: HeartPulse, Ben: Footprints, Överkropp: Dumbbell, Bål: Target };

interface PlayProps {
  playing: boolean;
  rate: number;
}

interface SourceProps extends PlayProps {
  source: MediaSource;
  label: string;
  onError(): void;
}

export function ExerciseMedia({ id, playing, rate = 1 }: { id: string; playing: boolean; rate?: number }) {
  const exercise = BY_ID[id];
  const source = EXERCISE_MEDIA[id];
  const [failed, setFailed] = useState('');
  if (!source || failed === source.src) return <FigureAnimation id={id} playing={playing} rate={rate} />;
  const props = { source, playing, rate, label: exercise.name, onError: () => setFailed(source.src) };
  if (source.type === 'video') return <Video key={source.src} {...props} />;
  if (source.type === 'gif') return <Gif key={source.src} {...props} />;
  return <Lottie key={source.src} {...props} />;
}

function Video({ source, playing, rate, label, onError }: SourceProps) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current!;
    video.defaultPlaybackRate = rate;
    video.playbackRate = rate;
    if (playing) void video.play().catch(() => {});
    else video.pause();
  }, [playing, rate]);
  return (
    <video ref={ref} src={source.src} poster={source.poster} muted loop playsInline preload="auto"
      aria-label={label} onError={onError} className="h-full w-full object-contain" />
  );
}

/** En pausad GIF visas som stillbild: angiven poster eller första bildrutan. */
function Gif({ source, playing, label, onError }: SourceProps) {
  const img = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const el = img.current;
    const target = canvas.current;
    if (playing || source.poster || !loaded || !el || !target) return;
    target.width = el.naturalWidth;
    target.height = el.naturalHeight;
    target.getContext('2d')?.drawImage(el, 0, 0);
  }, [playing, loaded, source.poster]);
  return (
    <div className="relative h-full w-full">
      <img ref={img} src={!playing && source.poster ? source.poster : source.src} alt={label}
        onLoad={() => setLoaded(true)} onError={onError}
        className={`h-full w-full object-contain ${!playing && !source.poster ? 'invisible' : ''}`} />
      {!playing && !source.poster && <canvas ref={canvas} className="absolute inset-0 h-full w-full object-contain" />}
    </div>
  );
}

function Lottie({ source, playing, rate, label, onError }: SourceProps) {
  const host = useRef<HTMLDivElement>(null);
  const [animation, setAnimation] = useState<AnimationItem | null>(null);
  useEffect(() => {
    let item: AnimationItem | null = null;
    let cancelled = false;
    import('lottie-web/build/player/lottie_light')
      .then(({ default: lottie }) => {
        if (cancelled || !host.current) return;
        item = lottie.loadAnimation({ container: host.current, renderer: 'svg', loop: true, autoplay: false, path: source.src });
        item.addEventListener('data_failed', onError);
        setAnimation(item);
      })
      .catch(onError);
    return () => {
      cancelled = true;
      item?.destroy();
    };
  }, [source.src]);
  useEffect(() => {
    animation?.setSpeed(rate);
    if (playing) animation?.play();
    else animation?.pause();
  }, [animation, playing, rate]);
  return <div ref={host} role="img" aria-label={label} className="h-full w-full" />;
}
