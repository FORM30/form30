import type { AppData } from '../types';
import type { SeasonState } from '../logic/scoring';
import { calendarDates, formatDate, formatMonth, periodTitle } from '../logic/date';
import { PROGRAM_DAYS } from '../logic/program';

/** Månadsrapport som PNG. Fystestets resultat tas inte med, eftersom bilden kan delas. */
export function renderReport(data: AppData, season: SeasonState): Promise<Blob> {
  const W = 1080;
  const H = 1350;
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = canvas.getContext('2d')!;
  const font = (size: number, weight = 500) => `${weight} ${size}px -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;
  const text = (value: string, x: number, y: number, size: number, color: string, weight = 500, align: CanvasTextAlign = 'left') => {
    g.font = font(size, weight);
    g.fillStyle = color;
    g.textAlign = align;
    g.fillText(value, x, y);
  };
  const box = (x: number, y: number, w: number, h: number, r: number, color: string) => {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fillStyle = color;
    g.fill();
  };

  g.fillStyle = '#F5F4F1';
  g.fillRect(0, 0, W, H);
  text('Fysstark', 72, 130, 72, '#18181B', 800);
  text(`Månadsrapport · Säsong ${data.season}`, 72, 185, 32, '#6B6B73');
  /** Dagarna från och med personens startdag. */
  const own = season.days.filter((d) => !d.before);
  const period = `${formatDate((own[0] ?? season.days[0]).date)} – ${formatDate(season.days[29].date)}`;
  text(data.name ? `${data.name} · ${period}` : period, 72, 232, 32, '#6B6B73');

  const steps = season.days.reduce((sum, d) => sum + d.steps, 0);
  const stats: [string, string][] = [
    ['Totalpoäng', `${season.points.toLocaleString('sv-SE')} p`],
    ['Genomförda pass', `${season.passes} / ${own.length}`],
    ['Totalt antal steg', steps.toLocaleString('sv-SE')],
    ['Aktuell streak', `${season.streak} ${season.streak === 1 ? 'dag' : 'dagar'}`],
  ];
  stats.forEach(([label, value], i) => {
    const x = 72 + (i % 2) * 478;
    const y = 290 + Math.floor(i / 2) * 200;
    box(x, y, 458, 180, 28, '#FFFFFF');
    text(label, x + 36, y + 62, 30, '#6B6B73');
    text(value, x + 36, y + 134, 56, '#18181B', 800);
  });

  // Samma kalender som under Schema: hela veckor, måndag till söndag, med datum.
  box(72, 710, 936, 600, 36, '#18181B');
  const first = season.days[0].date;
  text(periodTitle(first, season.days[PROGRAM_DAYS - 1].date), 104, 762, 28, '#FFFFFF', 700);

  const tests = own.filter((d) => d.test).map((d) => d.day);
  const cells = calendarDates(first, PROGRAM_DAYS);
  const rows = cells.length / 7;
  const gap = 10;
  const width = (872 - 6 * gap) / 7;
  const height = (408 - (rows - 1) * gap) / rows;
  const column = (i: number) => 104 + (i % 7) * (width + gap);
  ['Mån', 'Tis', 'Ons', 'Tor', 'Fre', 'Lör', 'Sön'].forEach((name, i) =>
    text(name, column(i) + width / 2, 808, 22, '#A1A1AA', 600, 'center'));

  cells.forEach((date, i) => {
    const x = column(i);
    const y = 826 + Math.floor(i / 7) * (height + gap);
    const d = own.find((item) => item.date === date);
    let color = '#52525B';
    if (d) {
      const fill = d.done === 'test' ? '#F9572A' : d.done ? '#22C55E' : d.sick ? '#FBBF24' : '';
      color = d.done === 'test' ? '#FFFFFF' : fill ? '#18181B' : tests.includes(d.day) ? '#F9572A' : '#A1A1AA';
      if (fill) box(x, y, width, height, 16, fill);
      else if (tests.includes(d.day)) {
        g.beginPath();
        g.roundRect(x + 2, y + 2, width - 4, height - 4, 14);
        g.strokeStyle = '#F9572A';
        g.lineWidth = 4;
        g.stroke();
      } else box(x, y, width, height, 16, '#2E2E33');
    }
    const number = Number(date.slice(8));
    if (number === 1) text(formatMonth(date, { month: 'short' }), x + width / 2, y + 19, 17, color, 700, 'center');
    text(String(number), x + width / 2, y + height / 2 + (number === 1 ? 18 : 10), 28, color, 700, 'center');
  });

  const legend: [string, string, boolean?][] = [
    ['#22C55E', 'Genomfört'], ...(tests.length ? [['#F9572A', `Fystest (dag ${tests.join(', ')})`, true] as [string, string, boolean]] : []),
    ['#FBBF24', 'Sjukdag'],
  ];
  g.font = font(22);
  const widths = legend.map(([, label]) => 30 + g.measureText(label).width);
  const space = (872 - widths.reduce((a, b) => a + b, 0)) / (legend.length - 1);
  let x = 104;
  legend.forEach(([color, label, outline], i) => {
    if (outline) {
      g.beginPath();
      g.roundRect(x + 1.5, 1259.5, 15, 15, 4);
      g.strokeStyle = color;
      g.lineWidth = 3;
      g.stroke();
    } else box(x, 1258, 18, 18, 5, color);
    text(label, x + 30, 1275, 22, '#D4D4D8');
    x += widths[i] + space;
  });

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Kunde inte skapa bilden'))), 'image/png'));
}
