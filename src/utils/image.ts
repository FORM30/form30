/** Krymper en bild till en lätt JPEG. En skärmbild blir läsbar men bara några hundra kB. */
const LONGEST = 1600;
const MAX_CHARS = 800_000;

export async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    let scale = Math.min(1, LONGEST / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    for (let quality = 0.82; ; quality -= 0.12) {
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL('image/jpeg', quality);
      if (data.length <= MAX_CHARS || quality < 0.4) return data;
      scale *= 0.85;
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}
