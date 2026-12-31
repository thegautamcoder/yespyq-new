# Every other exam: questions that PASSED the bulk check and have no image -> site questions + catalogue.
# Built from the exact text that was checked (bulk*/part*/questions.json), so what was checked is what gets published.
# Usage: python3 -I import_bulk.py <site repo> [--dry]
import json, glob, os, re, sys, collections, hashlib
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); REPO = sys.argv[1]; DRY = '--dry' in sys.argv
slug = lambda s: re.sub(r'^-|-$', '', re.sub(r'[^a-z0-9]+', '-', str(s).lower()))
TAG = re.compile(r'<[^>]+>'); text = lambda h: re.sub(r'\s+', ' ', TAG.sub(' ', h or '')).strip()

# ── Hindi names -> readable Latin ids (chapter names of the Hindi and Sanskrit subjects) ──
CONS = {'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n', 'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
        'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h', 'ळ': 'l', 'क़': 'q', 'ख़': 'kh', 'ग़': 'g', 'ज़': 'z', 'ड़': 'r', 'ढ़': 'rh', 'फ़': 'f'}
VOW = {'अ': 'a', 'आ': 'a', 'इ': 'i', 'ई': 'i', 'उ': 'u', 'ऊ': 'u', 'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऑ': 'o', 'ऍ': 'e'}
MATRA = {'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ॅ': 'e'}
NUKTA = {'क': 'q', 'ख': 'kh', 'ग': 'g', 'ज': 'z', 'ड': 'r', 'ढ': 'rh', 'फ': 'f'}
def latin(s):
    out = []; s = s.replace('\u200d', '').replace('\u200c', ''); n = len(s); i = 0
    while i < n:
        c = s[i]; nx = s[i + 1] if i + 1 < n else ''
        if c in CONS:
            base = CONS[c]
            if nx == '़': base = NUKTA.get(c, base); i += 1; nx = s[i + 1] if i + 1 < n else ''
            out.append(base)
            if nx in MATRA: out.append(MATRA[nx]); i += 1
            elif nx == '्': i += 1
            else:
                end = not nx or not ('\u0900' <= nx <= '\u097f')          # last letter of the word
                conj = i > 0 and s[i - 1] == '्'                           # ...of a joined pair keeps its vowel (vakya)
                if not end or conj or len([x for x in out if x]) == 1: out.append('a')
        elif c in VOW: out.append(VOW[c])
        elif c in MATRA: out.append(MATRA[c])
        elif c in 'ंँ': out.append('m' if nx in 'पफबभम' else 'n')
        elif c == 'ः': out.append('h')
        elif '०' <= c <= '९': out.append(str(ord(c) - ord('०')))
        elif '\u0900' <= c <= '\u097f': pass
        else: out.append(c)
        i += 1
    return ''.join(out)
def name_id(name):
    s = slug(latin(name)) if re.search('[\u0900-\u097f]', name) else slug(name)
    if len(s) > 70: s = s[:70].rsplit('-', 1)[0]
    return s

