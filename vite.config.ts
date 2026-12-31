import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { INVITE_CODE } from './src/config/invitation.ts';

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]);

/** Skriver in de byggda filerna i service workern så att appen fungerar utan nät. */
function precache(): Plugin {
  return {
    name: 'form30-precache',
    apply: 'build',
    closeBundle() {
      const assets = files('dist')
        .map((f) => relative('dist', f).replaceAll('\\', '/'))
        .filter((f) => !['sw.js', '404.html'].includes(f) && !f.startsWith('media/'));
      const hash = createHash('sha256');
      assets.forEach((f) => hash.update(f).update(readFileSync(join('dist', f))));
      const sw = readFileSync('dist/sw.js', 'utf8')
        .replace("'__VERSION__'", JSON.stringify(hash.digest('hex').slice(0, 10)))
        .replace("['./']", JSON.stringify(['./', ...assets.map((f) => `./${f}`)]));
      writeFileSync('dist/sw.js', sw);
    },
  };
}

/** Koden i inbjudningslänken står på ett enda ställe, src/config/invitation.ts. */
const invitation = (): Plugin => ({ name: 'form30-invitation', transformIndexHtml: (html) => html.replace('__INBJUDAN__', INVITE_CODE) });

/** Testversionen: allt i en HTML-fil, utan manifest och service worker. */
function singlePage(): Plugin {
  return {
    name: 'form30-single-page',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => html
        // Startsidan hör till fysstark.se.
        .replace(/\s*<!-- startsidan[\s\S]*?<!-- \/startsidan[^>]*-->/g, '')
        .replace(/\s*<link rel="(manifest|icon|apple-touch-icon)"[^>]*>/g, '')
        .replace(/<title>.*?<\/title>/, '<title>Fysstark</title>\n    <meta name="claude:search" content="Fysstark är en svensk träningsapp för 30 dagars hemmaträning med kroppsvikt. Man följer dagens cirkelpass med intervalltimer, loggar steg, gör fystest och samlar poäng.">'),
    },
  };
}

export default defineConfig(({ mode }) => {
  const single = mode === 'preview';
  return {
    base: './',
    define: { __BUILD__: JSON.stringify(new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Stockholm' }).slice(0, 16)) },
    publicDir: single ? false : 'public',
    // Testversionen är en enda fil, så även röstklippen bäddas in.
    build: { outDir: single ? 'dist-preview' : 'dist', assetsInlineLimit: single ? 100_000_000 : 0 },
    plugins: [react(), tailwindcss(), invitation(), ...(single ? [singlePage(), viteSingleFile()] : [precache()])],
  };
});
