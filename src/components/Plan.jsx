import { useState } from 'react';
import Slot from './Slot';
import { Repeat, Templates } from './Modals';
import { DAYS, addDays, fmtLong, fmtRange, fmtShort, key, nextWorkday, parse, toMin, weekDates } from '../lib/dates';
import { addMin, fresh, newId, parseQuick, placeSlot, stats } from '../lib/slots';

const dotColor = (p) => (p === null ? 'var(--sand-deep)' : p >= 80 ? 'var(--ok)' : p >= 50 ? 'var(--am)' : 'var(--bad)');

export default function Plan({ sch, userId, date, setDate, mode, setMode, clip, setClip, toast }) {
  const [openId, setOpenId] = useState(null);
  const [modal, setModal] = useState(null);
  const [quick, setQuick] = useState('');

  const k = key(date);
  const week = weekDates(date);
  const doc = sch.get(k);
  const st = stats(doc.slots);
  const missed = doc.slots.filter((s) => s.status === 'Missed' && !s.carried);

  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const todayK = key(now);
  const isNow = (kk, s) => kk === todayK && toMin(s.start) <= nowMin && nowMin < toMin(s.end);

  // ---------- editing ----------
  const sorted = (d) => ({ ...d, slots: [...d.slots].sort((a, b) => a.start.localeCompare(b.start)) });
  const saveDay = (kk, d) => sch.save({ [kk]: sorted(d) });
  const patch = (kk, id, p) => { const d = sch.get(kk); saveDay(kk, { ...d, slots: d.slots.map((s) => (s.id === id ? { ...s, ...p } : s)) }); };
  const remove = (kk, id) => { const d = sch.get(kk); saveDay(kk, { ...d, slots: d.slots.filter((s) => s.id !== id) }); toast('Slot deleted', true); };
  const add = (kk) => {
    const d = sch.get(kk);
    const last = d.slots[d.slots.length - 1];
    const start = last ? last.end : '08:00';
    const s = { id: newId(), start, end: addMin(start, 30), activity: '', status: 'Pending', remarks: '' };
    saveDay(kk, { ...d, slots: [...d.slots, s] });
    setOpenId(kk + ':' + s.id);
  };

  const quickAdd = (e) => {
    e.preventDefault();
    const q = parseQuick(quick);
    if (!q) return toast('Try: 11 to 12 staff meeting');
    saveDay(k, placeSlot(doc, { id: newId(), ...q, status: 'Pending', remarks: '' }));
    setQuick('');
    toast('Added: ' + q.activity, true);
  };

  // ---------- drag & move ----------
  const move = async (fromK, id, toK) => {
    if (fromK === toK) return;
    const a = sch.get(fromK);
    const s = a.slots.find((x) => x.id === id);
    if (!s) return;
    const b = await sch.fetchDay(toK);
    await sch.save({ [fromK]: { ...a, slots: a.slots.filter((x) => x.id !== id) }, [toK]: placeSlot(b, { ...s, id: newId() }) });
    toast('Moved to ' + fmtShort(parse(toK)), true);
  };
  const payload = (e) => { try { return JSON.parse(e.dataTransfer.getData('text/plain')); } catch { return null; } };
  const drag = {
    start: (e, kk, id) => e.dataTransfer.setData('text/plain', JSON.stringify({ k: kk, id })),
    dropCard: (e, toK, toId) => {
      e.preventDefault(); e.stopPropagation();
      const p = payload(e);
      if (!p || p.id === toId && p.k === toK) return;
      if (p.k !== toK) return move(p.k, p.id, toK);
      const d = sch.get(toK);
      const A = d.slots.find((x) => x.id === p.id), B = d.slots.find((x) => x.id === toId);
      if (!A || !B) return;
      saveDay(toK, { ...d, slots: d.slots.map((s) => (s.id === A.id ? { ...s, start: B.start, end: B.end } : s.id === B.id ? { ...s, start: A.start, end: A.end } : s)) });
      toast('Swapped times', true);
    },
  };
  const dropDay = (e, toK) => { e.preventDefault(); const p = payload(e); if (p) move(p.k, p.id, toK); };

  // ---------- copy / paste / templates ----------
  const dayClip = (kk) => { const d = sch.get(kk); return { type: 'day', day: { generalNote: d.generalNote, montessoriNote: d.montessoriNote, slots: d.slots } }; };
  const weekClip = () => ({ type: 'week', days: week.map((x) => { const d = sch.get(key(x)); return { generalNote: d.generalNote, montessoriNote: d.montessoriNote, slots: d.slots }; }) });
  const copy = (c) => { setClip(c); toast('Copied — open another day or week and press Paste'); };

  const paste = async (c = clip, kk = k) => {
    if (!c) return;
    if (c.type === 'slot') {
      const d = await sch.fetchDay(kk);
      await sch.save({ [kk]: placeSlot(d, fresh(c.slot)) });
    } else if (c.type === 'day') {
      const d = await sch.fetchDay(kk);
      if (d.slots.some((s) => s.activity) && !window.confirm('Replace this day’s schedule with the copied one?')) return;
      await sch.save({ [kk]: { ...d, generalNote: c.day.generalNote, montessoriNote: c.day.montessoriNote, slots: c.day.slots.map(fresh) } });
    } else {
      if (!window.confirm('Replace this whole week with the copied week?')) return;
      const ch = {};
      for (let i = 0; i < 6; i++) {
        const wk = key(week[i]);
        const d = await sch.fetchDay(wk);
        const src = c.days[i];
        ch[wk] = { ...d, generalNote: src.generalNote, montessoriNote: src.montessoriNote, slots: src.slots.map(fresh) };
      }
      await sch.save(ch);
    }
    toast('Pasted', true);
  };

  const repeat = async (s, kk, wd, until) => {
    const targets = [];
    for (let d = addDays(parse(kk), 1); key(d) <= until; d = addDays(d, 1)) if (wd.includes(d.getDay())) targets.push(key(d));
    if (!targets.length) return toast('No matching days in that range');
    if (targets.length > 150) return toast('That is too many days — choose an earlier end date');
    const docs = await Promise.all(targets.map((t) => sch.fetchDay(t)));
    const ch = {};
    targets.forEach((t, i) => { ch[t] = placeSlot(docs[i], fresh(s)); });
    await sch.save(ch);
    toast(`Repeated on ${targets.length} days`, true);
  };

  const carry = async () => {
    const nk = key(nextWorkday(date));
    let nd = await sch.fetchDay(nk);
    missed.forEach((s) => { nd = placeSlot(nd, { ...fresh(s), remarks: 'Carried from ' + fmtShort(date) }); });
    await sch.save({
      [k]: { ...doc, slots: doc.slots.map((s) => (s.status === 'Missed' && !s.carried ? { ...s, carried: true, remarks: (s.remarks ? s.remarks + ' · ' : '') + 'Moved to ' + fmtShort(parse(nk)) } : s)) },
      [nk]: nd,
    });
    toast(`${missed.length} slot(s) moved to ${fmtShort(parse(nk))}`, true);
  };

  // ---------- render helpers ----------
  const card = (kk, s, compact) => (
    <Slot
      key={s.id} s={s} k={kk} compact={compact} now={isNow(kk, s)} drag={drag}
      open={openId === kk + ':' + s.id} setOpen={setOpenId}
      onPatch={(p) => patch(kk, s.id, p)} onDelete={() => remove(kk, s.id)}
      onCopy={() => copy({ type: 'slot', slot: s })}
      onRepeat={() => setModal({ type: 'repeat', k: kk, s })}
      onMove={(to) => move(kk, s.id, to)}
    />
  );
  const pctText = (p) => (p === null ? '–' : p + '%');
  const step = (n) => setDate(addDays(date, mode === 'week' ? 7 * n : n));

  return (
    <section className={'page' + (mode === 'week' ? ' wide' : '')}>
      {/* Page header (old_flow-app style) */}
      <div className="page-header">
        <div>
          <div className="date-nav">
            <button className="icon-btn" onClick={() => step(-1)} aria-label="Previous">
              <i className="ti ti-chevron-left" />
            </button>
            <h2>{mode === 'week' ? fmtRange(week[0], week[5]) : fmtLong(date)}</h2>
            <button className="icon-btn" onClick={() => step(1)} aria-label="Next">
              <i className="ti ti-chevron-right" />
            </button>
          </div>
          <div className="date-sub">
            {k === todayK ? 'Today · ' : ''}{fmtShort(date)}
          </div>
        </div>

        <div className="header-actions">
          {k !== todayK && (
            <button onClick={() => setDate(new Date())}>
              <i className="ti ti-calendar" /> Today
            </button>
          )}
          <div className="seg-pill">
            <button className={mode === 'day' ? 'on' : ''} onClick={() => setMode('day')}>Day</button>
            <button className={mode === 'week' ? 'on' : ''} onClick={() => setMode('week')}>Week</button>
          </div>
          {mode === 'day' && (
            <button className="primary" onClick={() => add(k)}>
              <i className="ti ti-plus" /> Add block
            </button>
          )}
        </div>
      </div>

      {/* Tools + Quick Add */}
      <div className="tools-bar">
        <button disabled={!sch.canUndo} onClick={sch.undo}>
          <i className="ti ti-arrow-back-up" /> Undo
        </button>
        <button onClick={() => copy(mode === 'week' ? weekClip() : dayClip(k))}>
          <i className="ti ti-copy" /> Copy {mode}
        </button>
        <button disabled={!clip} onClick={() => (clip.type === 'week' ? paste(clip) : paste(clip, k))}>
          <i className="ti ti-clipboard" /> Paste{clip ? ' ' + clip.type : ''}
        </button>
        <button onClick={() => setModal({ type: 'tpl' })}>
          <i className="ti ti-template" /> Templates
        </button>
      </div>

      <form className="quick" onSubmit={quickAdd}>
        <input value={quick} onChange={(e) => setQuick(e.target.value)} placeholder={`Quick add to ${fmtShort(date)} — e.g. 11 to 12 staff meeting`} />
        <button className="primary"><i className="ti ti-plus" /> Add</button>
      </form>

      {mode === 'day' && (
        <>
          {/* MetricsStrip (old_flow-app 4-card layout) */}
          <div className="metrics">
            <div className="metric">
              <small className="kicker">Completion</small>
              <b className="val">{pctText(st.pct)}</b>
              <div className="pbar"><i style={{ width: (st.pct || 0) + '%' }} /></div>
            </div>
            <div className="metric">
              <small className="kicker">Done</small>
              <b className="val" style={{ color: 'var(--ok)' }}>{st.done}</b>
            </div>
            <div className="metric">
              <small className="kicker">Partial</small>
              <b className="val" style={{ color: 'var(--am)' }}>{st.partial}</b>
            </div>
            <div className="metric">
              <small className="kicker">Missed</small>
              <b className="val" style={{ color: 'var(--bad)' }}>{st.missed}</b>
            </div>
          </div>

          {/* WeekStrip (old_flow-app card style) */}
          <div className="strip-card">
            <div className="strip-head">This week</div>
            <div className="strip">
              {week.map((x) => {
                const kk = key(x);
                const p = stats(sch.get(kk).slots).pct;
                return (
                  <button key={kk} className={kk === k ? 'on' : ''} onClick={() => setDate(x)} onDragOver={(e) => e.preventDefault()} onDrop={(e) => dropDay(e, kk)}>
                    <small>{DAYS[x.getDay()]}</small>
                    <b>{x.getDate()}</b>
                    <span className="strip-dot" style={{ background: dotColor(p) }} />
                    {p !== null && <small>{p}%</small>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Day notes */}
          <div className="notes-card">
            <input key={k + 'g'} defaultValue={doc.generalNote} placeholder="General note…" onBlur={(e) => e.target.value !== doc.generalNote && saveDay(k, { ...doc, generalNote: e.target.value })} />
            <input key={k + 'm'} defaultValue={doc.montessoriNote} placeholder="Montessori note…" onBlur={(e) => e.target.value !== doc.montessoriNote && saveDay(k, { ...doc, montessoriNote: e.target.value })} />
          </div>

          {missed.length > 0 && (
            <div className="carry">
              <span>{missed.length} missed slot(s) today.</span>
              <button className="primary" onClick={carry}>Move to next working day</button>
            </div>
          )}

          {!doc.slots.length && <p className="muted center-text">No slots yet — add your first one below.</p>}
          <div className="tl">{doc.slots.map((s) => card(k, s, false))}</div>
          <button className="addrow" onClick={() => add(k)}>
            <i className="ti ti-plus" /> Add time slot
          </button>
        </>
      )}

      {mode === 'week' && (
        <div className="weekgrid">
          {week.map((x) => {
            const kk = key(x);
            const d = sch.get(kk);
            return (
              <div key={kk} className={'col' + (kk === todayK ? ' today' : '')} onDragOver={(e) => e.preventDefault()} onDrop={(e) => dropDay(e, kk)}>
                <div className="colhead" onClick={() => { setDate(x); setMode('day'); }}>
                  <b>{DAYS[x.getDay()]} {x.getDate()}</b><span>{pctText(stats(d.slots).pct)}</span>
                </div>
                {(d.generalNote || d.montessoriNote) && <div className="mini">{[d.generalNote, d.montessoriNote].filter(Boolean).join(' · ')}</div>}
                <div className="colbtns">
                  <button onClick={() => copy(dayClip(kk))}>Copy</button>
                  {clip && clip.type !== 'week' && <button onClick={() => paste(clip, kk)}>Paste</button>}
                  <button onClick={() => add(kk)} aria-label="Add slot"><i className="ti ti-plus" /></button>
                </div>
                {d.slots.map((s) => card(kk, s, true))}
              </div>
            );
          })}
        </div>
      )}

      {modal?.type === 'repeat' && <Repeat s={modal.s} k={modal.k} close={() => setModal(null)} onGo={(wd, until) => repeat(modal.s, modal.k, wd, until)} />}
      {modal?.type === 'tpl' && <Templates uid={userId} mkDay={() => dayClip(k)} mkWeek={weekClip} apply={(c) => { paste(c, k); setModal(null); }} close={() => setModal(null)} />}
    </section>
  );
}