# ── which exam, which group ──
X = lambda i, n, g, **k: dict(id=i, name=n, group=g, **k)
M1 = {'correct': 1, 'wrong': 0}; Q25 = {'correct': 1, 'wrong': -0.25}; T33 = {'correct': 1, 'wrong': -0.33}
EXAMS = {
 'MTS': X('ssc-mts', 'SSC MTS', 'ssc'), 'CHSL': X('ssc-chsl', 'SSC CHSL', 'ssc', marking={'correct': 2, 'wrong': -0.5}), 'CGL': X('ssc-cgl', 'SSC CGL', 'ssc', marking={'correct': 2, 'wrong': -0.5}),
 'C&D Stenographer': X('ssc-stenographer', 'SSC Stenographer', 'ssc', marking=Q25), 'GD': X('ssc-gd', 'SSC GD Constable', 'ssc'), 'CPO': X('ssc-cpo', 'SSC CPO', 'ssc', marking=Q25),
 'SSC Selection Post': X('ssc-selection-post', 'SSC Selection Post', 'ssc'), 'SSC JE': X('ssc-je', 'SSC JE', 'ssc'), 'JE': X('ssc-je', 'SSC JE', 'ssc'), 'JHT': X('ssc-jht', 'SSC JHT', 'ssc'),
 'UGC NET': X('ugc-net', 'UGC NET', 'teaching', marking={'correct': 2, 'wrong': 0}, real=True), 'CTET': X('ctet', 'CTET', 'teaching', real=True), 'DSSSB': X('dsssb', 'DSSSB', 'teaching'), 'MPTET': X('mptet', 'MP TET', 'teaching', real=True),
 'UPTET': X('uptet', 'UP TET', 'teaching', real=True), 'HTET': X('htet', 'HTET', 'teaching', real=True), 'CGTET': X('cgtet', 'CG TET', 'teaching', real=True), 'REET': X('reet', 'REET', 'teaching', real=True), 'RTET': X('rtet', 'RTET', 'teaching'),
 'Super TET': X('super-tet', 'Super TET', 'teaching'), 'UPTGT': X('up-tgt', 'UP TGT', 'teaching'), 'UPPGT': X('up-pgt', 'UP PGT', 'teaching'), 'KVS PRT': X('kvs-prt', 'KVS PRT', 'teaching'), 'KVS TGT': X('kvs-tgt', 'KVS TGT', 'teaching'),
 'KVS PGT': X('kvs-pgt', 'KVS PGT', 'teaching'), 'AWES': X('awes', 'AWES (Army Public School)', 'teaching'), 'DSSSB Assistant': X('dsssb-assistant', 'DSSSB Assistant', 'teaching'), 'Bihar D.El.Ed': X('bihar-deled', 'Bihar D.El.Ed', 'teaching'),
 'Bihar B.ED': X('bihar-bed', 'Bihar B.Ed', 'teaching'), 'NVS Junior Assistant': X('nvs-junior-assistant', 'NVS Junior Assistant', 'teaching'), 'UTET': X('utet', 'UTET', 'teaching'),
 'NDA': X('nda', 'NDA', 'defence'), 'CDS': X('cds', 'CDS', 'defence'), 'AFCAT': X('afcat', 'AFCAT', 'defence', marking={'correct': 3, 'wrong': -1}), 'CAPF': X('capf', 'CAPF AC', 'defence'), 'Territorial Army': X('territorial-army', 'Territorial Army', 'defence'),
 'Agniveer Navy SSR': X('agniveer-navy-ssr', 'Agniveer Navy SSR', 'defence'), 'Agniveer Navy MR': X('agniveer-navy-mr', 'Agniveer Navy MR', 'defence'), 'Coast Guard Navik GD': X('coast-guard-navik-gd', 'Coast Guard Navik GD', 'defence'),
 'Airforce': X('air-force', 'Air Force', 'defence'), 'Agniveer Army GD': X('agniveer-army-gd', 'Agniveer Army GD', 'defence'), 'Agniveer Vayu Y': X('agniveer-vayu-y', 'Agniveer Vayu (Group Y)', 'defence'),
 'Agniveer Vayu X': X('agniveer-vayu-x', 'Agniveer Vayu (Group X)', 'defence'), 'Agniveer Army Clerk': X('agniveer-army-clerk', 'Agniveer Army Clerk', 'defence'), 'Agniveer Army Nursing Assistant': X('agniveer-army-nursing-assistant', 'Agniveer Army Nursing Assistant', 'defence'),
 'IBPS PO': X('ibps-po', 'IBPS PO', 'banking', marking=Q25), 'IBPS Clerk': X('ibps-clerk', 'IBPS Clerk', 'banking', marking=Q25), 'SBI Clerk': X('sbi-clerk', 'SBI Clerk', 'banking', marking=Q25), 'SBI PO': X('sbi-po', 'SBI PO', 'banking', marking=Q25),
 'RRB Clerk': X('ibps-rrb-clerk', 'IBPS RRB Clerk', 'banking', marking=Q25), 'RRB PO': X('ibps-rrb-po', 'IBPS RRB PO', 'banking', marking=Q25), 'RBI Assistant': X('rbi-assistant', 'RBI Assistant', 'banking', marking=Q25), 'RBI Grade B': X('rbi-grade-b', 'RBI Grade B', 'banking'),
 'IBPS SO': X('ibps-so', 'IBPS SO', 'banking'), 'LIC AAO': X('lic-aao', 'LIC AAO', 'banking'), 'LIC Assistant': X('lic-assistant', 'LIC Assistant', 'banking'), 'LIC ADO': X('lic-ado', 'LIC ADO', 'banking'), 'JAIIB': X('jaiib', 'JAIIB', 'banking'), 'CAIIB': X('caiib', 'CAIIB', 'banking'),
 'RRB ALP': X('rrb-alp', 'RRB ALP', 'railways', marking=T33), 'RRB NTPC': X('rrb-ntpc', 'RRB NTPC', 'railways', marking=T33), 'RRB Group D': X('rrb-group-d', 'RRB Group D', 'railways', marking=T33),
 'UP-SI': X('up-police-si', 'UP Police SI', 'state-exams'), 'UP Police Constable': X('up-police-constable', 'UP Police Constable', 'state-exams'), 'Bihar Police Constable': X('bihar-police-constable', 'Bihar Police Constable', 'state-exams'),
 'Bihar Police SI': X('bihar-police-si', 'Bihar Police SI', 'state-exams'), 'Delhi Police Constable': X('delhi-police-constable', 'Delhi Police Constable', 'state-exams'), 'UPSSSC PET': X('upsssc-pet', 'UPSSSC PET', 'state-exams'),
 'UPSSSC Junior Assistant': X('upsssc-junior-assistant', 'UPSSSC Junior Assistant', 'state-exams'), 'Allahabad High Court (Group D)': X('allahabad-high-court', 'Allahabad High Court', 'state-exams'),
 'Allahabad High Court (Group C)': X('allahabad-high-court', 'Allahabad High Court', 'state-exams'), 'Allahabad High Court (Stenographer)': X('allahabad-high-court', 'Allahabad High Court', 'state-exams'),
 'BPSC': X('bpsc', 'BPSC', 'civil-services'), 'UPPSC': X('uppsc', 'UPPSC', 'civil-services'), 'WBPSC': X('wbpsc', 'WBPSC', 'civil-services'), 'MPPSC': X('mppsc', 'MPPSC', 'civil-services'), 'UPSC': X('upsc', 'UPSC', 'civil-services'),
 'FMGE': X('fmge', 'FMGE', 'medical', real=True), 'INICET': X('ini-cet', 'INI-CET', 'medical'), 'NEET_PG': X('neet-pg', 'NEET PG', 'medical', marking={'correct': 4, 'wrong': -1}), 'NEET MDS': X('neet-mds', 'NEET MDS', 'medical'),
 'UPSC CMS': X('upsc-cms', 'UPSC CMS', 'medical'), 'GPAT': X('gpat', 'GPAT', 'medical'), 'NIPER': X('niper', 'NIPER JEE', 'medical'), 'Pharmacist': X('pharmacist', 'Pharmacist Exams', 'medical'), 'Drug Inspector': X('drug-inspector', 'Drug Inspector', 'medical'),
 'GATE': X('gate', 'GATE', 'gate'), 'ESE': X('ese-prelims', 'ESE Prelims', 'engineering-services'),
 'CSIR NET': X('csir-net', 'CSIR NET', 'science-pg'), 'IIT JAM': X('iit-jam', 'IIT JAM', 'science-pg'), 'TIFR': X('tifr', 'TIFR GS', 'science-pg'), 'JEST': X('jest', 'JEST', 'science-pg'),
 'CUET PG': X('cuet-pg', 'CUET PG', 'cuet', marking={'correct': 4, 'wrong': -1}), 'CUET UG Commerce': X('cuet-ug', 'CUET UG', 'cuet', marking={'correct': 5, 'wrong': -1}), 'CUET UG': X('cuet-ug', 'CUET UG', 'cuet', marking={'correct': 5, 'wrong': -1}),
 'BITSAT': X('bitsat', 'BITSAT', 'jee', marking={'correct': 3, 'wrong': -1}), 'JEE Advanced AAT': X('jee-advanced-aat', 'JEE Advanced AAT', 'jee'), 'MHT CET': X('mht-cet', 'MHT CET', 'jee'),
 'Board': X('board-exams', 'Board Exams', 'cbse'), 'CBSE Board': X('cbse-board', 'CBSE Board', 'cbse'), 'Uttar Pradesh State Board': X('up-board', 'UP Board', 'cbse'), 'Madhya Pradesh State Board': X('mp-board', 'MP Board', 'cbse'),
 'MP Board': X('mp-board', 'MP Board', 'cbse'), 'Bihar State Board': X('bihar-board', 'Bihar Board', 'cbse'), 'Bihar Board': X('bihar-board', 'Bihar Board', 'cbse'), 'Rajasthan State Board': X('rajasthan-board', 'Rajasthan Board', 'cbse'),
 'Jharkhand State Board': X('jharkhand-board', 'Jharkhand Board', 'cbse'), 'Maharashtra Board': X('maharashtra-board', 'Maharashtra Board', 'cbse'), 'Gujarat Board': X('gujarat-board', 'Gujarat Board', 'cbse'), 'Gujarat State Boards': X('gujarat-board', 'Gujarat Board', 'cbse'),
 'IB ACIO': X('ib-acio', 'IB ACIO', 'state-exams'), 'Haryana CET Group C & D': X('haryana-cet', 'Haryana CET', 'state-exams'),
 'AILET': X('ailet', 'AILET', 'more', marking=Q25), 'CLAT': X('clat', 'CLAT', 'more'), 'CAT': X('cat', 'CAT', 'more', marking={'correct': 3, 'wrong': -1}), 'IPMAT': X('ipmat', 'IPMAT', 'more'), 'UCEED': X('uceed', 'UCEED', 'more'), 'NIFT': X('nift', 'NIFT', 'more'), 'NID': X('nid', 'NID DAT', 'more'),
 'CA Foundation': X('ca-foundation', 'CA Foundation', 'more'), 'CA Final': X('ca-final', 'CA Final', 'more'), 'CA Intermediate': X('ca-intermediate', 'CA Intermediate', 'more'), 'CSEET': X('cseet', 'CSEET', 'more'), 'CS Executive': X('cs-executive', 'CS Executive', 'more'),
}
PACE = {'ssc': 45, 'railways': 45, 'banking': 45, 'state-exams': 45, 'defence': 50, 'teaching': 60, 'medical': 60, 'civil-services': 72, 'cuet': 60, 'cbse': 90, 'gate': 120, 'science-pg': 120, 'engineering-services': 72, 'jee': 108, 'more': 75}
GROUPS = {'state-exams': 'Police & Govt Jobs', 'science-pg': 'CSIR NET & IIT JAM', 'more': 'Law, MBA, Design & more'}
RENAME = {'cbse': 'School Boards', 'medical': 'Medical & Pharmacy', 'banking': 'Banking & Insurance', 'civil-services': 'UPSC & State PSC', 'teaching': 'Teaching & NET', 'gate': 'GATE', 'engineering-services': 'Engineering Services'}
VAGUE = {'JEE', 'NVS', 'AIIMS', 'Applied Skills', 'Applied Knowledge', 'OLETS', 'OMETs', 'NBHM', 'ISSO', 'PW Academy'}     # too vague to be an exam page, or not an exam
PCAT = {'Xylem': 'School', 'Vernacular': 'Regional Language', 'NEET-JEE': 'JEE and NEET', 'CSIR NET/IIT JAM': 'CSIR NET and IIT JAM', 'CSIR NET/JRF': 'CSIR NET and IIT JAM', 'AE/JE': 'AE and JE', 'JAIIB/CAIIB': 'JAIIB and CAIIB'}
LIVE = {'JEE Mains', 'JEE Advanced', 'NEET'}
SUBJ = {'maths': ('mathematics', 'Mathematics'), 'math': ('mathematics', 'Mathematics'), 'हिंदी': ('hindi', 'Hindi'), 'हिन्दी': ('hindi', 'Hindi'), 'संस्कृतम्': ('sanskrit', 'Sanskrit'), 'संस्कृत': ('sanskrit', 'Sanskrit')}
RESERVED = {'past-years', 'room', 'search', 'login', 'credits', 'test-series', 'test-analysis', 'qc', 'assets', 'photos', 'exam-logos', 'sample-images', 'data', 'pyq', 'practice', 'qimg'}
# Names the owner does not want on the site, and other test-prep brands. People and science terms that merely share a word stay (Narayana Guru, Chaitanya, Van Allen is held back with the rest of "allen" to be safe).
BRAND = re.compile(r"\b(?:allen(?!['’]s\s+(?:rule|law))|physics\s*wallah|unacademy|byju['’]?s?|vedantu|testbook|embibe|doubtnut|toppr|fiitjee|examside|examgoal|mathongo|careers360|adda\s*247|gradeup|oliveboard)\b", re.I)
PW = re.compile(r"(?<![A-Za-z0-9])P\.?W\.?(?![A-Za-z0-9])")
URL = re.compile(r'(?:https?://|www\.)[^\s<"]+')
def unlink(h):
    """Outside links: keep the words, drop the link; bare web addresses typed into the text go."""
    if not h or ('http' not in h and '<a' not in h and 'www.' not in h): return h
    h = re.sub(r'<a\b[^>]*>([\s\S]*?)</a>', lambda m: '' if re.match(r'\s*(https?://|www\.)', m.group(1)) else m.group(1), h, flags=re.I)
    return re.sub(r'(?<!["=/\w])(?:https?://|www\.)[^\s<"]+', '', h)

