import { useState } from 'react';
import { addDays, key, monday } from '../lib/dates';
import { buildIcs, downloadIcs } from '../lib/ics';
import { getRemSettings, saveRemSettings } from '../lib/useReminders';

export default function Reminders({ sch, rem, toast }) {
  const init = getRemSettings();
  const [on, setOn] = useState(init.on);
  const [mins, setMins] = useState(init.mins);
  const [perm, setPerm] = useState('Notification' in window ? Notification.permission : 'unsupported');
  const now = new Date();
  const [a, setA] = useState(key(now));
  const [b, setB] = useState(key(now));
  const [lead, setLead] = useState(init.mins);

  const update = (o, m) => { setOn(o); setMins(m); saveRemSettings(o, m); };
  const allow = async () => {
    if (!('Notification' in window)) return toast('This browser does not support notifications');
    setPerm(await Notification.requestPermission());
  };

  const mon = monday(now);
  const presets = [
    ['Today', key(now), key(now)],
    ['This week', key(mon), key(addDays(mon, 5))],
    ['Next week', key(addDays(mon, 7)), key(addDays(mon, 12))],
  ];

  const exportIcs = async () => {
    if (a > b) return toast('The start date is after the end date');
    const docs = Object.values(await sch.fetchRange(a, b));
    const n = docs.reduce((t, d) => t + d.slots.filter((s) => s.activity).length, 0);
    if (!n) return toast('No planned activities in this range');
    downloadIcs(buildIcs(docs, lead), `planner_${a}_to_${b}`);
    toast(`${n} events saved — open the file to add them to your calendar`);
  };

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <h2>Reminders</h2>
          <div className="date-sub" style={{ marginLeft: 0 }}>Configure planner alerts and calendar sync</div>
        </div>
      </div>

      <div className="card flat">
        <h3 style={{ margin: 0 }}>1. Google Calendar (works even when this site is closed)</h3>
        <p>On any slot that has an activity, tap the <b><i className="ti ti-calendar-plus" /></b> button. Google Calendar opens with the title and time already filled in — just press <b>Save</b>.</p>
        <p className="muted small">The alarm uses your Google Calendar’s default reminder. To set it once: Calendar app → ☰ menu → Settings → your calendar → Default notifications → Add notification (for example 10 minutes before).</p>
      </div>

      <div className="card flat">
        <h3 style={{ margin: 0 }}>2. Reminders inside the planner</h3>
        <p className="muted small">While the planner is open (in a tab or installed on your home screen), you get a banner, a sound and a phone notification before a Pending slot starts.</p>
        <label className="check"><input type="checkbox" checked={on} onChange={(e) => update(e.target.checked, mins)} /> Remind me inside the planner</label>
        <label>Remind me
          <select value={mins} onChange={(e) => update(on, +e.target.value)}>
            {[5, 10, 15, 30].map((m) => <option key={m} value={m}>{m} minutes before</option>)}
          </select>
        </label>
        <div className="row" style={{ marginTop: 0 }}>
          <button onClick={rem.test}><i className="ti ti-bell-ringing" /> Test reminder</button>
          {perm !== 'granted' && perm !== 'unsupported' && <button onClick={allow}>Also show phone notifications</button>}
        </div>
        {perm === 'granted' && <p className="ok small"><i className="ti ti-check" /> Phone notifications allowed</p>}
        {perm === 'denied' && <p className="err">Notifications are blocked in your browser settings for this site.</p>}
        <p className="muted small">These settings are saved on this device only.</p>
      </div>

      <details className="card flat">
        <summary style={{ cursor: 'pointer', fontWeight: 600, color: 'var(--tx2)' }}>Advanced: calendar file (.ics)</summary>
        <p className="muted small" style={{ marginTop: 8 }}>Only if you can open .ics files on your device. Adds many slots at once.</p>
        <div className="row" style={{ marginTop: 8 }}>{presets.map(([t, x, y]) => <button key={t} onClick={() => { setA(x); setB(y); }}>{t}</button>)}</div>
        <div className="two" style={{ marginTop: 8 }}>
          <label>From<input type="date" value={a} onChange={(e) => setA(e.target.value)} /></label>
          <label>To<input type="date" value={b} onChange={(e) => setB(e.target.value)} /></label>
        </div>
        <label style={{ marginTop: 8 }}>Alarm
          <select value={lead} onChange={(e) => setLead(+e.target.value)}>
            <option value={0}>No alarm</option>
            {[5, 10, 15, 30].map((m) => <option key={m} value={m}>{m} minutes before</option>)}
          </select>
        </label>
        <button className="primary" style={{ marginTop: 10 }} onClick={exportIcs}>
          <i className="ti ti-download" /> Download calendar file
        </button>
      </details>
    </section>
  );
}
