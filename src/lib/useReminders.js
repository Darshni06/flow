import { useEffect, useRef, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { hm, key, toMin } from './dates';

// Settings live in this browser only (no database change needed).
export const getRemSettings = () => {
  try { return { on: localStorage.getItem('pl_rem_on') !== '0', mins: Number(localStorage.getItem('pl_rem_mins')) || 10 }; }
  catch { return { on: true, mins: 10 }; }
};
export const saveRemSettings = (on, mins) => {
  try { localStorage.setItem('pl_rem_on', on ? '1' : '0'); localStorage.setItem('pl_rem_mins', String(mins)); } catch {}
  window.dispatchEvent(new Event('pl-rem'));
};

function beep() {
  try {
    const C = window.AudioContext || window.webkitAudioContext;
    const c = new C(), o = c.createOscillator(), g = c.createGain();
    o.connect(g); g.connect(c.destination);
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.15, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.6);
    o.start(); o.stop(c.currentTime + 0.6);
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
  } catch {}
}

// Real phone notification (Android needs a service worker to show it).
async function systemNotify(title, body) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const reg = 'serviceWorker' in navigator
      ? await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), 3000))])
      : null;
    if (reg) await reg.showNotification(title, { body, icon: '/icon-192.png', badge: '/icon-192.png', vibrate: [200, 100, 200], tag: title });
    else new Notification(title, { body, icon: '/icon-192.png' });
  } catch {}
}

// Watches TODAY's slots while the planner is open. Pending slots with an activity trigger a banner + sound + notification.
export function useReminders(uid) {
  const [cfg, setCfg] = useState(getRemSettings());
  const [today, setToday] = useState(key(new Date()));
  const [slots, setSlots] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const fired = useRef(new Set());

  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    const f = () => setCfg(getRemSettings());
    window.addEventListener('pl-rem', f);
    return () => window.removeEventListener('pl-rem', f);
  }, []);

  useEffect(
    () => onSnapshot(doc(db, 'schedules', uid, 'days', today), (s) => setSlots((s.data() || {}).slots || []), () => {}),
    [uid, today]
  );

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const k = key(now);
      if (k !== today) { setToday(k); return; }
      if (!cfg.on) return;
      const nowMin = now.getHours() * 60 + now.getMinutes();
      slots.forEach((s) => {
        if (!s.activity || s.status !== 'Pending') return;
        const diff = toMin(s.start) - nowMin;
        const id = `${today}:${s.id}:${s.start}`;
        if (diff < 0 || diff > cfg.mins || fired.current.has(id)) return;
        fired.current.add(id);
        const body = diff === 0 ? 'Starts now' : `Starts in ${diff} min (${hm(s.start)})`;
        setAlerts((a) => [...a, { id, title: s.activity, body }]);
        beep();
        systemNotify(s.activity, body);
      });
    };
    tick();
    const t = setInterval(tick, 15000);
    return () => clearInterval(t);
  }, [slots, cfg, today]);

  const dismiss = (id) => setAlerts((a) => a.filter((x) => x.id !== id));
  const test = () => {
    setAlerts((a) => [...a, { id: 'test' + Date.now(), title: 'Test reminder', body: 'This is how a reminder will look' }]);
    beep();
    systemNotify('Test reminder', 'This is how a reminder will look');
  };
  return { alerts, dismiss, test };
}