# Questions whose only fault is a missing solution: kept with their answer key and marked noSolution, then checked in full like any other.
# usage: no_solution.py <work folder> <repo>  -> bulk4/part*/ (bulk questions) and content/questions.json (first import)
import json, glob, re, os, sys, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
W, R = sys.argv[1], sys.argv[2]; src = open(os.path.join(R, 'scripts/import/fix_rejected.py')).read()
exec(src[src.index('N = r'):src.index('def backed')])     # num(), clean()
T = lambda h: re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', (h or '').replace('&nbsp;', ' '))).strip()
LINK = re.compile(r'https?://|www\.|video|<a\b|<iframe', re.I)
def ready(q, issues):
    todo = {re.sub(r'^(english|hindi)[^:]*: ', '', str(i)) for i in issues}
    if 'text solution missing' not in todo: return False
    todo.discard('text solution missing')
    if any(i.startswith('multi-correct needs') for i in todo) and q['options'] and all(sum(o['isCorrect'] for o in l) == 1 for l in q['options'].values()): q['type'] = 'mcq-single'; todo = {i for i in todo if not i.startswith('multi-correct needs')}
    if any(i.startswith('numerical answer') for i in todo):
        a = clean(q['answer']); lo, hi = ([float(x) for x in a.split(' to ')] * 2)[:2] if a else (0, 9)
        if a and hi - lo <= max(0.1 * abs(lo + hi) / 2, 0.05): q['answer'] = a; todo = {i for i in todo if not i.startswith('numerical answer')}
    if todo: return False
    keep = {l: h for l, h in (q.get('solution') or {}).items() if T(h) and not LINK.search(h)}
    q['solution'] = keep
    if not keep: q['noSolution'] = True
    return True
def missing(v): return v and v['status'] == 'fail'
Q = json.load(open(R + '/content/questions.json')); qc = json.load(open(R + '/content/qc.json')); first = {q['id'] for q in Q}
print('first import', sum(ready(q, qc[q['id']]['issues']) for q in Q if missing(qc.get(q['id'])))); json.dump(Q, open(R + '/content/questions.json', 'w'), ensure_ascii=False)
st = {}
for f in glob.glob(W + '/bulk/part*/qc.json') + glob.glob(W + '/bulk2/part*/qc.json'): st.update(json.load(open(f)))
out = []; seen = set()
for f in sorted(glob.glob(W + '/bulk/part*/questions.json') + glob.glob(W + '/bulk2/part*/questions.json')):
    for q in json.load(open(f)):
        if q['id'] in first or q['id'] in seen or not missing(st.get(q['id'])): continue
        if ready(q, st[q['id']]['issues']): out.append(q); seen.add(q['id'])
n = 8; size = -(-len(out) // n)
for i in range(n):
    d = f'{W}/bulk4/part{i + 1:03d}'; os.makedirs(d, exist_ok=True); json.dump(out[i * size:(i + 1) * size], open(d + '/questions.json', 'w'), ensure_ascii=False)
    for x in ('qc', 'qc-review'): open(f'{d}/{x}.json', 'w').write('{}')
print('bulk', len(out), collections.Counter(bool(q.get('noSolution')) for q in out))
