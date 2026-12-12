import { Link } from 'react-router-dom';
import { Logo } from '../components/ui.jsx';
import LevelShowcase from '../components/LevelShowcase.jsx';
import { LEVELS } from '@shared/programs.js';
import { EXERCISES } from '@shared/exercises.js';

const FEATURES = [
  { ico: '🤖', t: 'ALPHA AI Trainer', d: 'Personalised plans, technique coaching and rest-day calls built on your real training data.' },
  { ico: '🏋️', t: 'Smart Workout Logger', d: 'Sets, reps, rest timer, stopwatch, automatic PR detection and progressive-overload suggestions.' },
  { ico: '🥗', t: 'Nutrition Center', d: 'Safe calorie & macro targets, food database, meal planner and water tracking — fitted to your diet.' },
  { ico: '📈', t: 'Transformation Tracker', d: 'Body stats, progress photos, strength curves, weekly reports and readiness monitoring.' },
];

export default function Welcome() {
  return (
    <div className="landing">
      <nav className="landing-nav">
        <Logo />
        <div className="row"><Link to="/login" className="btn ghost">Log in</Link><Link to="/register" className="btn primary">Join free</Link></div>
      </nav>
      <section className="hero">
        <div>
          <div className="eyebrow">The ultimate fitness & bodybuilding app</div>
          <h1 style={{ marginTop: 14 }}>Build your body.<br />Master your mind.<br /><span className="grad-text">Become Alpha.</span></h1>
          <p className="lead">Your digital fitness headquarters — four complete training pathways from first gym visit to competition stage, an AI personal trainer, nutrition, analytics and gamification in one premium app.</p>
          <div className="row wrap"><Link to="/register" className="btn primary lg">Start your transformation</Link><Link to="/login" className="btn lg">I already have an account</Link></div>
          <div className="row wrap mt-lg" style={{ gap: 26 }}>
            <div className="stat"><div className="value">{EXERCISES.length}+</div><div className="label">Exercises</div></div>
            <div className="stat"><div className="value">4</div><div className="label">Training levels</div></div>
            <div className="stat"><div className="value">11</div><div className="label">Muscle groups</div></div>
          </div>
        </div>
        <div className="hero-visual">
          <div className="eyebrow t-center mb-sm">Your level evolution · drag to rotate</div>
          <LevelShowcase cycle height={400} />
        </div>
      </section>
      <section className="feature-strip">
        {FEATURES.map((f) => <div className="feature" key={f.t}><div className="ico">{f.ico}</div><h3>{f.t}</h3><p>{f.d}</p></div>)}
      </section>
      <section className="levels-strip">
        {LEVELS.map((l) => (
          <div className="feature" key={l.id} style={{ borderTop: `3px solid ${l.color}` }}>
            <div className="eyebrow" style={{ color: l.color }}>Level {l.n} · {l.tag}</div>
            <h3 className="display" style={{ fontSize: 24, margin: '6px 0' }}>{l.name}</h3>
            <p>{l.summary}</p>
          </div>
        ))}
      </section>
      <footer className="center muted small" style={{ paddingBottom: 30 }}>ALPHA MUSCLES — NO EXCUSES. JUST PROGRESS.
        <p className="credit">3D body model: <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/desc.html" target="_blank" rel="noopener noreferrer">BodyParts3D</a>, © The Database Center for Life Science, licensed under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a> (simplified and recolored).</p>
      </footer>
    </div>
  );
}
