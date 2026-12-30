# Importer: question-bank export rows (JEE Main, JEE Advanced, NEET) -> YesPYQ question shape + catalogue chapters.
# Needs the export folder and the cleaning script (clean1.py) from the data pack; neither is kept in this repository.
import csv, glob, json, os, re, sys, collections
SRC, PACK, REPO = sys.argv[1:4]
sys.path.insert(0, PACK); sys.argv = sys.argv[:1]
import clean1
from clean1 import clean, empty, jl, NA, RE_TAG
csv.field_size_limit(10**9)
EXAMS = [('JEE/JEE Mains', 'jee-main', 'JEE Mains'), ('JEE/JEE Advanced', 'jee-advanced', 'JEE Advanced'), ('NEET/NEET', 'neet', 'NEET')]
SUBJ = {'Physics': ('physics', 'Physics'), 'Chemistry': ('chemistry', 'Chemistry'), 'Maths': ('mathematics', 'Mathematics'), 'Mathematics': ('mathematics', 'Mathematics'), 'Botany': ('botany', 'Botany'), 'Zoology': ('zoology', 'Zoology'), 'Biology': ('biology', 'Biology')}
ALLOWED = {'jee-main': {'physics', 'chemistry', 'mathematics'}, 'jee-advanced': {'physics', 'chemistry', 'mathematics'}, 'neet': {'physics', 'chemistry', 'botany', 'zoology', 'biology'}}
DIFF = {'1.0': 'easy', '2.0': 'moderate', '3.0': 'hard'}
slug = lambda s: re.sub(r'^-|-$', '', re.sub(r'[^a-z0-9]+', '-', s.lower()))
st = collections.Counter(); out = {}; skip = collections.Counter(); chap = {}
def text(h): return re.sub(r'\s+', ' ', RE_TAG.sub(' ', h or '')).strip()
for folder, exam, tag in EXAMS:
    for f in sorted(glob.glob(os.path.join(SRC, '*', folder, '**', '*.csv'), recursive=True)):
        for r in csv.DictReader(open(f, encoding='utf-8-sig')):
            qid = 'q' + str(int(float(r['id'])))
            if qid in out: skip['duplicate row (same question tagged twice)'] += 1; continue
            if r['subject_name'] not in SUBJ or r['chapter_name'].startswith('(no'): skip['no subject or chapter'] += 1; continue
            sid, sname = SUBJ[r['subject_name']]
            if sid not in ALLOWED[exam]: skip['subject not part of this exam'] += 1; continue
            content, b1 = jl(r['content'], {}); opts, b2 = jl(r['bilingual_options'], {}); sols, b3 = jl(r['solutions'], []); ans, b4 = jl(r['answer'], {})
            if b1 or b2 or b3 or b4 or not isinstance(content, dict): skip['cut off in export'] += 1; continue
            if not isinstance(opts, dict): opts = {}
            if not isinstance(ans, dict): ans = {}
            sol = {}
            for e in (sols if isinstance(sols, list) else [sols]):
                if isinstance(e, dict):
                    for l, v in e.items():
                        if isinstance(v, dict): sol.setdefault(l, v)
            q = {'id': qid, 'exam': exam, 'category': 'jee' if exam.startswith('jee') else 'medical', 'year': None, 'shift': '', 'paperDate': None,
                 'subject': sid, 'chapter': slug(r['chapter_name']), 'topic': '' if r['topic_name'].startswith('(no') else r['topic_name'].strip(),
                 'difficulty': DIFF.get(r['difficulty']), 'verified': r['verification_status'] == '1.0', 'content': {}, 'options': {}, 'answer': None, 'solution': {}}
            y = r['exam_year_pyq'][:4]
            if y.isdigit(): q['year'] = int(y)
            flags = set()
            for l in ('english', 'hindi'):
                c, _, f1 = clean(content.get(l), st); flags |= f1
                if empty(c): continue
                q['content'][l] = c if c.lstrip().startswith('<') else f'<p>{c}</p>'
                o = []
                for it in (opts.get(l) or []):
                    if isinstance(it, dict):
                        tx, _, f1 = clean(it.get('text'), st); flags |= f1; o.append({'html': tx, 'isCorrect': bool(it.get('isCorrect'))})
                if o and not all(empty(x['html']) for x in o): q['options'][l] = o
                sv = sol.get(l) or {}; stx = sv.get('text') or ''
                if empty(stx) or NA.match(RE_TAG.sub('', stx)):
                    stx = sv.get('otherSolution') or ''
                    if NA.match(RE_TAG.sub('', stx) or '.'): stx = ''
                sx, _, f1 = clean(stx, st); flags |= f1
                if not empty(sx): q['solution'][l] = sx if sx.lstrip().startswith('<') else f'<p>{sx}</p>'
            if 'english' not in q['content']: skip['no English text'] += 1; continue
            tn = r['question_type_name']; eo = q['options'].get('english') or []; right = [i for i, x in enumerate(eo) if x['isCorrect']]
            if tn.startswith('Numerical'): q['type'] = 'numerical'
            elif tn.startswith('MCQ'): q['type'] = 'mcq-multi'
            elif eo and len(right) == 1: q['type'] = 'mcq-single'      # SCQ, match-the-following, statement based
            elif eo and len(right) > 1 and not tn.startswith('SCQ'): q['type'] = 'mcq-multi'
            elif eo: q['type'] = 'mcq-single'
            else: q['type'] = 'other'
            if q['type'].startswith('mcq'):
                if right: q['answer'] = ','.join('ABCDEFGH'[i] for i in right)
            else:
                a = ans.get('english'); a = text(clean(a if isinstance(a, str) else json.dumps(a), st)[0]) if a not in (None, '', 'null') else ''
                q['answer'] = a or None
                q['options'] = {}
            q['marking'] = None if q['type'] == 'other' else {'correct': 4, 'wrong': -2 if (exam == 'jee-advanced' and q['type'] == 'mcq-multi') else 0 if (q['type'] == 'numerical' and exam != 'jee-main') else -1}
            if r['group_content'].strip():
                g, _ = jl(r['group_content'], {})
                if isinstance(g, dict) and not empty(clean(g.get('english'), st)[0]): q['passage'] = {'english': clean(g.get('english'), st)[0]}; q['passageId'] = 'g' + (r['group_id'] or qid)
            if flags: q['importFlags'] = sorted(flags)
            out[qid] = q
            c = chap.setdefault((exam, sid, q['chapter']), {'name': r['chapter_name'].strip(), 'sname': sname, 'cls': collections.Counter(), 'n': 0})
            c['n'] += 1
            if r['class_name'] in ('11', '12'): c['cls'][int(r['class_name'])] += 1
