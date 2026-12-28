import { Link, useSearchParams } from 'react-router-dom';
import { search } from '../data';
import { SearchBox } from '../components/Layout';
import { RichHtml } from '../components/RichHtml';
import { Empty } from '../components/ui';

export default function SearchPage() {
  const [sp] = useSearchParams();
  const q = sp.get('q') ?? '';
  const hits = search(q);
  return (
    <div className="page narrow">
      <h1>Search</h1>
      <SearchBox big autoFocus initial={q} key={q} />
      {q && <p className="muted">{hits.length} result{hits.length === 1 ? '' : 's'} for “{q}”</p>}
      {q && hits.length === 0 && <Empty title="Nothing matched">Try a chapter name such as “Kinematics” or an exam such as “NEET”.</Empty>}
      <div className="card list">
        {hits.map((h, i) => (
          <Link key={i} to={h.url} className="qrow">
            <span className={`chip ${h.kind === 'question' ? '' : 'good'}`}>{h.kind}</span>
            <span className="qrow-body">{h.html ? <RichHtml html={h.html} className="qrow-text" /> : <b>{h.title}</b>}<span className="muted small">{h.sub}</span></span>
          </Link>
        ))}
      </div>
    </div>
  );
}
