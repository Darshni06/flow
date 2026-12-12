import { useEffect, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { addDays, key, parse } from '../lib/dates';
import { label } from '../lib/slots';

const WD = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat']];

export function Repeat({ s, k, onGo, close }) {
  const [wd, setWd] = useState([parse(k).getDay()]);
  const [until, setUntil] = useState(key(addDays(parse(k), 56)));
  const toggle = (n) => setWd(wd.includes(n) ? wd.filter((x) => x !== n) : [...wd, n]);
  return (
    <div className="modal" onClick={close}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h3>Repeat “{s.activity || 'this slot'}”</h3>
        <p className="muted small">{label(s)} — add it on these weekdays after {k}:</p>
        <div className="seg">
          {WD.map(([n, t]) => <button key={n} className={wd.includes(n) ? 'on Pending' : ''} onClick={() => toggle(n)}>{t}</button>)}
        </div>
        <label>Until<input type="date" value={until} onChange={(e) => setUntil(e.target.value)} /></label>
        <div className="row">
          <button className="primary" disabled={!wd.length || !until} onClick={() => { onGo(wd, until); close(); }}>Repeat</button>
          <button onClick={close}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

export function Templates({ uid, mkDay, mkWeek, apply, close }) {
  const [list, setList] = useState([]);
  const [name, setName] = useState('');
  useEffect(() => onSnapshot(collection(db, 'users', uid, 'templates'), (s) => setList(s.docs.map((d) => ({ id: d.id, ...d.data() })))), [uid]);

  const save = async (type) => {
    if (!name.trim()) return alert('Give the template a name first.');
    await addDoc(collection(db, 'users', uid, 'templates'), { name: name.trim(), type, clip: type === 'day' ? mkDay() : mkWeek() });
    setName('');
  };

  return (
    <div className="modal" onClick={close}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h3>Templates</h3>
        <label>Save what you see now as a template
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Regular week" />
        </label>
        <div className="row">
          <button onClick={() => save('day')}>Save this day</button>
          <button onClick={() => save('week')}>Save this week</button>
        </div>
        <hr />
        {!list.length && <p className="muted small">No templates yet.</p>}
        {list.map((t) => (
          <div className="tpl" key={t.id}>
            <span><b>{t.name}</b> <small className="muted">{t.type}</small></span>
            <span>
              <button className="primary" onClick={() => apply(t.clip)}>Apply</button>
              <button className="danger" onClick={() => window.confirm('Delete this template?') && deleteDoc(doc(db, 'users', uid, 'templates', t.id))}>
                <i className="ti ti-x" />
              </button>
            </span>
          </div>
        ))}
        <div className="row"><button onClick={close}>Close</button></div>
      </div>
    </div>
  );
}
