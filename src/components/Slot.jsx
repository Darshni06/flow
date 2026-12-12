import { useEffect, useState } from 'react';
import { STATUS, label, nextStatus } from '../lib/slots';
import { gcalUrl } from '../lib/gcal';

const ICON = {
  Done: 'ti-check',
  Partial: 'ti-clock',
  Missed: 'ti-x',
  Pending: 'ti-circle',
};

export default function Slot({ s, k, open, setOpen, onPatch, onDelete, onCopy, onRepeat, onMove, compact, now, drag }) {
  const me = k + ':' + s.id;
  const [d, setD] = useState(s);
  useEffect(() => { if (open) setD(s); }, [open]);
  const set = (p) => setD({ ...d, ...p });

  const save = () => {
    if (d.end <= d.start) return alert('End time must be after the start time.');
    onPatch({ start: d.start, end: d.end, activity: d.activity.trim(), status: d.status, remarks: d.remarks.trim() });
    setOpen(null);
  };

  return (
    <div
      className={`slot ${s.status}${open ? ' open' : ''}${compact ? ' compact' : ''}${now ? ' now' : ''}`}
      draggable={!open}
      onDragStart={(e) => drag.start(e, k, s.id)}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => drag.dropCard(e, k, s.id)}
    >
      <div className="slot-head" onClick={() => setOpen(open ? null : me)}>
        <span className="slot-time">{label(s)}</span>
        <span className={'slot-act' + (s.activity ? '' : ' empty')}>{s.activity || 'Tap to add activity'}</span>
        {!compact && s.activity && (
          <a
            className="chip Pending btn-link"
            style={{ textDecoration: 'none' }}
            href={gcalUrl(k, s)}
            target="_blank"
            rel="noopener noreferrer"
            title="Add to Google Calendar"
            onClick={(e) => e.stopPropagation()}
          >
            <i className="ti ti-calendar-plus" />
          </a>
        )}
        <button
          className={'chip ' + s.status}
          title="Tap to change status"
          onClick={(e) => { e.stopPropagation(); onPatch({ status: nextStatus(s.status) }); }}
        >
          <i className={`ti ${ICON[s.status]}`} /> {s.status}
        </button>
      </div>

      {!open && s.remarks && <div className="slot-rem">{s.remarks}</div>}

      {open && (
        <div className="slot-edit">
          <div className="two">
            <label>From<input type="time" value={d.start} onChange={(e) => set({ start: e.target.value })} /></label>
            <label>To<input type="time" value={d.end} onChange={(e) => set({ end: e.target.value })} /></label>
          </div>
          <label>Activity
            <input autoFocus value={d.activity} onChange={(e) => set({ activity: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && save()} placeholder="What is this slot for?" />
          </label>
          <div className="seg">
            {STATUS.map((x) => <button key={x} className={d.status === x ? 'on ' + x : ''} onClick={() => set({ status: x })}>{x}</button>)}
          </div>
          <label>Remarks<input value={d.remarks} onChange={(e) => set({ remarks: e.target.value })} placeholder="Anything to note…" /></label>
          <label>Move to another date
            <input type="date" defaultValue={k} onChange={(e) => e.target.value && e.target.value !== k && onMove(e.target.value)} />
          </label>
          <div className="row">
            <button className="primary" onClick={save}>Save</button>
            <button onClick={() => setOpen(null)}>Cancel</button>
            <button onClick={onCopy}><i className="ti ti-copy" /> Copy</button>
            <button onClick={onRepeat}><i className="ti ti-repeat" /> Repeat…</button>
            {d.activity.trim() && (
              <a className="btn-link" style={{ textDecoration: 'none', fontSize: 13 }} href={gcalUrl(k, d)} target="_blank" rel="noopener noreferrer">
                <i className="ti ti-calendar-plus" /> Calendar
              </a>
            )}
            <button className="danger" onClick={onDelete}><i className="ti ti-trash" /> Delete</button>
          </div>
        </div>
      )}
    </div>
  );
}
