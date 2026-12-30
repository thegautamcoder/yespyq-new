// After `vite build`: write a real index.html for every address the site serves, plus 404.html for anything else.
// A static host (GitHub Pages) then answers deep links like /class-11/jee-main/pyq/... with 200 instead of 404. Usage: node scripts/static-routes.mjs <dist folder>
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, extname } from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const dist = process.argv[2] ?? 'dist';
const html = readFileSync(join(dist, 'index.html'));
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const server = createServer((req, res) => {
  const f = join(dist, decodeURIComponent(req.url.split('?')[0]));
  if (existsSync(f) && statSync(f).isFile()) { res.writeHead(200, { 'Content-Type': TYPES[extname(f)] ?? 'application/octet-stream' }); res.end(readFileSync(f)); }
  else { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(html); }
}).listen(0, '127.0.0.1');
await new Promise((r) => server.on('listening', r));
const browser = await chromium.launch(); const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.waitForFunction(() => typeof window.__routes === 'function');
const routes = await page.evaluate(() => window.__routes());
await browser.close(); server.close();
let n = 0;
for (const r of routes) { if (r === '/') continue; const dir = join(dist, r); mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, 'index.html'), html); n++; }
writeFileSync(join(dist, '404.html'), html);
writeFileSync(join(dist, 'routes.txt'), routes.join('\n') + '\n');
console.log(`wrote ${n} page files + 404.html`);
