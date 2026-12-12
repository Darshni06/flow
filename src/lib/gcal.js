// Builds a link that opens Google Calendar with the slot already filled in. No file needed.
export function gcalUrl(dateKey, s) {
  const stamp = (t) => dateKey.replace(/-/g, '') + 'T' + t.replace(':', '') + '00';
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: s.activity || 'Planner slot',
    dates: `${stamp(s.start)}/${stamp(s.end)}`,
    details: s.remarks || '',
    ctz: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  return 'https://calendar.google.com/calendar/render?' + p.toString();
}