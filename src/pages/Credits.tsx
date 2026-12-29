import credits from '../data/photo-credits.json';
import { Breadcrumb } from '../components/ui';

export function Credits() {
  return (
    <div className="page narrow">
      <Breadcrumb items={[{ label: 'Photo credits' }]} />
      <h1>Photo credits</h1>
      <p className="lead">Thank you to the photographers. Photos are cropped to fit.</p>
      <div className="card list credits">{credits.map((c: { file: string; title: string; author: string; license: string; url: string }) => (
        <a key={c.file} href={c.url} target="_blank" rel="noreferrer"><b>{c.title}</b><span>{c.author} · {c.license}</span></a>
      ))}</div>
    </div>
  );
}
