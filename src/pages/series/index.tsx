import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { LANG_LABEL, getExam, getGroup, getGroups } from '../../data';
import { getFaq, getKinds, getSeries, getSeriesList, kindLabel, rupees, startsAt, totalTests, type Series, type SeriesTest, type TestKind } from '../../data/series';
import { Breadcrumb, Empty, Icon } from '../../components/ui';
import { toast } from '../../lib/store';
import { CountUp, Marquee, Reveal } from '../../components/motion';
import './series.css';

const STATUS: Record<Series['status'], { label: string; cls: string }> = {
  live: { label: 'Live now', cls: 'good' }, upcoming: { label: 'Upcoming', cls: 'warn' }, completed: { label: 'Completed', cls: '' },
};
const langs = (s: Series) => s.languages.map((l) => LANG_LABEL[l] ?? l).join(' + ');

function useNow() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  return now;
}
function Countdown({ at, now }: { at: number; now: number }) {
  const s = Math.max(0, Math.floor((at - now) / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const parts: [number, string][] = d > 0 ? [[d, 'd'], [h, 'h'], [m, 'm']] : [[h, 'h'], [m, 'm'], [sec, 's']];
  return <span className="ts-countdown" aria-label="Starts in">{parts.map(([v, u]) => <span key={u}><b>{String(v).padStart(2, '0')}</b>{u}</span>)}</span>;
}
const fmtWhen = (at: number) => new Date(at).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

function Price({ s }: { s: Series }) {
  if (s.price === 0) return <span className="ts-price"><b>Free</b></span>;
  return <span className="ts-price"><b>{rupees(s.price)}</b>{s.mrp > s.price && <><s>{rupees(s.mrp)}</s><span className="chip good">{Math.round((1 - s.price / s.mrp) * 100)}% off</span></>}</span>;
}

function SeriesCard({ s }: { s: Series }) {
  return (
    <div className="card ts-card">
      <div className="ts-card-top">
        <span className={`chip ${STATUS[s.status].cls}`}>{s.status === 'live' && <i className="ts-live-dot" />}{STATUS[s.status].label}</span>
        <span className="chip">{getExam(s.exam)?.name ?? s.exam}</span>
        {s.price === 0 && <span className="chip good">Free</span>}
      </div>
      <Link to={`/test-series/${s.id}`} className="ts-card-name">{s.name}</Link>
      <p className="muted small">{s.tagline}</p>
      <div className="ts-card-facts">
        <span><b>{totalTests(s)}</b><i>tests</i></span>
        <span><b>{s.questions.toLocaleString('en-IN')}</b><i>questions</i></span>
        <span><b>{langs(s)}</b><i>languages</i></span>
      </div>
      {s.price > 0 && <div className="ts-pertest"><Icon name="bolt" size={14} />Works out to {rupees(Math.round((s.price / totalTests(s)) * 10) / 10)} a test{s.tests.some((t) => t.free) ? ` · ${s.tests.filter((t) => t.free).length} free to try first` : ''}</div>}
      <div className="ts-card-foot">
        <Price s={s} />
        <Link className="btn primary small" to={`/test-series/${s.id}`}>View series</Link>
      </div>
    </div>
  );
}

export function SeriesLanding() {
  const [sp, setSp] = useSearchParams();
  const all = getSeriesList();
  const examParam = sp.get('exam');
  const exam = getExam(examParam ?? undefined);
  const [group, setGroup] = useState<string>(sp.get('group') ?? exam?.group ?? 'all');
  const [pay, setPay] = useState<'all' | 'free' | 'paid'>('all');
  const groups = getGroups().filter((g) => all.some((s) => s.group === g.id));
  const list = all.filter((s) => (group === 'all' || s.group === group) && (!exam || group !== exam.group || s.exam === exam.id || true) && (pay === 'all' || (pay === 'free') === (s.price === 0)));
  const sorted = exam ? [...list].sort((a, b) => Number(b.exam === exam.id) - Number(a.exam === exam.id)) : list;
  const inside = getKinds().map((k) => ({ ...k, n: all.reduce((n, s) => n + (s.inside[k.id] ?? 0), 0) }));
  const pick = (g: string) => { setGroup(g); if (examParam) setSp({}, { replace: true }); };
  return (
    <div className="ts-landing">
      <section className="ts-hero">
        <div className="ts-hero-in">
          <div>
            <span className="ts-eyebrow"><i className="ts-live-dot" />Test series 2027 · {all.filter((x) => x.status === 'live').length} live now</span>
            <h1>Mock tests that tell you <em>exactly where the marks went.</em></h1>
            <p className="lead">Full mocks, part tests, chapter tests and real past papers on the exam interface, each followed by a nine-view analysis of your attempt.</p>
            <div className="actions ts-cta">
              <a className="btn big ts-btn-white" href="#series">Browse test series</a>
              <Link className="btn big ts-btn-ghost" to="/past-years/jee/jee-main/physics/kinematics/test?n=10"><Icon name="play" />Try a free test</Link>
            </div>
          </div>
          <div className="ts-hero-stats">
            <div className="ts-glass"><i>Tests available</i><b><CountUp value={all.reduce((n, x) => n + totalTests(x), 0)} /></b></div>
            <div className="ts-glass"><i>Questions</i><b><CountUp value={all.reduce((n, x) => n + x.questions, 0) / 1000} decimals={1} suffix="k" /></b></div>
            <div className="ts-glass"><i>Students enrolled</i><b><CountUp value={Math.round(all.reduce((n, x) => n + x.students, 0) / 1000)} suffix="k" /></b></div>
            <div className="ts-glass"><i>Views in every analysis</i><b><CountUp value={9} /></b></div>
          </div>
        </div>
        <Marquee speed={55}>
          {all.flatMap((x) => x.tests.slice(0, 4).map((t) => <Link key={x.id + t.id} to={`/test-series/${x.id}`} className="ts-pill"><span>{t.questions}Q</span>{getExam(x.exam)?.name} · {t.name.split(' · ')[0]}</Link>))}
        </Marquee>
      </section>
      <div className="page">

      <section id="series">
        <h2>All test series</h2>
        {exam && <p className="muted small">Showing {getGroup(exam.group)?.name} series first for {exam.name}. <button className="ts-linkbtn" onClick={() => pick('all')}>Show everything</button></p>}
        <div className="ts-filters">
          <div className="chip-row">
            <button className={`chip-link ${group === 'all' ? 'on' : ''}`} onClick={() => pick('all')}>All exams<span className="count">{all.length}</span></button>
            {groups.map((g) => <button key={g.id} className={`chip-link ${group === g.id ? 'on' : ''}`} onClick={() => pick(g.id)}>{g.name}<span className="count">{all.filter((s) => s.group === g.id).length}</span></button>)}
          </div>
          <div className="seg" role="group" aria-label="Price">
            {(['all', 'free', 'paid'] as const).map((p) => <button key={p} className={pay === p ? 'on' : ''} onClick={() => setPay(p)}>{p === 'all' ? 'All' : p === 'free' ? 'Free' : 'Paid'}</button>)}
          </div>
        </div>
        {sorted.length === 0 ? <Empty title="No series match these filters">Try another exam group, or switch back to All.</Empty> : <div className="grid ts-grid">{sorted.map((s) => <SeriesCard key={s.id} s={s} />)}</div>}
      </section>

      <section>
        <h2>What’s inside</h2>
        <div className="ts-inside">
          {inside.map((k, i) => <Reveal key={k.id} delay={i * 70}><div className="card ts-inside-card"><b><CountUp value={k.n} /></b><span className="ts-inside-label">{k.label}</span><span className="muted small">{k.blurb}</span></div></Reveal>)}
        </div>
      </section>

      <section className="ts-faq">
        <h2>Questions people ask</h2>
        <div className="card">
          {getFaq().map((f, i) => <details key={i} className="ts-faq-item" open={i === 0}><summary>{f.q}<Icon name="down" size={16} /></summary><p className="muted">{f.a}</p></details>)}
        </div>
      </section>
      </div>
    </div>
  );
}

function TestAction({ t, owned, onBuy }: { t: SeriesTest; owned: boolean; onBuy: () => void }) {
  const unlocked = owned || t.free;
  if (t.state === 'scheduled') return <span className="btn small disabled"><Icon name="clock" size={14} />Scheduled</span>;
  if (t.state === 'locked' && !unlocked) return <button className="btn small" onClick={onBuy}><Icon name="lock" size={14} />Locked</button>;
  if (t.state === 'analysed') return <Link className="btn small" to="/test-analysis/sample/overview"><Icon name="chart" size={14} />View analysis</Link>;
  const go = () => toast('Full-length series tests open in the same test player as the free chapter tests. Mocked in this preview.');
  if (t.state === 'resume') return <button className="btn small primary" onClick={go}>Resume</button>;
  return <button className="btn small primary" onClick={go}>Attempt</button>;
}

export function SeriesPage() {
  const { series: id } = useParams();
  const s = getSeries(id);
  const now = useNow();
  const [tab, setTab] = useState<TestKind | 'all'>('all');
  const [owned, setOwned] = useState(false);
  if (!s) return <div className="page"><Empty title="We could not find that test series"><Link to="/test-series">See all test series</Link></Empty></div>;
  const isOwned = owned || s.price === 0;
  const buy = () => { setOwned(true); toast(`Payment is mocked — “${s.name}” is now unlocked for this visit.`); };
  const kinds = getKinds().filter((k) => s.tests.some((t) => t.kind === k.id));
  const upcoming = s.tests.filter((t) => t.inHours != null).sort((a, b) => a.inHours! - b.inHours!);
  const tests = s.tests.filter((t) => tab === 'all' || t.kind === tab);
  return (
    <div className="page">
      <Breadcrumb items={[{ label: 'Test Series', to: '/test-series' }, { label: s.name }]} />
      <div className="ts-detail">
        <div>
          <div className="ts-card-top"><span className={`chip ${STATUS[s.status].cls}`}>{s.status === 'live' && <i className="ts-live-dot" />}{STATUS[s.status].label}</span><span className="chip">{getExam(s.exam)?.name ?? s.exam}</span><span className="chip">{langs(s)}</span></div>
          <h1>{s.name}</h1>
          <p className="lead">{s.tagline}</p>
          <div className="stat-tiles ts-detail-tiles">
            <div className="tile"><i>Tests</i><b><CountUp value={totalTests(s)} /></b></div>
            <div className="tile"><i>Questions</i><b><CountUp value={s.questions} /></b></div>
            <div className="tile"><i>Students</i><b><CountUp value={s.students / 1000} decimals={1} suffix="k" /></b></div>
            <div className="tile"><i>Free tests</i><b>{s.price === 0 ? 'All' : s.tests.filter((t) => t.free).length}</b></div>
          </div>
          <h2>Highlights</h2>
          <ul className="ts-highlights">{s.highlights.map((h) => <li key={h}><Icon name="check" />{h}</li>)}</ul>
        </div>
        <aside className="card ts-buy">
          <Price s={s} />
          {isOwned ? <span className="verdict good"><Icon name="check" />{s.price === 0 ? 'Free for everyone' : 'Unlocked'}</span> : <button className="btn primary big block" onClick={buy}>Buy this series</button>}
          {(() => { const done = s.tests.filter((t) => t.state === 'analysed').length; const free = s.tests.filter((t) => t.free && t.state === 'open')[0]; return (
            <div className="ts-progress"><div className="ts-progress-head"><span>Your progress</span><b>{done} of {totalTests(s)} tests</b></div><div className="meter"><span style={{ width: `${Math.max(2, (done / totalTests(s)) * 100)}%` }} /></div>
              {free && !isOwned && <span className="muted small">Not sure yet? “{free.name}” is free — take it and see the analysis before you pay.</span>}</div>); })()}
          <p className="muted small">{s.status === 'upcoming' && s.startsInHours ? <>Starts {fmtWhen(startsAt(s.startsInHours))}. </> : null}Valid until the exam is over, plus 30 days. 7-day refund.</p>
          <div className="ts-buy-inside">
            {getKinds().filter((k) => s.inside[k.id]).map((k) => <div key={k.id}><span>{k.label}</span><b>{s.inside[k.id]}</b></div>)}
          </div>
        </aside>
      </div>

      {upcoming.length > 0 && (
        <section>
          <h2>Coming up</h2>
          <div className="card list">
            {upcoming.map((t) => (
              <div key={t.id} className="ts-up-row">
                <div className="ts-up-main"><b>{t.name}</b><span className="muted small">{kindLabel(t.kind)} · {fmtWhen(startsAt(t.inHours!))} · {t.questions} questions · {t.minutes} min</span></div>
                <Countdown at={startsAt(t.inHours!)} now={now} />
                <button className="btn small" onClick={() => toast(`We’ll remind you before “${t.name}”. (Reminders are mocked.)`)}>Remind me</button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2>Tests in this series</h2>
        <div className="seg ts-tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>All <span className="count">{totalTests(s)}</span></button>
          {kinds.map((k) => <button key={k.id} role="tab" aria-selected={tab === k.id} className={tab === k.id ? 'on' : ''} onClick={() => setTab(k.id)}>{k.label} <span className="count">{s.inside[k.id] ?? 0}</span></button>)}
        </div>
        <div className="card list">
          {tests.map((t) => (
            <div key={t.id} className="ts-test-row">
              <div className="ts-up-main">
                <b>{t.name}</b>
                <span className="muted small">{kindLabel(t.kind)} · {t.questions} questions · {t.minutes} min{t.inHours != null ? ` · opens ${fmtWhen(startsAt(t.inHours))}` : ''}</span>
              </div>
              {t.free && s.price > 0 && <span className="chip good">Free</span>}
              {t.state === 'analysed' && <span className="chip">Attempted</span>}
              {t.state === 'resume' && <span className="chip warn">In progress</span>}
              <TestAction t={t} owned={isOwned} onBuy={() => toast('This test is part of the paid series. Use “Buy this series” to unlock (mocked).')} />
            </div>
          ))}
        </div>
        <p className="muted small">Showing {tests.length} sample tests. The full list of {tab === 'all' ? totalTests(s) : s.inside[tab] ?? 0} loads from the catalogue.</p>
      </section>
    </div>
  );
}
