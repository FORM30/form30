/*
 * Lägger den färdiga appen från docs/ i en klon av FORM30/fysstark, med adressen fysstark.se.
 * Kör efter npm run release: npm run release:fysstark -- <mapp med klonen>
 */
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OLD = 'https://form30.github.io/form30/';
const NEW = 'https://fysstark.se/';
/** Bara fysstark.se syns på Google. Den gamla adressen ska inte dyka upp bredvid. */
const HIDDEN = /\s*<!-- Dold för sökmotorer[^>]*-->\s*<meta name="robots" content="noindex" \/>/;
const target = process.argv[2] ?? '../fysstark';
if (!existsSync(join(target, '.git'))) throw new Error(`${target} är ingen klon av FORM30/fysstark`);

for (const name of readdirSync(target)) if (name !== '.git') rmSync(join(target, name), { recursive: true });
cpSync('docs', target, { recursive: true });
// Adressen står bara i delningsbilden och i manifesten. Koden nämner den gamla värden utan https, för att känna igen den (src/config/address.ts).
for (const name of ['index.html', 'manifest.webmanifest', 'manifest-platta.webmanifest', 'manifest-logga-in.webmanifest']) {
  const text = readFileSync(join(target, name), 'utf8');
  if (!text.includes(OLD)) throw new Error(`${name} saknar den gamla adressen`);
  writeFileSync(join(target, name), text.replaceAll(OLD, NEW).replace(HIDDEN, ''));
}
if (readFileSync(join(target, 'index.html'), 'utf8').includes('noindex')) throw new Error('Startsidan är fortfarande dold för sökmotorer');
const left = readdirSync(target, { recursive: true, encoding: 'utf8' })
  .filter((f) => !f.startsWith('.git') && /\.(html|js|css|webmanifest|svg)$/.test(f) && readFileSync(join(target, f), 'utf8').includes('https://form30.github.io'));
if (left.length) throw new Error(`Den gamla adressen finns kvar i ${left.join(', ')}`);
writeFileSync(join(target, 'CNAME'), 'fysstark.se\n');
// Visar för Google Search Console att sidan är vår. Tas filen bort slutar det att gälla.
writeFileSync(join(target, 'google8d89a6f4c17a00a4.html'), 'google-site-verification: google8d89a6f4c17a00a4.html');
writeFileSync(join(target, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${NEW}sitemap.xml\n`);
writeFileSync(join(target, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${NEW}</loc></url>\n</urlset>\n`);
writeFileSync(join(target, 'README.md'), '# fysstark.se\n\nFärdigbyggda filer. Ändra inget här. De skrivs över varje gång en ny version läggs ut från FORM30/form30.\n');
console.log(`Klart i ${target}`);