REFAILED = set(json.load(open(HERE + '/recheck-failed.json'))) if os.path.exists(HERE + '/recheck-failed.json') else set()   # failed the re-check after link removal
status = {}
for f in sorted(glob.glob(os.path.join(HERE, 'bulk*/part*/qc.json'))):
    for k, v in json.load(open(f)).items(): status[k] = v
meta = {m['id']: m for m in json.load(open(HERE + '/bulk/meta.json')) + json.load(open(HERE + '/bulk2/meta.json'))}
BLOCKED = set(json.load(open(os.path.join(REPO, 'content/image-blocked.json'))))     # another company's mark, colour pictures of unknown origin, blanks
IMG = {k: v for k, v in json.load(open(os.path.join(REPO, 'content/image-map.json'))).items() if v not in BLOCKED}
site = {q['id'] for q in json.load(open(os.path.join(REPO, 'content/questions.json')))}
cat = json.load(open(os.path.join(REPO, 'src/data/catalog.json'))); have = {e['id']: e for e in cat['exams']}
skip = collections.Counter(); by_exam = collections.defaultdict(list); info = {}; chap = collections.defaultdict(dict); changed = []; seen_text = {}; merged = collections.Counter(); unmapped = collections.Counter(); per_cat = collections.Counter()
FIXED = {k for f in glob.glob(HERE + '/bulk[34]/part*/qc.json') for k in json.load(open(f))}     # corrected copies replace the rejected originals
for f in sorted(glob.glob(os.path.join(HERE, 'bulk*/part*/questions.json'))):
    for q in json.load(open(f)):
        qid = q['id']; m = meta[qid]; st = status.get(qid)
        if qid in FIXED and not re.search(r'/bulk[34]/', f): continue
        if not st or st['status'] == 'fail' or qid in REFAILED: skip['failed the check'] += 1; continue
        tags = [re.sub(r'\s+', ' ', t.replace('\xa0', ' ')).strip() for t in m['exam'].split('|')]; tags = [t for t in tags if t]
        if qid in site: skip['already in JEE Main, JEE Advanced or NEET'] += 1; continue
        tags = [t for t in tags if t not in LIVE]     # what the first import left out is often tagged wrongly (English questions tagged NEET): practice sets, never the exam itself
        tags = [t for t in tags if not t.startswith('No exam') and not t.startswith('unknown')]
        tags = [t for t in tags if t not in VAGUE]; practice = not tags
        blob = json.dumps([q['content'], q['options'], q['solution'], q.get('passage')], ensure_ascii=False)
        pics = {x.replace('&amp;', '&') for x in re.findall(r'<img[^>]+src=\\?"([^"\\]+)', blob)}
        if '<svg' in blob or len(pics) > 2: skip['has more than two images (needs separate image storage)'] += 1; continue
        if any(x not in IMG for x in pics): skip['an image did not pass the image check'] += 1; continue
        L = 'english' if 'english' in q['content'] else next(iter(q['content']), None)
        if not L: skip['question text empty'] += 1; continue
        if practice:
            c = PCAT.get(m['category'], m['category']); c = 'Mixed' if not c or c.startswith('(no') else c
            ex = X(slug(c) + '-practice', c + ' Practice', 'more')
        else: tag = tags[0]; ex = EXAMS.get(tag)
        if not ex:
            unmapped[tag] += 1; eid = slug(tag)
            if not eid or eid in RESERVED: skip['exam name cannot be used in an address'] += 1; continue
            ex = X(eid, tag, 'more')
        before = json.dumps([q['content'], q['options'], q['solution'], q.get('passage')], ensure_ascii=False)
        for l in list(q['content']): q['content'][l] = unlink(q['content'][l])
        for l in list(q['solution']): q['solution'][l] = unlink(q['solution'][l])
        for l in q['options']:
            for o in q['options'][l]: o['html'] = unlink(o['html'])
        for l in list(q.get('passage') or {}): q['passage'][l] = unlink(q['passage'][l])
        after = json.dumps([q['content'], q['options'], q['solution'], q.get('passage')], ensure_ascii=False)
        plain = text(after)
        if URL.search(plain) or '<a ' in after: skip['outside link still in the text'] += 1; continue
        if BRAND.search(plain) or PW.search(TAG.sub(' ', after)): skip['names another coaching or test-prep brand'] += 1; continue
        sol = q['solution'].get(L) or q['solution'].get('english') or ''
        if not q.get('noSolution') and not text(sol) and '\\(' not in sol and '<img' not in sol: skip['solution is empty'] += 1; continue     # a short solution is still a solution
        if not text(q['content'][L]) and '\\(' not in q['content'][L]: skip['question text empty'] += 1; continue
        key = (ex['id'], hashlib.sha1((text(q['content'][L]).lower() + '|' + '|'.join(text(o['html']).lower() for o in q['options'].get(L, []))).encode()).hexdigest())
        if key in seen_text:
            # the same question again: one page, showing every year it was asked; a copy with a solution lends it to one without
            o = seen_text[key]; y2 = int(m['year']) if m['year'] and 1950 <= int(m['year']) <= 2026 and not practice else None
            ys = {o['year'], y2, *o.get('alsoYears', [])} - {None}
            if y2 and y2 != o['year'] and y2 not in o.get('alsoYears', []): merged['another year added'] += 1
            if ys and o.get('kind') != 'practice': o['year'] = max(ys); also = sorted(ys - {o['year']}, reverse=True); o.update({'alsoYears': also} if also else {})
            if o.get('noSolution') and not q.get('noSolution'): o['solution'] = q['solution']; o.pop('noSolution'); merged['solution found in a repeat'] += 1
            skip['repeat of a question already on this exam (years merged)'] += 1; continue
        sub = re.sub(r'\s+', ' ', m['subject'].replace('\u200d', '')).strip(); ch = re.sub(r'\s+', ' ', m['chapter']).strip(); y = int(m['year']) if m['year'] and 1950 <= int(m['year']) <= 2026 else None
        if not sub or sub.startswith('(no'): sid, sname, cid, cname, unit = 'mixed', 'Mixed PYQs', f'papers-{y}' if y else 'year-not-tagged', f'{y} papers' if y else 'Year not tagged', 'Not yet sorted by chapter'
        else:
            sid, sname = SUBJ.get(sub.lower(), (name_id(sub), sub if not sub.isupper() or len(sub) <= 4 else sub.title())); unit = 'All chapters'
            if not ch or ch.startswith('(no'): cid, cname = 'mixed-questions', 'Mixed questions'
            else: cid, cname = name_id(ch), ch
        if not sid or not cid or sid in RESERVED or re.match(r'class-\d+$', sid): skip['subject or chapter name cannot be used in an address'] += 1; continue
        e0 = have.get(ex['id']); mark = ex.get('marking') or (e0 or {}).get('marking') or M1
        out = {'id': qid, 'exam': ex['id'], 'category': ex['group'], 'year': y, 'shift': '', 'paperDate': None, 'subject': sid, 'chapter': cid, 'topic': '' if m['topic'].startswith('(no') else m['topic'].strip(), 'type': q['type'], 'verified': False,
               'content': q['content'], 'options': q['options'], 'answer': q['answer'], 'solution': q['solution'], 'marking': None if q['type'] == 'other' else mark}
        if q.get('passage'): out['passage'] = q['passage']
        if practice: out['kind'] = 'practice'; out['year'] = None
        if after != before: changed.append(out)
        if q.get('noSolution'): out['noSolution'] = True
        seen_text[key] = out
        by_exam[ex['id']].append(out); info.setdefault(ex['id'], ex); per_cat[m['category']] += 1
        chap[ex['id']].setdefault((sid, sname, unit), {}).setdefault(cid, cname)
