import { useState } from 'react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../firebase';
import logo from '../assets/logo.png';

export default function Login() {
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr('');
    try { await signInWithEmailAndPassword(auth, email.trim(), pass); }
    catch { setErr('Wrong email or password.'); }
    setBusy(false);
  };

  return (
    <div className="login">
      <div className="login-wrap">
        <div className="login-head">
          <img src={logo} alt="Flow" className="brand-logo-img big" />
          <h1>Flow</h1>
          <p>Daily Planner · Kamala Niketan</p>
        </div>

        <form className="card" onSubmit={submit}>
          <h2 style={{ fontSize: 18 }}>Sign in to your account</h2>
          <label>Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
          </label>
          <label>Password
            <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder="••••••••" required />
          </label>
          {err && <div className="err">{err}</div>}
          <button className="primary" disabled={busy} style={{ padding: '10px 16px', marginTop: 4 }}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="muted small center-text" style={{ padding: 0 }}>Need access? Ask the admin.</p>
      </div>
    </div>
  );
}
