import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Logo, Field } from '../components/ui.jsx';
import { post } from '../lib/api.js';
import { useApp } from '../lib/app.jsx';

function AuthShell({ children }) {
  return (
    <div className="auth-wrap">
      <div className="auth-side">
        <Link to="/"><Logo /></Link>
        <div>
          <h2 className="display" style={{ fontSize: 46, lineHeight: 1 }}>No excuses.<br /><span className="grad-text">Just progress.</span></h2>
          <p className="muted" style={{ maxWidth: 380 }}>Join ALPHA MUSCLES and get a training system that grows with you — from your first squat to your first stage.</p>
        </div>
        <div className="muted small">© ALPHA MUSCLES</div>
      </div>
      <div className="auth-main"><div className="auth-card">{children}</div></div>
    </div>
  );
}

const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

export function Login() {
  const { refresh } = useApp();
  const nav = useNavigate();
  const loc = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!emailOk(form.email)) errs.email = 'Enter a valid email address';
    if (!form.password) errs.password = 'Password is required';
    setErrors(errs); setError('');
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      await post('/auth/login', form);
      const me = await refresh();
      nav(me?.profile?.onboarded ? loc.state?.from || '/app' : '/onboarding', { replace: true });
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <AuthShell>
      <div className="mobile-only mb"><Logo /></div>
      <h1 className="display" style={{ fontSize: 34 }}>Welcome back</h1>
      <p className="muted">Log in to continue your progress.</p>
      <form className="stack lg mt" onSubmit={submit} noValidate>
        {error && <div className="form-error" role="alert">{error}</div>}
        <Field label="Email" id="email" error={errors.email}>
          <input id="email" className={`input ${errors.email ? 'invalid' : ''}`} type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label="Password" id="password" error={errors.password}>
          <input id="password" className={`input ${errors.password ? 'invalid' : ''}`} type="password" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>
        <button className="btn primary lg block" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      </form>
      <p className="muted mt-lg">New to ALPHA? <Link to="/register">Create an account</Link></p>
    </AuthShell>
  );
}

export function Register() {
  const { refresh } = useApp();
  const nav = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '', agree: false });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const strength = [/.{8,}/, /[A-Za-z]/, /\d/, /[^A-Za-z0-9]/, /.{12,}/].filter((r) => r.test(form.password)).length;

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.name.trim().length < 2) errs.name = 'Name must be at least 2 characters';
    if (!emailOk(form.email)) errs.email = 'Enter a valid email address';
    if (form.password.length < 8) errs.password = 'Password must be at least 8 characters';
    else if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) errs.password = 'Use at least one letter and one number';
    if (form.confirm !== form.password) errs.confirm = 'Passwords do not match';
    if (!form.agree) errs.agree = 'Please confirm to continue';
    setErrors(errs); setError('');
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      await post('/auth/register', { name: form.name, email: form.email, password: form.password });
      await refresh();
      nav('/onboarding', { replace: true });
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  return (
    <AuthShell>
      <div className="mobile-only mb"><Logo /></div>
      <h1 className="display" style={{ fontSize: 34 }}>Create your account</h1>
      <p className="muted">Your transformation starts now.</p>
      <form className="stack lg mt" onSubmit={submit} noValidate>
        {error && <div className="form-error" role="alert">{error}</div>}
        <Field label="Full name" id="name" error={errors.name}><input id="name" className={`input ${errors.name ? 'invalid' : ''}`} autoComplete="name" value={form.name} onChange={set('name')} /></Field>
        <Field label="Email" id="email" error={errors.email}><input id="email" className={`input ${errors.email ? 'invalid' : ''}`} type="email" autoComplete="email" value={form.email} onChange={set('email')} /></Field>
        <Field label="Password" id="password" error={errors.password} hint="8+ characters with a letter and a number">
          <input id="password" className={`input ${errors.password ? 'invalid' : ''}`} type="password" autoComplete="new-password" value={form.password} onChange={set('password')} />
          {form.password && <div className={`bar ${strength >= 4 ? 'green' : strength >= 3 ? 'yellow' : ''}`} aria-label="Password strength"><i style={{ width: `${strength * 20}%` }} /></div>}
        </Field>
        <Field label="Confirm password" id="confirm" error={errors.confirm}><input id="confirm" className={`input ${errors.confirm ? 'invalid' : ''}`} type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} /></Field>
        <div className="field">
          <label className="row small" style={{ fontWeight: 500 }}><input type="checkbox" checked={form.agree} onChange={set('agree')} /> I understand ALPHA MUSCLES provides general fitness guidance, not medical advice.</label>
          {errors.agree && <span className="error">{errors.agree}</span>}
        </div>
        <button className="btn primary lg block" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
      </form>
      <p className="muted mt-lg">Already a member? <Link to="/login">Log in</Link></p>
    </AuthShell>
  );
}
