import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from './firebase';
import { useSchedule } from './lib/useSchedule';
import { useReminders } from './lib/useReminders';
import { addDays, key, monday } from './lib/dates';
import Login from './components/Login';
import Plan from './components/Plan';
import Reports from './components/Reports';
import Reminders from './components/Reminders';
import logo from './assets/logo.png';
import './reminders.css';

export default function App() {
  const [user, setUser] = useState(undefined);
  useEffect(() => onAuthStateChanged(auth, setUser), []);
  if (user === undefined) {
    return (
      <div className="center">
        <div className="spinner" />
        <span className="small muted">Loading…</span>
      </div>
    );
  }
  if (!user) return <Login />;
  return <Shell user={user} />;
}

const PAGES = [
  ['plan', 'ti-layout-grid', 'Plan'],
  ['weekly', 'ti-chart-bar', 'Weekly'],
  ['monthly', 'ti-calendar-month', 'Monthly'],
  ['export', 'ti-file-export', 'Export'],
  ['remind', 'ti-bell', 'Reminders'],
];

function Shell({ user }) {
  const [page, setPage] = useState('plan');
  const [mode, setMode] = useState('day');
  const [date, setDate] = useState(new Date());
  const [clip, setClip] = useState(null);
  const [menu, setMenu] = useState(false);
  const [userMenu, setUserMenu] = useState(false);
  const [t, setT] = useState(null);
  const timer = useRef();

  // Which dates the live listener should cover.
  const [from, to] = useMemo(() => {
    if (page === 'monthly') return [key(new Date(date.getFullYear(), date.getMonth(), 1)), key(new Date(date.getFullYear(), date.getMonth() + 1, 0))];
    const m = monday(date);
    return [key(m), key(addDays(m, 7))];
  }, [page, key(date)]);

  const sch = useSchedule(user.uid, from, to);
  const rem = useReminders(user.uid);

  const toast = (msg, undo) => {
    setT({ msg, undo });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setT(null), 5000);
  };

  const name = (user.email || 'You').split('@')[0];
  const initials = name.slice(0, 2).toUpperCase();
  const go = (p) => { setPage(p); setMenu(false); };

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand-btn" onClick={() => go('plan')}>
          <img src={logo} alt="Flow" className="brand-logo-img" />
          <span className="brand-title">Flow</span>
        </button>

        <nav className="desktop-nav" aria-label="Primary navigation">
          {PAGES.map(([id, icon, text]) => (
            <button key={id} className={'nav-pill' + (page === id ? ' on' : '')} onClick={() => go(id)}>
              <i className={`ti ${icon}`} />
              <span>{text}</span>
            </button>
          ))}
        </nav>

        <div className="topbar-spacer" />

        <div className="user-wrap">
          <button
            className="avatar-btn"
            onClick={() => setUserMenu((v) => !v)}
            title={name}
            aria-label="Account menu"
          >
            {initials}
          </button>
          {userMenu && (
            <>
              <div className="user-backdrop" onClick={() => setUserMenu(false)} />
              <div className="user-menu">
                <div className="user-menu-head">
                  <b>{name}</b>
                  <small>Kamala Niketan</small>
                </div>
                <button
                  className="user-menu-item"
                  onClick={() => { signOut(auth); setUserMenu(false); }}
                >
                  <i className="ti ti-logout" />
                  <span>Sign out</span>
                </button>
              </div>
            </>
          )}
        </div>

        <button
          className="hamburger-btn"
          onClick={() => setMenu(true)}
          aria-label="Open navigation menu"
        >
          <i className="ti ti-menu-2" />
        </button>
      </header>

      {menu && (
        <>
          <div className="drawer-backdrop" onClick={() => setMenu(false)} />
          <aside className="drawer">
            <div className="drawer-head">
              <div className="brand-btn" style={{ pointerEvents: 'none' }}>
                <img src={logo} alt="Flow" className="brand-logo-img" />
                <span className="brand-title">Flow</span>
              </div>
              <button className="drawer-close" onClick={() => setMenu(false)} aria-label="Close menu">
                <i className="ti ti-x" />
              </button>
            </div>

            <nav className="drawer-nav" aria-label="Mobile navigation">
              {PAGES.map(([id, icon, text]) => (
                <button key={id} className={'drawer-pill' + (page === id ? ' on' : '')} onClick={() => go(id)}>
                  <i className={`ti ${icon}`} />
                  <span>{text}</span>
                </button>
              ))}
            </nav>

            <div className="drawer-foot">
              <div className="drawer-user">
                <span className="avatar-btn" style={{ display: 'grid', placeItems: 'center' }}>{initials}</span>
                <div>
                  <b>{name}</b>
                  <small>Kamala Niketan</small>
                </div>
              </div>
              <button className="drawer-signout" onClick={() => signOut(auth)}>
                <i className="ti ti-logout" />
                <span>Sign out</span>
              </button>
            </div>
          </aside>
        </>
      )}

      <main className="main">
        {page === 'plan' && <Plan sch={sch} userId={user.uid} date={date} setDate={setDate} mode={mode} setMode={setMode} clip={clip} setClip={setClip} toast={toast} />}
        {(page === 'weekly' || page === 'monthly' || page === 'export') && <Reports kind={page} sch={sch} date={date} setDate={setDate} toast={toast} />}
        {page === 'remind' && <Reminders sch={sch} rem={rem} toast={toast} />}
      </main>

      {rem.alerts.length > 0 && (
        <div className="rem-stack">
          {rem.alerts.map((a) => (
            <div className="rem" key={a.id}>
              <div><b><i className="ti ti-alarm" /> {a.title}</b><small>{a.body}</small></div>
              <button className="primary" onClick={() => rem.dismiss(a.id)}>OK</button>
            </div>
          ))}
        </div>
      )}

      {t && (
        <div className="toast">
          <span>{t.msg}</span>
          {t.undo && sch.canUndo && <button className="link" onClick={() => { sch.undo(); setT(null); }}>Undo</button>}
        </div>
      )}
    </div>
  );
}