# near-duplicate chapter names inside a subject (Antonym / Antonyms, Preposition / Prepositions): fold the smaller into the bigger
cnt = collections.Counter((q['exam'], q['subject'], q['chapter']) for l in by_exam.values() for q in l); remap = {}
for (e, sj, c) in list(cnt):
    for suf in ('s', 'es'):
        other = (e, sj, c + suf)
        if other in cnt and (e, sj, c) not in remap and other not in remap:
            keep, drop = ((e, sj, c), other) if cnt[(e, sj, c)] >= cnt[other] else (other, (e, sj, c))
            remap[drop] = keep[2]
for l in by_exam.values():
    for q in l:
        t = remap.get((q['exam'], q['subject'], q['chapter']))
        if t: q['chapter'] = t
for eid, d in chap.items():
    for (sid, sname, unit), cs in d.items():
        for cid in list(cs):
            if (eid, sid, cid) in remap: del cs[cid]
print('near-duplicate chapters folded', len(remap))
# exams with fewer than 30 questions share one page, each under its own name as the subject
few = [e for e, l in by_exam.items() if len(l) < 30]
if few:
    info['other-exams'] = X('other-exams', 'Other Exams', 'more')
    for e in few:
        n = info[e]['name']; sid = slug(n) or 'exam'; names = {(k[0], c): v for k, cs in chap[e].items() for c, v in cs.items()}
        for q in by_exam.pop(e):
            cid = q['chapter']; cname = names.get((q['subject'], cid), cid)
            q['exam'] = 'other-exams'; q['category'] = 'more'; q['subject'] = sid
            by_exam['other-exams'].append(q); chap['other-exams'].setdefault((sid, n, 'All chapters'), {}).setdefault(cid, cname)
        chap.pop(e, None)
