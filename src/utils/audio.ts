/*
 * Pip och tal. Talet är två svenska klipp i src/assets/rost, Kör och Vila, så att det
 * låter likadant på alla telefoner och aldrig läses med engelsk röst.
 */
const CLIPS: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../assets/rost/*.mp3', { eager: true, query: '?url', import: 'default' }))
    .map(([path, url]) => [path.split('/').pop()!.replace('.mp3', ''), url]),
);

let ctx: AudioContext | null = null;
const buffers = new Map<string, Promise<AudioBuffer | null>>();
let playing: AudioBufferSourceNode[] = [];
let turn = 0;

async function bytes(url: string): Promise<ArrayBuffer> {
  if (!url.startsWith('data:')) return (await fetch(url)).arrayBuffer();
  return Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer;
}

function clip(id: string): Promise<AudioBuffer | null> {
  let buffer = buffers.get(id);
  if (!buffer) {
    const audio = ctx!;
    buffer = CLIPS[id] ? bytes(CLIPS[id]).then((data) => audio.decodeAudioData(data)).catch(() => null) : Promise.resolve(null);
    buffers.set(id, buffer);
    // Ett klipp som inte gick att hämta provas igen nästa gång.
    void buffer.then((b) => b ?? buffers.delete(id));
  }
  return buffer;
}

/** Måste anropas från ett tryck för att iOS ska tillåta ljud. Läser också in klippen. */
export function unlockAudio() {
  try {
    // Ljudet spelas ovanpå egen musik. Safari har inställningen. På Android tar Web Audio aldrig över ljudet, till skillnad från <audio>.
    const session = (navigator as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'ambient';
    ctx ??= new AudioContext();
    void ctx.resume();
    Object.keys(CLIPS).forEach((id) => void clip(id));
  } catch {
    /* Ljud saknas: passet fungerar ändå. */
  }
}

/** Tydlig ton med jämn styrka och mjuk start och stopp, så att den hörs men inte knäpper. */
function tone(frequency: number, ms: number, delay = 0) {
  if (!ctx) return;
  if (ctx.state !== 'running') void ctx.resume();
  const at = ctx.currentTime + delay;
  const end = at + ms / 1000;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(0.7, at + 0.008);
  gain.gain.setValueAtTime(0.7, end - 0.03);
  gain.gain.linearRampToValueAtTime(0, end);
  gain.connect(ctx.destination);
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.value = frequency;
  osc.connect(gain);
  osc.start(at);
  osc.stop(end);
}

/** Tre korta pip räknar ner. Lång hög ton betyder start, lång låg ton betyder vila. Två snabba betyder byt sida. Fyra stigande betyder klart. */
export const signal = {
  count: () => tone(1000, 160),
  start: () => tone(1500, 450),
  rest: () => tone(600, 450),
  swap: () => { tone(1250, 130); tone(1250, 130, 0.2); },
  done: () => { tone(784, 150); tone(988, 150, 0.17); tone(1175, 150, 0.34); tone(1568, 520, 0.51); },
};

export function stopSpeech() {
  turn++;
  playing.forEach((source) => source.stop());
  playing = [];
}

/** Säger Kör eller Vila. Nytt tal avbryter det som pågår. */
export async function speak(id: 'kor' | 'vila', delay = 0) {
  if (!ctx) return;
  stopSpeech();
  const audio = ctx;
  const mine = turn;
  if (audio.state !== 'running') void audio.resume();
  const buffer = await clip(id);
  if (mine !== turn || !buffer) return;
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.connect(audio.destination);
  source.start(audio.currentTime + delay);
  playing.push(source);
}
