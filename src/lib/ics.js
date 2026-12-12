import { pad } from './dates';

// Escape text for .ics files
const esc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
// "2026-12-14" + "10:30"  ->  "20261214T103000"  (no time zone = the phone's own local time)
const stamp = (dateKey, t) => dateKey.replace(/-/g, '') + 'T' + t.replace(':', '') + '00';
const nowStamp = () => {
  const d = new Date();
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
};
const fold = (line) => (line.length <= 74 ? line : line.match(/.{1,73}/g).join('\r\n '));

// docs = array of day documents. Every slot that has an activity becomes a calendar event with an alarm.
export function buildIcs(docs, mins = 10) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Daily Planner//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Daily Planner'];
  const ts = nowStamp();
  docs.forEach((d) => {
    (d.slots || []).filter((s) => s.activity && s.activity.trim()).forEach((s) => {
      L.push('BEGIN:VEVENT', `UID:${d.date}-${s.id}@daily-planner`, `DTSTAMP:${ts}`,
        `DTSTART:${stamp(d.date, s.start)}`, `DTEND:${stamp(d.date, s.end)}`, `SUMMARY:${esc(s.activity)}`);
      const note = [d.generalNote, d.montessoriNote, s.remarks].filter(Boolean).join(' | ');
      if (note) L.push(`DESCRIPTION:${esc(note)}`);
      if (mins > 0) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(s.activity)}`, `TRIGGER:-PT${mins}M`, 'END:VALARM');
      L.push('END:VEVENT');
    });
  });
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n');
}

export function downloadIcs(text, name) {
  const blob = new Blob([text], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name + '.ics';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}