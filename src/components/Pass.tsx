// The one pass that unlocks everything: a sheet offered on the 2nd and 3rd visit, and a quiet strip on the pages it helps with.
// Prices can differ by place (a price test run by the API); a student is always charged exactly the price on the button.
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { PASS_ASK_ON_VISITS, PASS_NAME, PASS_UNLOCKS } from '../config';
import { buyPass, passPrice, passReady, readPass, restorePass, type Place } from '../lib/live';
import { readStore, toast, useStore, writeStore } from '../lib/store';
import { Icon, Modal } from './ui';

export function PassSheet({ place, onClose }: { place: Place; onClose: () => void }) {
  const [p, setP] = useState<{ rupees: number; days: number } | null>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [old, setOld] = useState(false); const [id, setId] = useState('');
  useEffect(() => { passPrice(place).then(setP).catch(() => setErr('The price could not load. Please try again later.')); }, [place]);
  const run = async (f: () => Promise<boolean>) => { setBusy(true); setErr(''); try { if (await f()) { toast('Your pass is active. Everything is open.'); onClose(); } } catch (e) { setErr((e as Error).message); } setBusy(false); };
  return (
    <Modal title={PASS_NAME} onClose={onClose}>
      <div className="pass-sheet">
        <h2>One pass. Everything open.</h2>
        <ul>{PASS_UNLOCKS.map((u) => <li key={u}><Icon name="check" size={16} />{u}</li>)}</ul>
        {p && <p className="pass-price"><b>₹{p.rupees}</b><span>one payment · {p.days === 365 ? '1 year' : `${p.days} days`} · does not renew by itself</span></p>}
        {err && <p className="pass-err" role="alert">{err}</p>}
        <button className="btn pass-buy" disabled={!p || busy} onClick={() => run(() => buyPass(place, p!.rupees))}>{busy ? 'Please wait…' : p ? `Get the pass · ₹${p.rupees}` : 'Loading price…'}</button>
        <button className="pass-later" onClick={onClose}>Not now, keep practising</button>
        {old ? <form className="pass-old" onSubmit={(e) => { e.preventDefault(); run(async () => { await restorePass(id.trim()); return true; }); }}><input className="input" value={id} onChange={(e) => setId(e.target.value)} placeholder="Payment ID, starts with pay_" aria-label="Payment ID" /><button className="btn" disabled={busy || !id.trim()}>Restore</button></form> : <button className="pass-later" onClick={() => setOld(true)}>I already paid</button>}
      </div>
    </Modal>
  );
}

/** Counts visits (a new one after 30 quiet minutes) and offers the pass once on the chosen ones, never on top of a test or a login. */
export function PassPrompt() {
  const { pathname } = useLocation(); const [due, setDue] = useState(false); const [open, setOpen] = useState(false);
  useEffect(() => {
    const v = readStore('visits', { n: 0, at: 0, asked: [] as number[] }); const fresh = Date.now() - v.at > 30 * 60000; const n = fresh ? v.n + 1 : v.n;
    writeStore('visits', { ...v, n, at: Date.now() }); if (passReady && !readPass() && PASS_ASK_ON_VISITS.includes(n) && !v.asked.includes(n)) setDue(true);
  }, []);
  const quiet = /\/test(\/|$)|^\/login/.test(pathname);
  useEffect(() => { if (!due || quiet) return; const t = setTimeout(() => { const v = readStore('visits', { n: 0, at: 0, asked: [] as number[] }); writeStore('visits', { ...v, asked: [...v.asked, v.n] }); setDue(false); setOpen(true); }, 12000); return () => clearTimeout(t); }, [due, quiet]);
  return open ? <PassSheet place="visit" onClose={() => setOpen(false)} /> : null;
}

export function PassStrip({ place, text }: { place: Place; text: string }) {
  const [open, setOpen] = useState(false); useStore('pass', null);
  if (!passReady || readPass()) return null;
  return <><button className="pass-strip" onClick={() => setOpen(true)}><Icon name="bolt" size={18} /><span>{text}</span><b>See the pass</b></button>{open && <PassSheet place={place} onClose={() => setOpen(false)} />}</>;
}
