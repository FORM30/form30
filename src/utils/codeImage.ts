/* Återställningskoden som PNG. Ritas i telefonen och skickas aldrig någonstans. */
export function drawCode(user: string, code: string): HTMLCanvasElement {
  const [W, H] = [1080, 1080];
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = canvas.getContext('2d')!;
  const sans = '-apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
  const text = (value: string, y: number, size: number, color: string, weight = 500, family = sans) => {
    const font = (s: number) => `${weight} ${s}px ${family}`;
    g.font = font(size);
    const width = g.measureText(value).width;
    if (width > 860) g.font = font(Math.floor((size * 860) / width));
    g.fillStyle = color;
    g.textAlign = 'center';
    g.fillText(value, W / 2, y);
  };
  const box = (x: number, y: number, w: number, h: number, r: number, fill: string) => {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fillStyle = fill;
    g.fill();
  };
  g.fillStyle = '#F5F4F1';
  g.fillRect(0, 0, W, H);
  box(48, 48, W - 96, H - 96, 48, '#FFFFFF');
  text('Fysstark', 170, 44, '#F9572A', 800);
  text('Återställningskod', 270, 76, '#18181B', 800);
  text(`Konto: ${user}`, 336, 38, '#52525B');
  // Två rader, så att koden går att läsa av även i en liten bild.
  box(96, 396, W - 192, 300, 36, '#F2F0EC');
  const parts = code.split('-');
  const mono = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Roboto Mono", monospace';
  text(parts.slice(0, 2).join('-'), 520, 96, '#18181B', 700, mono);
  text(parts.slice(2).join('-'), 636, 96, '#18181B', 700, mono);
  text('Behövs bara om du glömmer lösenordet.', 786, 36, '#18181B', 600);
  text('Öppna appen och välj Jag har redan ett konto,', 842, 34, '#52525B');
  text('Glömt lösenordet?', 888, 34, '#52525B');
  text('Dela inte bilden med någon.', 960, 34, '#C93A0A', 600);
  return canvas;
}
