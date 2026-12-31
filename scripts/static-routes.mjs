// After `vite build`: write a real index.html for every page the site serves (listed in data/routes.txt by build-data.mjs), plus 404.html.
// A plain static host (GitHub Pages) then answers deep links with 200. Question pages (data/routes-q.txt) get a file too while there are
// at most --max of them; above that they fall through to 404.html (the app still opens them) or to the host's rewrite rule in public/_redirects.
// The two route lists are removed from the build afterwards: nobody should be able to download the full list of question addresses.
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
const dist = process.argv[2] ?? 'dist';
const max = Number((process.argv.find((a) => a.startsWith('--max=')) ?? '--max=30000').slice(6));
const html = readFileSync(join(dist, 'index.html'), 'utf8');
const metaFile = new URL('../content/page-meta.json', import.meta.url); const metaOf = existsSync(metaFile) ? JSON.parse(readFileSync(metaFile, 'utf8')) : {};
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
/** The page's own title and description, so they are there before the app loads. */
const page = (r) => { const m = metaOf[r]; return m ? html.replace(/<title>[^<]*<\/title>/, () => `<title>${esc(m[0])}</title>`).replace(/(<meta name="description" content=")[^"]*/, (_, a) => a + esc(m[1])) : html; };
const list = (f) => (existsSync(join(dist, f)) ? readFileSync(join(dist, f), 'utf8').split('\n').filter((r) => r && r !== '/') : []);
let routes = list('data/routes.txt'); const questions = list('data/routes-q.txt');
const many = questions.length > max;
// Timed-test screens are reached from inside the app; with a big bank they do not need a file each.
if (many) routes = routes.filter((r) => !r.endsWith('/test')); else routes = routes.concat(questions);
for (const r of routes) { const dir = join(dist, r); mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, 'index.html'), page(r)); }
writeFileSync(join(dist, '404.html'), html);
for (const f of ['data/routes.txt', 'data/routes-q.txt']) rmSync(join(dist, f), { force: true });
console.log(`wrote ${routes.length} page files + 404.html${many ? ` (no file for ${questions.length} question pages: over --max, they open through 404.html or the host's rewrite)` : ''}`);
// Publish only the images some live question uses: held-back ones stay out of the build.
const usedFile = new URL('../content/image-used.json', import.meta.url);
if (existsSync(usedFile) && existsSync(join(dist, 'qimg'))) {
  const used = new Set(JSON.parse(readFileSync(usedFile, 'utf8')).map((x) => x.split('/').pop())); let gone = 0, kept = 0;
  for (const f of readdirSync(join(dist, 'qimg'))) if (used.has(f)) kept++; else { rmSync(join(dist, 'qimg', f)); gone++; }
  console.log(`images: ${kept} published, ${gone} left out`);
}
