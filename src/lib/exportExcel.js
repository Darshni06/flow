import * as XLSX from 'xlsx';
import { DAYFULL, MONTHS, hm, pad, parse } from './dates';
import { stats } from './slots';

const lab = (s) => `${hm(s.start)}-${hm(s.end)}`;
const dmy = (x) => `${pad(x.getDate())}/${pad(x.getMonth() + 1)}/${x.getFullYear()}`;

// Sheet 1 "Schedule" = your original format. Sheets 2-3 = status/remarks detail and per-day summary.
export function exportDocs(docs, name = 'schedule') {
  const list = docs
    .filter((d) => d.generalNote || d.montessoriNote || d.slots.some((s) => s.activity))
    .sort((a, b) => a.date.localeCompare(b.date));

  const cols = [...new Map(list.flatMap((d) => d.slots).sort((a, b) => a.start.localeCompare(b.start)).map((s) => [lab(s), 1])).keys()];

  const main = list.map((d) => {
    const x = parse(d.date);
    const r = { Month: MONTHS[x.getMonth()], Week: 'Week ' + Math.ceil(x.getDate() / 7), Date: dmy(x), Day: DAYFULL[x.getDay()], General: d.generalNote || '', Montessori: d.montessoriNote || '' };
    cols.forEach((c) => { r[c] = ''; });
    d.slots.forEach((s) => { r[lab(s)] = s.activity || ''; });
    return r;
  });

  const detail = list.flatMap((d) => {
    const x = parse(d.date);
    return d.slots.filter((s) => s.activity).map((s) => ({ Date: dmy(x), Day: DAYFULL[x.getDay()], Time: lab(s), Activity: s.activity, Status: s.status, Remarks: s.remarks || '' }));
  });

  const summary = list.map((d) => {
    const x = parse(d.date); const t = stats(d.slots);
    return { Date: dmy(x), Day: DAYFULL[x.getDay()], Planned: t.total, Done: t.done, Partial: t.partial, Missed: t.missed, Pending: t.pending, 'Completion %': t.pct ?? '' };
  });

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(main, { header: ['Month', 'Week', 'Date', 'Day', 'General', 'Montessori', ...cols] }), 'Schedule');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(detail), 'Status & Remarks');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summary), 'Summary');
  XLSX.writeFile(wb, `${name}.xlsx`);
}
