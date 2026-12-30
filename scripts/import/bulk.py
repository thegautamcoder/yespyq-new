# All rows of the chosen categories -> question objects for the pass/fail run (no catalogue needed), in parts of 15,000.
import csv, glob, json, os, re, sys, collections, html as H
SRC, PACK, OUT = sys.argv[1:4]
sys.path.insert(0, PACK); sys.argv = sys.argv[:1]
from clean1 import clean, empty, jl, NA, RE_TAG
csv.field_size_limit(10**9)
st = collections.Counter(); fixes = collections.Counter(); seen = set(); part = []; meta = []; n = 0
if len(sys.argv) > 1: pass
SKIP = os.environ.get('SKIP_META')
if SKIP: seen.update(m['id'] for m in json.load(open(SKIP)))
MATH = re.compile(r'(\\\()([\s\S]*?)(\\\))|(\\\[)([\s\S]*?)(\\\])|(\$\$)([\s\S]*?)(\$\$)')
def fixmath(h):
    """Formatting-only repairs inside maths: double-escaped signs, a bare & outside a table, equation wrappers used inline."""
    def one(m):
        a, body, b = [x for x in m.groups() if x is not None]
        new = body
        if '&amp;lt;' in new or '&amp;gt;' in new or '&amp;amp;' in new: new = new.replace('&amp;lt;', '&lt;').replace('&amp;gt;', '&gt;').replace('&amp;amp;', '&amp;'); fixes['double-escaped sign'] += 1
        if '&amp;' in new and '\\begin' not in new and '\\\\' not in new and '\\matrix' not in new and '\\cases' not in new: new = re.sub(r'(?<!\\)&amp;', r'\\&amp;', new); fixes['bare & in maths'] += 1
        if '\\begin{equation' in new: new = re.sub(r'\\(begin|end)\{equation\*?\}', '', new); fixes['equation wrapper'] += 1
        return a + new + b
    return MATH.sub(one, h)
# Coaching and competitor names never reach a student. Subject terms that share a name stay (Allen's rule, resonance).
_SEG = re.compile(r'(<[^>]+>|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$)')
_PW = re.compile(r"\b(?:PW|P\.W\.|Physics\s*Wallah|PhysicsWallah)(?:['’]s)?\b")
_COACH = re.compile(r"[\(\[]?\s*\b(?:unacademy|aakash|fiitjee|byju['’]?s?|vedantu|narayana|sri\s*chaitanya|chaitanya|bansal\s+classes|vidyamandir|embibe|testbook|doubtnut|toppr|careers360|etoos|examside|examgoal|mathongo|career\s*point|allen(?!['’]s\s+(?:rule|law))(?:\s+(?:kota|career\s+institute|digital))?)\b\s*[\)\]]?", re.I)
def debrand(h):
    if not h: return h
    if 'http' in h or '<a' in h or 'Not Available' in h:
        n0 = h
        h = re.sub(r'<a\b[^>]*href="(?![^"]*\.(?:png|jpe?g|gif|webp|svg)")[^"]*"[^>]*>([\s\S]*?)</a>', lambda m: '' if re.match(r'\s*(https?://|www\.)', m.group(1)) else m.group(1), h, flags=re.I)   # outside links: keep the words, drop the link
        h = re.sub(r'(?<!["=/\w])(?:https?://|www\.)[^\s<"]+', '', h)        # bare web and video addresses typed into the text
        h = re.sub(r'-{0,3}\s*Not Available\s*-{0,3}', '', h, flags=re.I)
        if h != n0: fixes['web link or placeholder removed'] += 1
    h2 = re.sub(r'\\\(\s*(?:\\mathrm\{|\\text\{)?\s*P\.?\s*W\.?\s*\}?\s*\\\)(?=\s*(?:ans|answer|key|solution|उत्तर))', 'Our', h, flags=re.I)
    if h2 != h: fixes['coaching name removed or reworded'] += 1; h = h2
    out = []
    for seg in _SEG.split(h):
        if not seg or seg[0] == '<' or seg[:2] in ('\\(', '\\[', '$$'): out.append(seg); continue
        new = re.sub(r"\bPW\s+(?=उत्तर)", 'हमारी ', seg)
        new = re.sub(r"\b(?:PW|Physics\s*Wallah)(?:['’]s)?\s+(?=[Aa]nswer|[Ss]olution|[Kk]ey)", 'Our ', new)
        new = _PW.sub('our', new)
        new = _COACH.sub(' ', new)
        if new != seg: fixes['coaching name removed or reworded'] += 1
        out.append(new)
    return ''.join(out)
ENV = re.compile(r'\\begin\{(equation\*?|aligned|align\*?|gathered|array)\}[\s\S]*?\\end\{\1\}')
def wrapbare(h):
    """A LaTeX block typed without maths delimiters shows as raw code. Wrap it as a display formula (line-break tags inside it removed)."""
    if '\\begin{' not in h: return h
    keep = []
    def mask(m): keep.append(m.group(0)); return '\ue010%d\ue011' % (len(keep) - 1)
    t = MATH.sub(mask, h)
    def wrap(m):
        fixes['bare LaTeX block wrapped'] += 1
        body = re.sub(r'<br\s*/?>', ' ', m.group(0)); body = re.sub(r'\\(begin|end)\{equation\*?\}', '', body)
        return '\\[' + body + '\\]'
    for _ in range(3):
        n = ENV.sub(wrap, t)
        if n == t: break
        t = n
        break
    return re.sub('\ue010(\d+)\ue011', lambda m: keep[int(m.group(1))], t)
