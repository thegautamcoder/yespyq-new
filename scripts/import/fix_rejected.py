# Rejected questions whose only fault is a label or a format, never a missing or doubtful answer: write corrected copies to bulk3/part001
# for a full re-check with qc.mjs. usage: fix_rejected.py <work folder>
import json, glob, re, os, sys, collections
W = sys.argv[1]; st = {}
for f in glob.glob(W + '/bulk/part*/qc.json') + glob.glob(W + '/bulk2/part*/qc.json'): st.update(json.load(open(f)))
N = r'[-–−]?\s*\d+(?:\.\d+)?|[-–−]?\s*\.\d+'
def num(x):
    x = re.sub(r'\s', '', x).replace('–', '-').replace('−', '-'); neg = x.startswith('-'); x = x.lstrip('-'); x = '0' + x if x.startswith('.') else x
    return ('-' if neg else '') + (x.lstrip('0') if re.match(r'0+\d', x) else x)
def clean(a):
    a = re.sub(r'<[^>]+>|&nbsp;|\\[()\[\]]', ' ', str(a or '')).strip()
    a = re.sub(r'^Correct answer is\s*', '', a, flags=re.I).strip(' .')
    m = re.fullmatch(rf'[(\[]?\s*({N})\s*[)\]]?', a)
    if m: return num(m.group(1))
    m = re.fullmatch(rf'(?:({N})\s*)?[(\[]?\s*({N})\s*(?:~|to|से)\s*({N})\s*[)\]]?', a)       # "9.1~9.3", "9.2 (9.1 to 9.3)"
    if m:
        lo, hi = num(m.group(2)), num(m.group(3))
        if float(lo) > float(hi) or (m.group(1) and not float(lo) <= float(num(m.group(1))) <= float(hi)): return None
        return lo if float(lo) == float(hi) else f'{lo} to {hi}'
    return None
def backed(a, q):
    """A range must be narrow, and the written solution must contain a number that the answer accepts."""
    lo, hi = ([float(x) for x in a.split(' to ')] * 2)[:2]
    if hi - lo > max(0.1 * abs(lo + hi) / 2, 0.05): return False
    t = re.sub(r'<[^>]+>|&nbsp;', ' ', ' '.join(q['solution'].values())).replace('–', '-').replace('−', '-').replace(',', '')
    return any(lo - 1e-6 <= float(x) <= hi + 1e-6 or lo - 1e-6 <= -float(x) <= hi + 1e-6 for x in re.findall(r'\d+\.\d+|\d+', t))
def walk(x, f):
    if isinstance(x, str): return f(x)
    if isinstance(x, list): return [walk(i, f) for i in x]
    if isinstance(x, dict): return {k: walk(v, f) for k, v in x.items()}
    return x
out = []; c = collections.Counter()
for f in sorted(glob.glob(W + '/bulk/part*/questions.json') + glob.glob(W + '/bulk2/part*/questions.json')):
    for q in json.load(open(f)):
        v = st.get(q['id'])
        if not v or v['status'] != 'fail': continue
        issues = {re.sub(r'^(english|hindi)[^:]*: ', '', str(i)) for i in v['issues']}; todo = set(issues)
        for i in issues:
            if i.startswith('numerical answer'):
                a = clean(q['answer'])
                if a and backed(a, q): q['answer'] = a; todo.discard(i)
            if i.startswith('multi-correct needs') and q['options'] and all(sum(o['isCorrect'] for o in l) == 1 for l in q['options'].values()): q['type'] = 'mcq-single'; todo.discard(i)
            if i.startswith('raw HTML entity'):
                for k in ('content', 'options', 'solution', 'passage'):
                    if q.get(k): q[k] = walk(q[k], lambda s: re.sub(r'&amp;(amp;)*(#?\w+;)', r'&\2', s))
                todo.discard(i)
        if not todo: out.append(q); c.update(issues)
os.makedirs(W + '/bulk3/part001', exist_ok=True)
json.dump(out, open(W + '/bulk3/part001/questions.json', 'w'), ensure_ascii=False)
for n in ('qc', 'qc-review'):
    if not os.path.exists(W + f'/bulk3/part001/{n}.json'): open(W + f'/bulk3/part001/{n}.json', 'w').write('{}')
old = json.load(open(W + '/bulk3/part001/qc.json')); keep = {q['id'] for q in out}; json.dump({k: v for k, v in old.items() if k in keep}, open(W + '/bulk3/part001/qc.json', 'w'))
print(len(out), dict(c))
