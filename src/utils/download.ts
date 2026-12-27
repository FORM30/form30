interface Downloads {
  save(file: { filename: string; data: Blob }): Promise<unknown>;
}

/** Sparar en fil på enheten. Returnerar false om det inte gick. */
export async function saveFile(filename: string, blob: Blob, { share = false } = {}): Promise<boolean> {
  try {
    const claude = (window as unknown as { claude?: { use(n: string): Promise<Downloads | null> } }).claude;
    if (claude?.use) {
      const downloads = await claude.use('downloads');
      if (!downloads) return false;
      await downloads.save({ filename, data: blob });
      return true;
    }
    if (share) {
      const file = new File([blob], filename, { type: blob.type });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
        return true;
      }
    }
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: filename });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return true;
  } catch (error) {
    // Användaren har själv avböjt: inget felmeddelande.
    const e = error as { code?: string; name?: string };
    return e.code === 'declined' || e.name === 'AbortError';
  }
}