def cl(x):
    c, _, f = clean(x, st)
    if '<o:p' in c or '</o:p' in c: c = re.sub(r'</?o:p[^>]*>', '', c); fixes['Word paste tag removed'] += 1
    return debrand(fixmath(wrapbare(c))), f
def text(h): return re.sub(r'\s+', ' ', RE_TAG.sub(' ', h or '')).strip()
def flush():
    global part, n
    if not part: return
    n += 1; d = os.path.join(OUT, f'part{n:03d}'); os.makedirs(d, exist_ok=True)
    json.dump(part, open(os.path.join(d, 'questions.json'), 'w'), ensure_ascii=False); open(os.path.join(d, 'qc.json'), 'w').write('{}'); open(os.path.join(d, 'qc-review.json'), 'w').write('{}'); part = []
for f in sorted(glob.glob(os.path.join(SRC, '*', '*', '**', '*.csv'), recursive=True)):
    rel = os.path.relpath(f, SRC).split(os.sep)
    if rel[0].startswith('_'): continue
    for r in csv.DictReader(open(f, encoding='utf-8-sig')):
        qid = 'q' + str(int(float(r['id'])))
        if qid in seen: continue
        seen.add(qid)
        m = {'id': qid, 'qbg_id': qid[1:], 'category': r['category_name'], 'exam': r['exam_names'], 'year': r['exam_year_pyq'][:4] if r['exam_year_pyq'][:4].isdigit() else '', 'class': r['class_name'], 'subject': r['subject_name'], 'chapter': r['chapter_name'], 'topic': r['topic_name'], 'type': r['question_type_name']}
        meta.append(m)
        content, b1 = jl(r['content'], {}); opts, b2 = jl(r['bilingual_options'], {}); sols, b3 = jl(r['solutions'], []); ans, b4 = jl(r['answer'], {})
        q = {'id': qid, 'exam': 'bulk', 'category': 'bulk', 'year': int(m['year']) if m['year'] else None, 'shift': '', 'paperDate': None, 'subject': 'bulk', 'chapter': 'bulk', 'topic': '', 'content': {}, 'options': {}, 'answer': None, 'solution': {}, 'marking': {'correct': 4, 'wrong': -1}}
        if b1 or b2 or b3 or b4 or not isinstance(content, dict): q['preFail'] = 'cut off in export (cell limit)'; q['type'] = 'other'; part.append(q); continue
        if not isinstance(opts, dict): opts = {}
        if not isinstance(ans, dict): ans = {}
        sol = {}
        for e in (sols if isinstance(sols, list) else [sols]):
            if isinstance(e, dict):
                for l, v in e.items():
                    if isinstance(v, dict): sol.setdefault(l, v)
        for l in ('english', 'hindi'):
            c, _ = cl(content.get(l))
            if empty(c): continue
            q['content'][l] = c if c.lstrip().startswith('<') else f'<p>{c}</p>'
            o = [{'html': cl(it.get('text'))[0], 'isCorrect': bool(it.get('isCorrect'))} for it in (opts.get(l) or []) if isinstance(it, dict)]
            if o and not all(empty(x['html']) for x in o): q['options'][l] = o
            sv = sol.get(l) or {}; stx = sv.get('text') or ''
            if empty(stx) or NA.match(RE_TAG.sub('', stx)):
                stx = sv.get('otherSolution') or ''
                if NA.match(RE_TAG.sub('', stx) or '.'): stx = ''
            sx, _ = cl(stx)
            if not empty(sx): q['solution'][l] = sx if sx.lstrip().startswith('<') else f'<p>{sx}</p>'
        tn = r['question_type_name']; lang0 = 'english' if 'english' in q['content'] else 'hindi'
        eo = q['options'].get(lang0) or []; right = [i for i, x in enumerate(eo) if x['isCorrect']]
        q['type'] = 'numerical' if tn.startswith('Numerical') else 'mcq-multi' if tn.startswith('MCQ') else 'mcq-single' if eo and (len(right) <= 1 or tn.startswith('SCQ')) else 'mcq-multi' if eo else 'other'
        if q['type'].startswith('mcq'):
            if right: q['answer'] = ','.join('ABCDEFGH'[i] for i in right)
        else:
            a = ans.get(lang0); a = text(cl(a if isinstance(a, str) else json.dumps(a))[0]) if a not in (None, '', 'null') else ''
            q['answer'] = a or None; q['options'] = {}
        if q['type'] == 'other': q['marking'] = None
        if r['group_content'].strip():
            g, _ = jl(r['group_content'], {})
            if isinstance(g, dict) and not empty(cl(g.get(lang0))[0]): q['passage'] = {lang0: cl(g.get(lang0))[0]}
        part.append(q)
        if len(part) >= 15000: flush()
flush()
json.dump(meta, open(os.path.join(OUT, 'meta.json'), 'w'), ensure_ascii=False)
print('questions', len(seen), 'parts', n, 'auto-fixes', dict(fixes))
