/* Diplomet som PNG. Fystestet ritas bara när användaren själv har valt det. */
import type { DiplomaData } from '../logic/diploma';
import { formatMonth } from '../logic/date';
import { PROGRAM_DAYS } from '../logic/program';
import { LEVELS, levelOf, MEDALS, TONES } from '../data/medals';
import { MOMENTS, TEST_ORDER } from '../data/fitness';

const number = (n: number) => n.toLocaleString('sv-SE');

export function drawDiploma(name: string, { season, state, stats, tests }: DiplomaData, withTests: boolean): HTMLCanvasElement {
  const showTests = withTests && !!tests;
  const W = 1080;
  const H = showTests ? 1380 : 1010;
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = canvas.getContext('2d')!;
  const text = (value: string, x: number, y: number, size: number, color: string, weight = 500, align: CanvasTextAlign = 'center', maxWidth = 860) => {
    const font = (s: number) => `${weight} ${s}px -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;
    g.font = font(size);
    // Långa namn krymps i stället för att klippas.
    const width = g.measureText(value).width;
    if (width > maxWidth) g.font = font(Math.floor((size * maxWidth) / width));
    g.fillStyle = color;
    g.textAlign = align;
    g.fillText(value, x, y);
  };
  const box = (x: number, y: number, w: number, h: number, r: number, fill: string) => {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fillStyle = fill;
    g.fill();
  };

  g.fillStyle = '#F5F4F1';
  g.fillRect(0, 0, W, H);
  box(36, 36, W - 72, H - 72, 44, '#FFFFFF');
  g.beginPath();
  g.roundRect(54, 54, W - 108, H - 108, 32);
  g.strokeStyle = '#F9572A';
  g.lineWidth = 3;
  g.stroke();

  text('Fysstark', W / 2, 132, 34, '#F9572A', 800);
  text('Diplom', W / 2, 246, 104, '#18181B', 800);
  if (name) text(name, W / 2, 346, 60, '#18181B', 700);
  /** Dagarna från och med personens startdag. */
  const own = state.days.filter((d) => !d.before);
  text(`${state.passes} av ${own.length} pass genomförda · Säsong ${season}`, W / 2, name ? 402 : 330, 32, '#52525B');
  const date = (key: string) => formatMonth(key, { day: 'numeric', month: 'long', year: 'numeric' });
  text(`${date((own[0] ?? state.days[0]).date)} – ${date(state.days[PROGRAM_DAYS - 1].date)}`, W / 2, name ? 448 : 376, 28, '#6B6B73');

  const facts: [string, string][] = [
    [`${number(state.points)} p`, 'Totalpoäng'],
    [`${stats.bestStreak} ${stats.bestStreak === 1 ? 'dag' : 'dagar'}`, 'Längsta streak'],
    [number(stats.totalSteps), 'Steg totalt'],
  ];
  facts.forEach(([value, label], i) => {
    const x = 96 + i * 302;
    box(x, 494, 284, 142, 26, '#F5F4F1');
    text(value, x + 142, 562, 44, '#18181B', 800, 'center', 250);
    text(label, x + 142, 606, 25, '#6B6B73');
  });

  // Varje utmärkelse räknas i sin högsta valör.
  text('Utmärkelser', W / 2, 704, 30, '#18181B', 700);
  LEVELS.forEach((level, i) => {
    const count = MEDALS.filter((m) => levelOf(m, stats) === i + 1).length;
    const [fill, ring, ink] = TONES[i];
    const x = 219 + i * 214;
    g.globalAlpha = count ? 1 : 0.3;
    g.beginPath();
    g.arc(x, 790, 54, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = ring;
    g.lineWidth = 4;
    g.stroke();
    g.beginPath();
    g.arc(x, 790, 44, 0, Math.PI * 2);
    g.lineWidth = 2;
    g.stroke();
    text(String(count), x, 807, 48, ink, 800);
    g.globalAlpha = 1;
    text(level, x, 886, 26, '#6B6B73');
  });

  if (showTests) {
    box(96, 926, 888, 356, 26, '#F5F4F1');
    text('Fystest, första och sista', W / 2, 976, 30, '#18181B', 700);
    TEST_ORDER.forEach((i, place) => {
      const moment = MOMENTS[i];
      const x = place % 2 ? 564 : 132;
      const y = 1042 + Math.floor(place / 2) * 84;
      const [before, after] = [tests![0].values[i], tests![1].values[i]];
      const change = before ? Math.round(((after - before) / before) * 100) : null;
      text(moment.short, x, y, 25, '#6B6B73', 500, 'left');
      text(`${before} → ${after}${moment.unit === 's' ? ' s' : ''}`, x, y + 36, 32, '#18181B', 700, 'left');
      if (change !== null) {
        text(`${change > 0 ? '+' : change < 0 ? '−' : ''}${Math.abs(change)} %`, x + 384, y + 36, 32, change > 0 ? '#15803D' : '#52525B', 800, 'right');
      }
    });
  }
  return canvas;
}
