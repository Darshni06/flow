import { useState } from 'react';
import { DAYS, MONTHS, addDays, fmtRange, fmtShort, key, monday, monthDays, weekDates } from '../lib/dates';
import { label, stats } from '../lib/slots';
import { exportDocs } from '../lib/exportExcel';

const color = (p) => (p >= 80 ? 'var(--ok)' : p >= 50 ? 'var(--am)' : 'var(--bad)');

export default function Reports({ kind, sch, date, setDate, toast }) {
  if (kind === 'export') return <ExportPage sch={sch} toast={toast} />;

  const monthly = kind === 'monthly';
  const days = monthly ? monthDays(date) : weekDates(date);
  const rows = days.map((x) => ({ x, d: sch.map[key(x)] })).filter((r) => r.d && stats(r.d.slots).total).map((r) => ({ ...r, st: stats(r.d.slots) }));

  const T = rows.reduce((a, r) => ({ total: a.total + r.st.total, done: a.done + r.st.done, partial: a.partial + r.st.partial, missed: a.missed + r.st.missed, pending: a.pending + r.st.pending }), { total: 0, done: 0, partial: 0, missed: 0, pending: 0 });
  const pct = T.total ? Math.round(((T.done + T.partial * 0.5) / T.total) * 100) : 0;

  const today = key(new Date());
  const issues = rows.flatMap((r) => r.d.slots
    .filter((s) => s.activity && (s.status === 'Missed' || s.status === 'Partial' || (s.status === 'Pending' && key(r.x) < today)))
    .map((s) => ({ x: r.x, s })));

  const title = monthly ? `${MONTHS[date.getMonth()]} ${date.getFullYear()}` : fmtRange(days[0], days[5]);
  const step = (n) => setDate(monthly ? new Date(date.getFullYear(), date.getMonth() + n, 1) : addDays(date, 7 * n));

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <div className="date-nav">
            <button className="icon-btn" onClick={() => step(-1)} aria-label="Previous">
              <i className="ti ti-chevron-left" />
            </button>
            <h2>{monthly ? 'Monthly review' : 'Weekly review'}</h2>
            <button className="icon-btn" onClick={() => step(1)} aria-label="Next">
              <i className="ti ti-chevron-right" />
            </button>
          </div>
          <div className="date-sub">{title}</div>
        </div>
        <button
          className="primary"
          onClick={() => rows.length ? (exportDocs(rows.map((r) => r.d), (monthly ? 'month_' : 'week_') + key(days[0])), toast('Excel downloaded')) : toast('Nothing planned in this period')}
        >
          <i className="ti ti-download" /> Export {monthly ? 'month' : 'week'}
        </button>
      </div>

      <div className="metrics">
        <div className="metric">
          <small className="kicker">Completion</small>
          <b className="val" style={{ color: 'var(--crimson)' }}>{pct}%</b>
          <div className="pbar"><i style={{ width: pct + '%' }} /></div>
        </div>
        <div className="metric">
          <small className="kicker">Done</small>
          <b className="val" style={{ color: 'var(--ok)' }}>{T.done}</b>
          <small className="muted small">of {T.total} planned</small>
        </div>
        <div className="metric">
          <small className="kicker">Partial / Pending</small>
          <b className="val" style={{ color: 'var(--am)' }}>{T.partial} / {T.pending}</b>
        </div>
        <div className="metric">
          <small className="kicker">Missed</small>
          <b className="val" style={{ color: 'var(--bad)' }}>{T.missed}</b>
        </div>
      </div>

      <h3>Daily completion</h3>
      <div className="chart">
        {!rows.length && <p className="muted">Nothing planned in this period yet.</p>}
        {rows.map((r) => (
          <div className="bc" key={key(r.x)}>
            <small>{r.st.pct}%</small>
            <div className="bar-wrap"><i style={{ height: r.st.pct + '%', background: color(r.st.pct) }} /></div>
            <small>{monthly ? r.x.getDate() : DAYS[r.x.getDay()]}</small>
          </div>
        ))}
      </div>

      <h3>Missed, partial and pending tasks</h3>
      {!issues.length && <p className="muted">Nothing here — nice.</p>}
      {issues.map(({ x, s }, i) => (
        <div className="issue" key={i}>
          <div><b>{s.activity}</b><br /><small className="muted">{fmtShort(x)} · {label(s)}{s.remarks ? ' · ' + s.remarks : ''}</small></div>
          <span className={'chip ' + s.status}>{s.status}</span>
        </div>
      ))}

      <h3>Day by day</h3>
      <div className="scroll">
        <table>
          <thead><tr><th>Date</th><th>Planned</th><th>Done</th><th>Partial</th><th>Missed</th><th>Pending</th><th>%</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={key(r.x)}><td>{fmtShort(r.x)}</td><td>{r.st.total}</td><td>{r.st.done}</td><td>{r.st.partial}</td><td>{r.st.missed}</td><td>{r.st.pending}</td><td>{r.st.pct}%</td></tr>)}</tbody>
        </table>
      </div>
    </section>
  );
}

function ExportPage({ sch, toast }) {
  const [a, setA] = useState(key(monday(new Date())));
  const [b, setB] = useState(key(addDays(monday(new Date()), 5)));
  const now = new Date();
  const presets = [
    ['This week', key(monday(now)), key(addDays(monday(now), 5))],
    ['This month', key(new Date(now.getFullYear(), now.getMonth(), 1)), key(new Date(now.getFullYear(), now.getMonth() + 1, 0))],
    ['Last month', key(new Date(now.getFullYear(), now.getMonth() - 1, 1)), key(new Date(now.getFullYear(), now.getMonth(), 0))],
  ];
  const go = async () => {
    if (a > b) return toast('The start date is after the end date');
    const docs = Object.values(await sch.fetchRange(a, b));
    if (!docs.length) return toast('No schedule saved in this range');
    exportDocs(docs, `schedule_${a}_to_${b}`);
    toast('Excel downloaded');
  };
  return (
    <section className="page">
      <div className="page-header">
        <div>
          <h2>Excel export</h2>
          <div className="date-sub" style={{ marginLeft: 0 }}>Download your schedule as a multi-sheet workbook</div>
        </div>
      </div>
      <div className="card flat">
        <div className="row" style={{ marginTop: 0 }}>
          {presets.map(([t, x, y]) => <button key={t} onClick={() => { setA(x); setB(y); }}>{t}</button>)}
        </div>
        <div className="two">
          <label>From<input type="date" value={a} onChange={(e) => setA(e.target.value)} /></label>
          <label>To<input type="date" value={b} onChange={(e) => setB(e.target.value)} /></label>
        </div>
        <button className="primary" onClick={go}>
          <i className="ti ti-download" /> Download Excel
        </button>
        <p className="muted small">Sheet 1 “Schedule” is in your original format. Sheets 2 and 3 add status/remarks and a day-wise summary.</p>
      </div>
    </section>
  );
}
