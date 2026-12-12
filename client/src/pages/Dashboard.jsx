import { Link, useNavigate } from 'react-router-dom';
import { useFetch, useApp } from '../lib/app.jsx';
import { post } from '../lib/api.js';
import { Icon, Ring, Bar, Spinner, ErrorBox } from '../components/ui.jsx';
import { LineChart } from '../components/charts.jsx';
import Body3D from '../components/Body3D.jsx';
import { LEVELS } from '@shared/programs.js';
import { fmtNum, pct, fmtDate } from '../lib/format.js';
import { getExercise } from '@shared/exercises.js';
import { addDays, readinessAdvice, isoDate } from '@shared/logic.js';

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function Dashboard() {
  const { data: d, loading, error, reload } = useFetch('/dashboard');
  const { reward, toast, profile } = useApp();
  const nav = useNavigate();
  if (loading && !d) return <Spinner />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;

  const t = d.targets || {};
  const startToday = async () => {
    try {
      if (d.active) return nav('/app/workout');
      await post('/training/workouts/start', d.today && !d.today.workout_id ? { plannedId: d.today.id } : {});
      nav('/app/workout');
    } catch (e) { toast(e.message, 'error'); }
  };
  const addWater = async (ml) => { try { const r = await post('/nutrition/water', { delta: ml }); reward(r); reload(); } catch (e) { toast(e.message, 'error'); } };
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const weekDays = DOW.map((name, i) => {
    const date = addDays(d.week.start, i);
    const done = d.week.done.find((w) => w.date === date);
    const plan = d.week.planned.find((p) => p.date === date);
    return { name, date, done, plan };
  });

  return (
    <div className="stack lg">
      <div className="page-head" style={{ marginBottom: 0 }}>
        <div>
          <div className="eyebrow">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</div>
          <h1 className="display">{greet}, {d.user.name.split(' ')[0]}</h1>
          <p>{d.program ? <>Active program: <b style={{ color: '#fff' }}>{d.program}</b></> : 'No active program yet — pick one on your level page or ask ALPHA AI.'}</p>
        </div>
        <div className="row"><span className="badge orange">🔥 {d.streaks.current}-day streak</span><span className="badge">Week streak {d.streaks.weekStreak}</span></div>
      </div>

      {/* 3D physique for the user's level */}
      {(() => {
        const i = LEVELS.findIndex((l) => l.id === profile.level); const L = LEVELS[i] || LEVELS[0]; const next = LEVELS[i + 1];
        return (
          <div className="card" style={{ padding: 12 }}>
            <div className="level-stage">
              <Body3D level={L.id} height={300} label={`Your 3D ${L.name} physique. Drag to rotate.`} />
              <div className="level-tag"><span className="eyebrow">Your physique · Level {L.n}</span><b className="display">{L.name}</b></div>
            </div>
            <div className="row between mt-sm" style={{ padding: '0 4px' }}>
              <span className="small muted">{next ? <>Next: <b style={{ color: '#fff' }}>{next.name}</b> — {next.tag.toLowerCase()}</> : 'Elite level reached'}</span>
              <Link to={`/app/training/${L.id}`} className="btn sm">My level ›</Link>
            </div>
          </div>
        );
      })()}

      <div className="grid g3">
        {/* Today's workout */}
        <div className="card hero-card span2">
          <div className="row between">
            <div className="eyebrow">Today’s workout</div>
            {d.readiness != null && <span className={`badge ${d.readiness >= 70 ? 'green' : d.readiness >= 50 ? 'orange' : 'red'}`}>Readiness {d.readiness}</span>}
          </div>
          {d.active ? (
            <>
              <h2 className="display" style={{ fontSize: 32, margin: '8px 0' }}>{d.active.name}</h2>
              <p className="muted">Workout in progress — started {new Date(d.active.started_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.</p>
              <button className="btn primary lg" onClick={startToday}><Icon name="play" />Resume workout</button>
            </>
          ) : d.today ? (
            <>
              <h2 className="display" style={{ fontSize: 32, margin: '8px 0' }}>{d.today.name}</h2>
              <div className="row wrap" style={{ gap: 6 }}>{d.today.exercises.slice(0, 6).map((e) => <span key={e.id} className="badge">{getExercise(e.id)?.name} · {e.sets}×{e.reps[0]}–{e.reps[1]}</span>)}</div>
              <div className="row mt">
                {d.today.workout_id ? <span className="badge green"><Icon name="check" size={14} />Completed</span> : <button className="btn primary lg" onClick={startToday}><Icon name="play" />Start workout</button>}
                <Link to="/app/planner" className="btn">View week</Link>
              </div>
            </>
          ) : (
            <>
              <h2 className="display" style={{ fontSize: 32, margin: '8px 0' }}>Rest or freestyle</h2>
              <p className="muted">Nothing scheduled today. Recover, or start a freestyle session and log as you go.</p>
              <div className="row wrap"><button className="btn primary" onClick={startToday}><Icon name="play" />Freestyle workout</button><Link to="/app/planner" className="btn">Schedule a program</Link></div>
            </>
          )}
        </div>

        {/* Level & goal */}
        <div className="card">
          <div className="row between"><div className="eyebrow">Level {d.level.level} · {d.level.rank}</div><Link to="/app/challenges" className="small">XP ›</Link></div>
          <div className="row mt" style={{ gap: 18 }}>
            <Ring value={d.goal.pct} size={110}><b>{d.goal.pct}%</b><span className="tiny muted">goal</span></Ring>
            <div className="stack" style={{ gap: 6, flex: 1 }}>
              <div className="small muted">{d.goal.label}</div>
              <div className="small"><b>{fmtNum(d.level.xp)}</b> XP</div>
              <Bar value={d.level.pct} label="Level progress" />
              <div className="tiny muted">{fmtNum(d.level.next - d.level.xp)} XP to level {d.level.level + 1}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Weekly schedule */}
      <div className="card">
        <div className="card-head"><h3>This week</h3><span className="small muted">{d.streaks.thisWeek}/{d.streaks.weeklyTarget} sessions</span></div>
        <div className="week-strip">
          {weekDays.map((w) => (
            <div key={w.date} className={`week-day ${w.done ? 'done' : w.plan ? 'plan' : ''} ${w.date === isoDate() ? 'today' : ''}`} title={w.done?.name || w.plan?.name || 'Rest'}>
              <div className="d">{w.name}</div>
              <div className="dot">{w.done ? '✓' : new Date(w.date + 'T12:00').getDate()}</div>
              <div className="nm">{w.done?.name || w.plan?.name || 'Rest'}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid g4">
        <div className="card">
          <div className="row between"><div className="stat"><div className="label">Calories</div><div className="value">{fmtNum(d.totals.kcal)}<small>/ {fmtNum(t.kcal)}</small></div></div><div className="stat-icon">🔥</div></div>
          <Bar value={d.totals.kcal} max={t.kcal} label="Calories" /><div className="tiny muted mt-sm">{t.kcal ? `${fmtNum(Math.max(0, t.kcal - d.totals.kcal))} kcal remaining` : 'Complete profile for targets'}</div>
        </div>
        <div className="card">
          <div className="row between"><div className="stat"><div className="label">Protein</div><div className="value">{d.totals.p}<small>/ {t.protein} g</small></div></div><div className="stat-icon">🥩</div></div>
          <Bar value={d.totals.p} max={t.protein} color="blue" label="Protein" /><div className="tiny muted mt-sm">{pct(d.totals.p, t.protein)}% of target</div>
        </div>
        <div className="card">
          <div className="row between"><div className="stat"><div className="label">Water</div><div className="value">{(d.totals.water / 1000).toFixed(1)}<small>/ {(t.water / 1000).toFixed(1)} L</small></div></div><div className="stat-icon">💧</div></div>
          <Bar value={d.totals.water} max={t.water} color="blue" label="Water" />
          <div className="row mt-sm"><button className="btn sm" onClick={() => addWater(250)}>+250 ml</button><button className="btn sm" onClick={() => addWater(500)}>+500 ml</button></div>
        </div>
        <div className="card">
          <div className="row between"><div className="stat"><div className="label">Body weight</div><div className="value">{fmtNum(d.profile.weight_kg, 1)}<small>kg</small></div></div><div className="stat-icon">⚖️</div></div>
          {d.weights.length >= 2 ? (() => { const c = Math.round((d.weights[d.weights.length - 1].weight - d.weights[0].weight) * 10) / 10; return <div className={`small ${c <= 0 ? 'up' : 'muted'}`}>{c > 0 ? '+' : ''}{c} kg since {fmtDate(d.weights[0].date)}</div>; })() : <div className="tiny muted">Log weigh-ins to see your trend</div>}
          <Link to="/app/progress" className="btn sm mt-sm">Log weight</Link>
        </div>
      </div>

      <div className="grid g3">
        <div className="card span2">
          <div className="card-head"><h3>Workout performance · last 4 weeks</h3><Link to="/app/progress" className="link">Analytics ›</Link></div>
          {d.volumeSeries.length ? <LineChart data={d.volumeSeries.map((v) => ({ x: v.date, y: Math.round(v.volume) }))} unit=" kg" label="Training volume" /> : <div className="empty"><div className="big">📊</div>Complete workouts to see your volume trend.</div>}
        </div>
        <div className="card">
          <div className="card-head"><h3>🤖 ALPHA AI says</h3><Link to="/app/coach" className="link">Chat ›</Link></div>
          <div className="stack">
            {d.recommendations.map((r, i) => (
              <Link key={i} to={r.link} className="row" style={{ alignItems: 'flex-start', color: 'inherit', padding: '8px 0', borderBottom: i < d.recommendations.length - 1 ? '1px solid var(--line)' : 0 }}>
                <span style={{ fontSize: 20 }}>{r.icon}</span>
                <div><div style={{ fontWeight: 700, fontSize: 14 }}>{r.title}</div><div className="small muted">{r.text}</div></div>
              </Link>
            ))}
            {d.readiness != null && <div className="tiny muted">{readinessAdvice(d.readiness)}</div>}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head"><h3>🎯 Daily challenges</h3><Link to="/app/challenges" className="link">All challenges ›</Link></div>
        <div className="grid g3">
          {d.challenges.map((c) => (
            <div key={c.id} className="card tight" style={{ background: 'var(--bg-2)' }}>
              <div className="row between"><b>{c.name}</b><span className="badge orange">+{c.xp} XP</span></div>
              <div className="small muted">{c.desc}</div>
              <Bar value={c.progress} label={c.name} /><div className="tiny muted mt-sm">{c.claimed ? '✓ Claimed' : c.complete ? 'Complete — claim on Challenges' : `${c.progress}%`}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
