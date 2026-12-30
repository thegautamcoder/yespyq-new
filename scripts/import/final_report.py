# Final pass/fail for every checked question, with the same last rules the site import applies (brand names, link-only solutions), + summary sheets.
# Usage: python3 -I final_report.py <bulk dir> <out dir>
import json, glob, csv, collections, re, os, sys
B, OUT = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True); HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(HERE, 'imp/import_bulk.py')).read()
ns = {'re': re}; exec(src[src.index('BRAND = re.compile'):src.index('status = {}')], ns)
BRAND, PW, URL, unlink = ns['BRAND'], ns['PW'], ns['URL'], ns['unlink']
TAG = re.compile(r'<[^>]+>'); text = lambda h: re.sub(r'\s+', ' ', TAG.sub(' ', h or '')).strip()
meta = {m['id']: m for m in json.load(open(B + '/meta.json'))}
added = set(json.load(open(HERE + '/import-result.json'))['added_ids']) if os.path.exists(HERE + '/import-result.json') else set()
added -= set(json.load(open(HERE + '/recheck-failed.json'))) if os.path.exists(HERE + '/recheck-failed.json') else set()
sq = '/home/user/yespyq/content/qc.json'   # JEE Main, JEE Advanced and NEET went in through the first import
if os.path.exists(sq): added |= {k for k, v in json.load(open(sq)).items() if v.get('status') != 'fail'}
norm = lambda i: re.sub(r'\d+ ', 'N ', re.sub(r'"[^"]*"', '"…"', re.sub(r'^(english|hindi)( (question|solution|option [A-H]))?: ', '', i)))
def group(i):
    i = norm(i)
    if 'solution missing' in i or 'solution too short' in i: return 'No text solution'
    if 'KaTeX' in i or 'maths' in i or 'LaTeX' in i: return 'Maths does not display'
    if 'image' in i or 'figure' in i: return 'Image missing or not loading'
    if 'answer' in i or 'correct' in i or 'option' in i: return 'Answer key or options problem'
    if 'question text' in i: return 'Question text missing'
    if 'cut off' in i: return 'Cut off in export'
    if 'coaching' in i: return 'Coaching or brand name in text'
    if 'web address' in i or 'link' in i: return 'Web link in the text'
    return 'Other formatting problem'
rows = []; S = collections.Counter(); R = collections.Counter(); by = collections.defaultdict(collections.Counter); late = collections.Counter()
for f in sorted(glob.glob(B + '/part*/questions.json')):
    qc = json.load(open(f.replace('questions.json', 'qc.json')))
    for q in json.load(open(f)):
        i = q['id']; v = qc.get(i); m = meta[i]
        if not v: continue
        issues = list(v.get('issues', []))
        if v['status'] != 'fail':
            after = json.dumps([{l: unlink(h) for l, h in q['content'].items()}, {l: [unlink(o['html']) for o in os_] for l, os_ in q['options'].items()}, {l: unlink(h) for l, h in q['solution'].items()}, {l: unlink(h) for l, h in (q.get('passage') or {}).items()}], ensure_ascii=False)
            plain = text(after); lang0 = 'english' if 'english' in q['content'] else 'hindi'; sol = unlink(q['solution'].get(lang0) or '')
            if BRAND.search(plain) or PW.search(TAG.sub(' ', after)): issues.append('coaching or competitor name appears in the question'); late['brand'] += 1
            elif URL.search(plain) or '<a ' in after: issues.append('web address visible in the text'); late['link'] += 1
            elif len(text(sol)) < 15 and '\\(' not in sol: issues.append('solution too short once the outside link is removed'); late['short solution'] += 1
        ok = not issues; gs = sorted({group(x) for x in issues})
        rows.append([m['qbg_id'], m['category'], m['exam'], m['year'], m['class'], m['subject'], m['chapter'], m['type'], 'PASS' if ok else 'FAIL', '; '.join(gs), ' | '.join(issues)[:300], ' | '.join(v.get('warnings', []))[:120], 'yes' if i in added else ''])
        S['PASS' if ok else 'FAIL'] += 1; by[m['category']]['PASS' if ok else 'FAIL'] += 1; by[m['category']]['SITE'] += i in added
        for g in gs: R[g] += 1
w = csv.writer(open(OUT + '/pass_fail_all_questions.csv', 'w', newline='', encoding='utf-8-sig'))
w.writerow(['question_id', 'category', 'exam', 'year', 'class', 'subject', 'chapter', 'type', 'result', 'fail_reason_group', 'fail_details', 'notes', 'added_to_site']); w.writerows(rows)
w = csv.writer(open(OUT + '/summary.csv', 'w', newline='', encoding='utf-8-sig'))
w.writerow(['category', 'checked', 'pass', 'fail', 'pass %', 'added to site (no image, exam named)'])
for c, v in sorted(by.items(), key=lambda x: -(x[1]['PASS'] + x[1]['FAIL'])): t = v['PASS'] + v['FAIL']; w.writerow([c, t, v['PASS'], v['FAIL'], round(100 * v['PASS'] / t, 1), v['SITE']])
t = S['PASS'] + S['FAIL']; w.writerow(['TOTAL', t, S['PASS'], S['FAIL'], round(100 * S['PASS'] / t, 1), sum(v['SITE'] for v in by.values())])
w.writerow([]); w.writerow(['fail reason', 'questions'])
for g, c in R.most_common(): w.writerow([g, c])
print(len(rows), dict(S), 'late rules', dict(late)); print(R.most_common())
for c, v in sorted(by.items(), key=lambda x: -(x[1]['PASS'] + x[1]['FAIL'])): print(f"{c:28s} {v['PASS']+v['FAIL']:7d} {v['PASS']:7d} {v['FAIL']:7d} {100*v['PASS']/(v['PASS']+v['FAIL']):5.1f}%  site {v['SITE']}")