small = {e for e, l in by_exam.items() if len(l) < 5}
for e in small: skip['exam with fewer than 30 usable questions'] += len(by_exam[e])
total = sum(len(l) for e, l in by_exam.items() if e not in small)
print('TO ADD', total, '| exams', len(by_exam) - len(small), '| chapters', sum(len(cs) for e in by_exam if e not in small for cs in chap[e].values()), '| changed after link removal (re-check these)', len(changed))
print('merged', dict(merged))
print('left out:'); [print(f'  {n:7d}  {k}') for k, n in skip.most_common()]
print('unmapped tags (filed under their own name in "more")', unmapped.most_common(40))
bg = collections.Counter(); [bg.update({info[e]['group']: len(l)}) for e, l in by_exam.items() if e not in small]; print('by group', bg.most_common())
print('exams:'); [print(f'  {len(l):6d}  {e:28s} {info[e]["name"]:28s} {info[e]["group"]:20s} subj {len(chap[e]):3d} chap {sum(len(c) for c in chap[e].values()):4d} years {len({q["year"] for q in l if q["year"]}):2d} noyear {sum(1 for q in l if not q["year"]):5d}') for e, l in sorted(by_exam.items(), key=lambda x: -len(x[1])) if e not in small]
json.dump({'added_ids': [q['id'] for e, l in by_exam.items() if e not in small for q in l], 'skip': dict(skip), 'per_category': dict(per_cat)}, open(HERE + '/import-result.json', 'w'))
if DRY: sys.exit(0)

