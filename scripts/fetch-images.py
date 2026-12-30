# Self-hosting for question images. Every <img> used by a published question is downloaded once, shrunk to WebP on a white
# background (so black-ink diagrams stay visible in dark mode) and saved under public/qimg. content/image-map.json records
# original address -> our address; scripts/build-data.mjs rewrites the questions with it. Re-running only fetches new images.
import json, re, os, hashlib, io, sys, base64, concurrent.futures as cf, subprocess
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public/qimg'); MAPF = os.path.join(ROOT, 'content/image-map.json'); os.makedirs(OUT, exist_ok=True)
Q = json.load(open(os.path.join(ROOT, 'content/questions.json'))); qc = json.load(open(os.path.join(ROOT, 'content/qc.json')))
m = json.load(open(MAPF)) if os.path.exists(MAPF) else {}
urls = set()
for q in Q:
    if qc.get(q['id'], {}).get('status') in ('pass', 'auto'):
        urls.update(u.replace('&amp;', '&') for u in re.findall(r'<img[^>]+src=\\?"([^"\\]+)', json.dumps(q, ensure_ascii=False)))
        urls.update(u.replace('&amp;', '&') for u in re.findall(r'<a[^>]+href=\\?"([^"\\]+\.(?:png|jpe?g|gif|webp|svg))', json.dumps(q, ensure_ascii=False), flags=re.I))  # links that point at an image
if len(sys.argv) > 1: urls |= set(json.load(open(sys.argv[1])))   # extra addresses from the bulk import
todo = [u for u in urls if u not in m or not os.path.exists(os.path.join(ROOT, 'public', m[u].lstrip('/')))]
def one(u):
    try:
        if u.startswith('data:'): raw = base64.b64decode(u.split(',', 1)[1])
        else:
            r = subprocess.run(['curl', '-sL', '-m', '25', '--retry', '2', '-A', 'Mozilla/5.0', u], capture_output=True)
            raw = r.stdout
        im = Image.open(io.BytesIO(raw)); im.load()
        if getattr(im, 'n_frames', 1) > 1: im.seek(0)
        im = im.convert('RGBA'); bg = Image.new('RGB', im.size, 'white'); bg.paste(im, mask=im.split()[3]); im = bg
        if im.width > 900: im = im.resize((900, round(im.height * 900 / im.width)), Image.LANCZOS)
        name = hashlib.sha1(u.encode()).hexdigest()[:16] + '.webp'
        im.save(os.path.join(OUT, name), 'WEBP', quality=68, method=5)
        return u, '/qimg/' + name, None
    except Exception as e: return u, None, str(e)[:60]
bad = []
with cf.ThreadPoolExecutor(24) as ex:
    for n, (u, path, err) in enumerate(ex.map(one, todo)):
        if path: m[u] = path
        else: bad.append((u, err))
        if n % 2000 == 1999: json.dump(m, open(MAPF, 'w')); print(n + 1, 'of', len(todo), flush=True)
json.dump(m, open(MAPF, 'w'))
json.dump(bad, open(os.path.join(ROOT, 'content/image-failed.json'), 'w'), indent=1)
print('images needed', len(urls), '| fetched now', len(todo) - len(bad), '| failed', len(bad), '| self-hosted total', sum(1 for u in urls if u in m))
