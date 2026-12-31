// Small Room pieces used by shared components (question card, site header).
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Icon, Modal } from '../../components/ui';
import { toast, useStore } from '../../lib/store';
import type { User } from '../../lib/room';

/** Note icon on a question card: one private note per question, stored under 'notes'. */
export function NoteButton({ questionId }: { questionId: string }) {
  const [notes, setNotes] = useStore<Record<string, string>>('notes', {});
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const has = !!notes[questionId];
  const save = () => { const next = { ...notes }; if (draft.trim()) next[questionId] = draft.trim(); else delete next[questionId]; setNotes(next); setOpen(false); toast(draft.trim() ? 'Note saved — find it in PYQ Party › Notes' : 'Note removed'); };
  return (
    <>
      <button className={`icon-btn ${has ? 'note-btn-on' : ''}`} title={has ? 'Edit your note' : 'Add a note'} aria-label={has ? 'Edit your note' : 'Add a note'} onClick={() => { setDraft(notes[questionId] ?? ''); setOpen(true); }}><Icon name="note" /></button>
      {open && (
        <Modal title="Your note on this question" onClose={() => setOpen(false)} footer={<><button className="btn" onClick={() => setOpen(false)}>Cancel</button><button className="btn primary" onClick={save}>Save note</button></>}>
          <textarea className="input" rows={5} autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="The trick, the mistake you made, a formula to remember…" aria-label="Note" />
          <p className="muted small">Only you can see this. Clear the text and save to delete the note.</p>
        </Modal>
      )}
    </>
  );
}

/** Header slot: "Log in" when logged out, the student's avatar and name when logged in. */
export function UserLink({ className = 'btn small only-desktop' }: { className?: string }) {
  const [user] = useStore<User | null>('user', null);
  const loc = useLocation();
  if (!user || user.guest) return <Link className={className} to={loc.pathname === '/login' ? '/login' : `/login?next=${encodeURIComponent(loc.pathname + loc.search)}`}>Log in</Link>;
  const ini = user.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  return <Link className={className} to="/pyq-party/dashboard" title="My progress"><span className="rm-avatar rm-avatar-sm">{ini}</span>{user.name.split(' ')[0]}</Link>;
}