# ── write: questions per exam, catalogue (light entries in the app, chapter lists as data) ──
more = os.path.join(REPO, 'content/more'); os.makedirs(more, exist_ok=True)
for f in glob.glob(more + '/*.json'): os.remove(f)
catmore = {}; groups = {g['id']: g for g in cat['groups']}
for gid, gname in GROUPS.items():
    if gid not in groups: g = {'id': gid, 'name': gname, 'exams': []}; cat['groups'].append(g); groups[gid] = g
for gid, gname in RENAME.items(): groups[gid]['name'] = gname
# empty branch placeholders are replaced by the one GATE page the questions are filed under
for old in ('gate-cse', 'gate-ece', 'gate-ee', 'gate-me', 'gate-ce'):
    if old in have and not have[old].get('subjects'): cat['exams'].remove(have.pop(old)); groups['gate']['exams'].remove(old)
for eid, l in sorted(by_exam.items(), key=lambda x: -len(x[1])):
    if eid in small: continue
    ex = info[eid]; e = have.get(eid)
    if not e: e = {'id': eid, 'group': ex['group'], 'name': ex['name']}; cat['exams'].append(e); have[eid] = e; groups[ex['group']]['exams'].append(eid)
    e.pop('subjects', None); e['lazy'] = True; e['paperwise'] = False; e['count'] = len(l)
    e['marking'] = ex.get('marking') or e.get('marking') or M1
    if not (ex.get('marking') or ex.get('real')): e['practiceMarking'] = True
    e.setdefault('secondsPerQuestion', PACE.get(e['group'], 60)); e['languages'] = sorted({k for q in l for k in q['content']})
    subs = {}
    for (sid, sname, unit), cs in chap[eid].items():
        s = subs.setdefault(sid, {'id': sid, 'name': sname, 'units': [{'name': unit, 'chapters': []}]})
        have_c = {c['id'] for c in s['units'][0]['chapters']}
        s['units'][0]['chapters'] += [{'id': cid, 'name': cn} for cid, cn in cs.items() if cid not in have_c]
    for s in subs.values(): s['units'][0]['chapters'].sort(key=lambda c: (c['id'].startswith('papers-') and -int(c['id'][7:]) or 0, c['name'].lower()))
    catmore[eid] = sorted(subs.values(), key=lambda s: (s['id'] == 'mixed', s['name'].lower()))
    json.dump(l, open(f'{more}/{eid}.json', 'w'), ensure_ascii=False)
# biggest exams first inside each group, exams without questions last
n_of = lambda i: have[i].get('count', 10**9 if have[i].get('subjects') else 0)
for g in cat['groups']: g['exams'].sort(key=lambda i: -n_of(i))
json.dump(cat, open(os.path.join(REPO, 'src/data/catalog.json'), 'w'), indent=1, ensure_ascii=False)
json.dump(catmore, open(os.path.join(REPO, 'content/catalog-more.json'), 'w'), ensure_ascii=False)
rc = HERE + '/recheck'; os.makedirs(rc, exist_ok=True)
json.dump(changed, open(rc + '/questions.json', 'w'), ensure_ascii=False); open(rc + '/qc.json', 'w').write('{}'); open(rc + '/qc-review.json', 'w').write('{}')
print('written', total, 'questions,', len(catmore), 'exam files; catalogue updated;', len(changed), 'questions queued for a re-check')
