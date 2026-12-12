import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, Link } from 'react-router-dom';
import { Icon, Logo } from './ui.jsx';
import { useApp } from '../lib/app.jsx';
import { useReminders } from '../lib/notify.js';

const NAV = [
  { label: 'Command', items: [
    { to: '/app', icon: 'home', text: 'Dashboard', end: true },
    { to: '/app/coach', icon: 'bot', text: 'ALPHA AI Trainer' },
  ] },
  { label: 'Training', items: [
    { to: '/app/training/beginner', icon: 'star', text: 'Beginner' },
    { to: '/app/training/intermediate', icon: 'bolt', text: 'Intermediate' },
    { to: '/app/training/advanced', icon: 'fire', text: 'Advanced' },
    { to: '/app/training/professional', icon: 'trophy', text: 'Professional' },
    { to: '/app/planner', icon: 'calendar', text: 'Workout Planner' },
    { to: '/app/history', icon: 'history', text: 'Training History' },
  ] },
  { label: 'Learn', items: [
    { to: '/app/exercises', icon: 'dumbbell', text: 'Exercise Library' },
    { to: '/app/anatomy', icon: 'body', text: 'Muscle Anatomy' },
  ] },
  { label: 'Fuel', items: [
    { to: '/app/nutrition', icon: 'apple', text: 'Nutrition Center' },
    { to: '/app/meals', icon: 'utensils', text: 'Meal Planner' },
  ] },
  { label: 'Results', items: [
    { to: '/app/progress', icon: 'chart', text: 'Progress Tracker' },
    { to: '/app/gallery', icon: 'image', text: 'Transformation' },
    { to: '/app/challenges', icon: 'target', text: 'Challenges & XP' },
  ] },
  { label: 'You', items: [
    { to: '/app/profile', icon: 'user', text: 'Profile' },
    { to: '/app/settings', icon: 'settings', text: 'Settings' },
  ] },
];

export default function Layout() {
  const { user, profile, level, logout } = useApp();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const nav = useNavigate();
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [loc.pathname]);
  useReminders(profile);

  return (
    <div className="app-shell">
      <a href="#main" className="sr-only">Skip to content</a>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Main navigation">
        <div className="brand"><Link to="/app"><Logo /></Link></div>
        {NAV.map((g) => (
          <nav className="nav-group" key={g.label} aria-label={g.label}>
            <div className="label">{g.label}</div>
            {g.items.map((i) => (
              <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <Icon name={i.icon} />{i.text}
              </NavLink>
            ))}
          </nav>
        ))}
        <div style={{ marginTop: 'auto', padding: 16 }}>
          <button className="btn ghost block" onClick={async () => { await logout(); nav('/'); }}><Icon name="logout" />Log out</button>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <div className="row">
            <button className="btn ghost icon mobile-only" onClick={() => setOpen(true)} aria-label="Open menu"><Icon name="menu" /></button>
            <span className="mobile-only"><Logo size={28} word={false} /></span>
            <span className="desktop-only muted small">BUILD YOUR BODY. MASTER YOUR MIND. <b className="grad-text">BECOME ALPHA.</b></span>
          </div>
          <div className="row">
            <Link to="/app/workout" className="btn primary sm"><Icon name="play" />Train</Link>
            {level && <Link to="/app/challenges" className="level-pill" title={`${level.xp} XP`}><b>{level.level}</b>{level.rank}</Link>}
            <Link to="/app/profile" className="avatar" aria-label="Profile">{user?.name?.[0]?.toUpperCase()}</Link>
          </div>
        </header>
        <main id="main" className="page"><Outlet /></main>
      </div>
      <nav className="bottom-nav" aria-label="Quick navigation">
        <NavLink to="/app" end><Icon name="home" />Home</NavLink>
        <NavLink to="/app/planner"><Icon name="calendar" />Plan</NavLink>
        <NavLink to="/app/workout"><Icon name="dumbbell" />Train</NavLink>
        <NavLink to="/app/nutrition"><Icon name="apple" />Fuel</NavLink>
        <NavLink to="/app/coach"><Icon name="bot" />Coach</NavLink>
      </nav>
    </div>
  );
}
