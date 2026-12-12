import { fromMin, hm, pad, parse, toMin } from './dates';

export const STATUS = ['Pending', 'Done', 'Partial', 'Missed'];
export const nextStatus = (s) => STATUS[(STATUS.indexOf(s) + 1) % STATUS.length];
export const newId = () => Math.random().toString(36).slice(2, 9);
export const label = (s) => `${hm(s.start)} – ${hm(s.end)}`;
export const addMin = (t, n) => fromMin(toMin(t) + n);

// Your default timetable. Edit the times here if the school timetable changes.
const DEFAULTS = [
  ['08:15', '08:30'], ['08:30', '09:10'], ['09:15', '10:30'], ['10:30', '11:30'], ['11:30', '12:30'],
  ['13:00', '13:40'], ['13:40', '14:10'], ['14:30', '15:30'], ['15:30', '17:00'],
];

// Fixed ids (d0, d1...) so the empty default slots stay stable between renders.
export const blankDay = (k) => ({
  date: k,
  generalNote: '',
  montessoriNote: '',
  slots: parse(k).getDay() === 0
    ? []
    : DEFAULTS.map(([start, end], i) => ({ id: 'd' + i, start, end, activity: '', status: 'Pending', remarks: '' })),
});

// A copy of a slot for pasting / repeating: new id, status reset.
export const fresh = (s) => ({ ...s, id: newId(), status: 'Pending', remarks: '', carried: false });

// Put a slot into a day. If an empty slot with the same time exists, fill it; otherwise add it.
export function placeSlot(day, slot) {
  const slots = [...day.slots];
  const i = slots.findIndex((x) => x.start === slot.start && x.end === slot.end && !x.activity);
  if (i >= 0) slots[i] = { ...slot, id: slots[i].id };
  else slots.push(slot);
  slots.sort((a, b) => a.start.localeCompare(b.start));
  return { ...day, slots };
}

// Slots that have an activity count. Partial counts as half.
export function stats(slots) {
  const a = slots.filter((s) => s.activity && s.activity.trim());
  const c = (n) => a.filter((s) => s.status === n).length;
  const done = c('Done'), partial = c('Partial'), missed = c('Missed'), pending = c('Pending');
  return { total: a.length, done, partial, missed, pending, pct: a.length ? Math.round(((done + partial * 0.5) / a.length) * 100) : null };
}

// "11 to 12 staff meeting", "1:30-2:15 parent call", "9am to 10am assembly"
export function parseQuick(text) {
  const m = text.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:to|-|–)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s+(.+)$/i);
  if (!m) return null;
  const f = (h, mi, ap) => {
    h = +h; mi = +(mi || 0);
    if (ap) { ap = ap.toLowerCase(); if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0; }
    else if (h < 8) h += 12; // school day: 1 means 1 pm
    return `${pad(h)}:${pad(mi)}`;
  };
  const start = f(m[1], m[2], m[3]);
  const end = f(m[4], m[5], m[6]);
  return end > start ? { start, end, activity: m[7].trim() } : null;
}