# class of a chapter: majority of tagged rows, looked up across all three exams so a chapter gets the same class everywhere
by_name = collections.defaultdict(collections.Counter)
for (exam, sid, cid), c in chap.items(): by_name[(sid, cid)].update(c['cls'])
cat = json.load(open(os.path.join(REPO, 'src/data/catalog.json')))
for e in cat['exams']:
    if e['id'] in ('jee-main', 'jee-advanced', 'neet'):
        subs = []
        for sid, sname in dict(SUBJ.values()).items():
            cs = sorted([(cid, c) for (ex, s, cid), c in chap.items() if ex == e['id'] and s == sid], key=lambda x: x[1]['name'])
            if not cs: continue
            units = collections.OrderedDict()
            for cid, c in cs:
                k = by_name[(sid, cid)].most_common(1); cls = k[0][0] if k else None
                ch = {'id': cid, 'name': c['name']}
                if cls: ch['class'] = cls
                units.setdefault(f'Class {cls}' if cls else 'More chapters', []).append(ch)
            subs.append({'id': sid, 'name': sname, 'units': [{'name': u, 'chapters': units[u]} for u in sorted(units, key=lambda u: (u == 'More chapters', u))]})
        e['subjects'] = subs
    elif e['subjects'] and e['id'] in ('upsc-prelims-gs', 'gate-cse', 'ssc-cgl'): e['subjects'] = []   # invented samples removed; back to "coming soon"
json.dump(cat, open(os.path.join(REPO, 'src/data/catalog.json'), 'w'), indent=1, ensure_ascii=False)
json.dump(list(out.values()), open(os.path.join(REPO, 'content/questions.json'), 'w'), ensure_ascii=False)
ex = collections.Counter(q['exam'] for q in out.values())
print('imported', len(out), dict(ex)); print('skipped', dict(skip))
print('types', collections.Counter(q['type'] for q in out.values()).most_common()); print('with text solution', sum(1 for q in out.values() if q['solution'].get('english')), '| with hindi', sum(1 for q in out.values() if 'hindi' in q['content']), '| no year', sum(1 for q in out.values() if not q['year']))
print('chapters', len(chap), '| chapters with class', sum(1 for (e2, s, c) in chap if by_name[(s, c)]))
