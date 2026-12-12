import { useEffect, useState } from 'react';
import { collection, doc, documentId, getDoc, getDocs, onSnapshot, query, where, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import { blankDay } from './slots';

// Live schedule data for a date range + save / undo.
export function useSchedule(uid, from, to) {
  const [map, setMap] = useState({});
  const [stack, setStack] = useState([]);

  useEffect(() => {
    const q = query(collection(db, 'schedules', uid, 'days'), where(documentId(), '>=', from), where(documentId(), '<=', to));
    return onSnapshot(q, (s) => { const m = {}; s.forEach((d) => { m[d.id] = d.data(); }); setMap(m); });
  }, [uid, from, to]);

  const get = (k) => map[k] || blankDay(k);
  const fetchDay = async (k) => map[k] || (await getDoc(doc(db, 'schedules', uid, 'days', k))).data() || blankDay(k);
  const fetchRange = async (a, b) => {
    const s = await getDocs(query(collection(db, 'schedules', uid, 'days'), where(documentId(), '>=', a), where(documentId(), '<=', b)));
    const m = {}; s.forEach((d) => { m[d.id] = d.data(); }); return m;
  };

  const write = async (changes) => {
    const batch = writeBatch(db);
    Object.entries(changes).forEach(([k, d]) => batch.set(doc(db, 'schedules', uid, 'days', k), { ...d, date: k }));
    await batch.commit();
  };

  // Every save remembers the previous version of the touched days, so Undo works.
  const save = async (changes) => {
    const prev = {};
    for (const k of Object.keys(changes)) prev[k] = await fetchDay(k);
    setStack((s) => [...s.slice(-19), prev]);
    await write(changes);
  };
  const undo = async () => {
    const last = stack[stack.length - 1];
    if (!last) return;
    setStack((s) => s.slice(0, -1));
    await write(last);
  };

  return { map, get, fetchDay, fetchRange, save, undo, canUndo: stack.length > 0 };
}
