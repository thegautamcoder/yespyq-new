// After `vite build`: write a real index.html for every address the site serves (listed in data/routes.txt by build-data.mjs), plus 404.html.
// A plain static host (GitHub Pages) then answers deep links with 200. Hosts with rewrite rules use public/_redirects and can skip this
// by passing --max=N: above N addresses only the non-question pages get files and question links fall through to the rewrite / 404.html.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
const dist = process.argv[2] ?? 'dist';
const max = Number((process.argv.find((a) => a.startsWith('--max=')) ?? '--max=30000').slice(6));
const html = readFileSync(join(dist, 'index.html'));
let routes = readFileSync(join(dist, 'data/routes.txt'), 'utf8').split('\n').filter((r) => r && r !== '/');
const skipped = routes.length > max ? routes.filter((r) => /\/(pyq|practice)\//.test(r)).length : 0;
if (skipped) routes = routes.filter((r) => !/\/(pyq|practice)\//.test(r));
for (const r of routes) { const dir = join(dist, r); mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, 'index.html'), html); }
writeFileSync(join(dist, '404.html'), html);
console.log(`wrote ${routes.length} page files + 404.html${skipped ? ` (skipped ${skipped} question pages: over --max, the host must rewrite them)` : ''}`);
