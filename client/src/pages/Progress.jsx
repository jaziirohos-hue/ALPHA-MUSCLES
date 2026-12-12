import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useFetch, useApp } from '../lib/app.jsx';
import { post, del } from '../lib/api.js';
import { PageHead, Tabs, Field, Spinner, Ring, Seg, Empty, Icon } from '../components/ui.jsx';
import { LineChart, BarChart, HBars } from '../components/charts.jsx';
import { getExercise } from '@shared/exercises.js';
import { isoDate, readinessScore, readinessAdvice } from '@shared/logic.js';
import { fmtDate, fmtNum, muscleName } from '../lib/format.js';

const MEASURES = [['weight', 'Weight', 'kg', 30, 300], ['body_fat', 'Body fat', '%', 3, 60], ['chest', 'Chest', 'cm', 50, 200], ['waist', 'Waist', 'cm', 40, 200], ['arms', 'Arms', 'cm', 15, 70], ['thighs', 'Thighs', 'cm', 30, 120], ['hips', 'Hips', 'cm', 50, 200]];

function BodyTab() {
  const { data, reload, loading } = useFetch('/progress/body');
  const { profile, reward, toast, refresh } = useApp();
  const [f, setF] = useState({ date: isoDate() });
  const [errors, setErrors] = useState({});
  const [metric, setMetric] = useState('weight');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    for (const [k, l, , min, max] of MEASURES) if (f[k] !== undefined && f[k] !== '' && !(+f[k] >= min && +f[k] <= max)) errs[k] = `${l} must be ${min}–${max}`;
    const any = MEASURES.some(([k]) => f[k] !== undefined && f[k] !== '');
    if (!any) errs.form = 'Enter at least one measurement';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const body = { date: f.date }; for (const [k] of MEASURES) if (f[k] !== undefined && f[k] !== '') body[k] = +f[k];
      reward(await post('/progress/body', body)); toast('Measurements saved', 'success'); setF({ date: isoDate() }); reload(); refresh();
    } catch (err) { toast(err.message, 'error'); } finally { setBusy(false); }
  };
  const remove = async (id) => { try { await del(`/progress/body/${id}`); reload(); } catch (e) { toast(e.message, 'error'); } };
  const series = (data || []).filter((r) => r[metric] != null).map((r) => ({ x: r.date, y: r[metric] }));
  const m = MEASURES.find((x) => x[0] === metric);
  const first = series[0]?.y; const last = series[series.length - 1]?.y;
  return (
    <div className="grid g3">
      <div className="card span2">
        <div className="card-head"><h3>Body transformation</h3><select className="input sm" style={{ width: 'auto' }} value={metric} onChange={(e) => setMetric(e.target.value)} aria-label="Metric">{MEASURES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        {series.length >= 1 ? (
          <>
            <div className="row wrap mb" style={{ gap: 24 }}>
              <div className="stat"><div className="label">Current</div><div className="value">{fmtNum(last, 1)}<small>{m[2]}</small></div></div>
              {series.length > 1 && <div className="stat"><div className="label">Change</div><div className={`value ${last - first <= 0 ? '' : ''}`}>{last - first > 0 ? '+' : ''}{fmtNum(last - first, 1)}<small>{m[2]}</small></div></div>}
              {metric === 'weight' && profile.target_weight_kg && <div className="stat"><div className="label">Target</div><div className="value">{profile.target_weight_kg}<small>kg</small></div></div>}
            </div>
            <LineChart data={series} unit={` ${m[2]}`} target={metric === 'weight' ? profile.target_weight_kg : undefined} label={m[1]} />
          </>
        ) : loading ? <Spinner /> : <Empty icon="📏" title={`No ${m[1].toLowerCase()} logged yet`}>Use the form to log your first measurement.</Empty>}
        {data?.length > 0 && (
          <div className="table-wrap mt"><table className="table"><thead><tr><th>Date</th>{MEASURES.map(([k, l]) => <th key={k}>{l}</th>)}<th /></tr></thead>
            <tbody>{[...data].reverse().slice(0, 10).map((r) => <tr key={r.id}><td className="nowrap">{fmtDate(r.date)}</td>{MEASURES.map(([k]) => <td key={k}>{r[k] ?? '—'}</td>)}<td><button className="btn ghost icon" onClick={() => remove(r.id)} aria-label="Delete entry"><Icon name="trash" /></button></td></tr>)}</tbody></table></div>
        )}
      </div>
      <form className="card stack" onSubmit={submit} noValidate>
        <div className="card-head" style={{ marginBottom: 4 }}><h3>Log measurements</h3></div>
        {errors.form && <div className="form-error">{errors.form}</div>}
        <Field label="Date" id="bd"><input id="bd" type="date" className="input" max={isoDate()} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <div className="grid g2" style={{ gap: 10 }}>
          {MEASURES.map(([k, l, u]) => (
            <Field key={k} label={`${l} (${u})`} id={`m-${k}`} error={errors[k]}><input id={`m-${k}`} type="number" step="0.1" className={`input sm ${errors[k] ? 'invalid' : ''}`} value={f[k] ?? ''} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>
          ))}
        </div>
        <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        <div className="tiny muted">Tip: weigh in first thing in the morning, 3+ times per week, and watch the trend — not daily swings.</div>
      </form>
    </div>
  );
}

function ReadinessTab() {
  const { data, reload } = useFetch('/progress/checkins');
  const { reward, toast } = useApp();
  const [f, setF] = useState({ sleep_hours: 7.5, sleep_quality: 3, soreness: 2, energy: 3, stress: 2 });
  const score = readinessScore(f);
  const save = async () => { try { const r = await post('/progress/checkins', f); reward(r); toast(`Readiness ${r.score}/100 — ${r.advice}`, 'success'); reload(); } catch (e) { toast(e.message, 'error'); } };
  const Scale = ({ k, label, lo, hi }) => (
    <div className="field"><span className="label-text">{label}: <b>{f[k]}</b>/5 <span className="tiny muted">({lo} → {hi})</span></span>
      <div className="seg" role="radiogroup" aria-label={label}>{[1, 2, 3, 4, 5].map((v) => <button key={v} type="button" role="radio" aria-checked={f[k] === v} className={f[k] === v ? 'on' : ''} onClick={() => setF({ ...f, [k]: v })}>{v}</button>)}</div></div>
  );
  return (
    <div className="grid g2">
      <div className="card stack lg">
        <div className="card-head" style={{ marginBottom: 0 }}><h3>Daily readiness check-in</h3>{data?.today && <span className="badge green">Done today: {data.today.score}</span>}</div>
        <Field label={`Sleep: ${f.sleep_hours} hours`} id="sl"><input id="sl" type="range" min="3" max="12" step="0.5" value={f.sleep_hours} onChange={(e) => setF({ ...f, sleep_hours: +e.target.value })} /></Field>
        <Scale k="sleep_quality" label="Sleep quality" lo="poor" hi="excellent" />
        <Scale k="soreness" label="Muscle soreness" lo="none" hi="very sore" />
        <Scale k="energy" label="Energy" lo="drained" hi="charged" />
        <Scale k="stress" label="Stress" lo="calm" hi="very stressed" />
        <div className="row" style={{ gap: 16 }}>
          <Ring value={score} size={90} color={score >= 70 ? '#22c55e' : score >= 50 ? undefined : '#ef4444'}><b>{score}</b></Ring>
          <div className="small muted" style={{ flex: 1 }}>{readinessAdvice(score)}</div>
        </div>
        <button className="btn primary" onClick={save}>{data?.today ? 'Update check-in' : 'Save check-in (+5 XP)'}</button>
      </div>
      <div className="card">
        <div className="card-head"><h3>Readiness trend</h3></div>
        {data?.items?.length > 1 ? <LineChart data={[...data.items].reverse().map((c) => ({ x: c.date, y: c.score }))} yZero label="Readiness" /> : <Empty icon="🧠" title="Check in daily">Your recovery trend appears after two check-ins.</Empty>}
        <div className="list mt">{data?.items?.slice(0, 7).map((c) => <div key={c.date} className="list-item small"><span style={{ flex: 1 }}>{fmtDate(c.date, { weekday: 'short', month: 'short', day: 'numeric' })}</span><span className="muted">😴 {c.sleep_hours}h · 💥 {c.soreness}/5 · ⚡ {c.energy}/5</span><b style={{ width: 34, textAlign: 'right' }}>{c.score}</b></div>)}</div>
      </div>
    </div>
  );
}

function StrengthTab() {
  const { data: prs } = useFetch('/training/prs');
  const lifts = (prs || []).filter((p) => p.e1rm > 0);
  const [ex, setEx] = useState('');
  const sel = ex || lifts[0]?.exercise_id;
  const { data: hist } = useFetch(sel ? `/training/exercise/${sel}/history` : null, [sel]);
  if (!prs) return <Spinner />;
  if (!lifts.length) return <Empty icon="🏋️" title="No strength data yet"><Link to="/app/workout">Log a workout</Link> to see strength progression.</Empty>;
  return (
    <div className="grid g3">
      <div className="card span2">
        <div className="card-head"><h3>Strength progression (estimated 1RM)</h3><select className="input sm" style={{ width: 'auto' }} value={sel} onChange={(e) => setEx(e.target.value)} aria-label="Exercise">{lifts.map((p) => <option key={p.exercise_id} value={p.exercise_id}>{getExercise(p.exercise_id)?.name}</option>)}</select></div>
        {hist ? <LineChart data={hist.sessions.map((s) => ({ x: s.date, y: s.e1rm }))} unit=" kg" label="Estimated 1RM" /> : <Spinner />}
        {hist?.suggestion && <div className="notice small mt">📈 Next session: {hist.suggestion.message}</div>}
      </div>
      <div className="card">
        <div className="card-head"><h3>Top lifts</h3></div>
        <div className="list">{lifts.slice(0, 10).map((p) => <button key={p.exercise_id} className="list-item" style={{ background: 'none', border: 0, borderBottom: '1px solid var(--line)', width: '100%', textAlign: 'left', cursor: 'pointer', color: 'inherit' }} onClick={() => setEx(p.exercise_id)}><span style={{ flex: 1 }} className="small">{getExercise(p.exercise_id)?.name}</span><b>{fmtNum(p.e1rm, 1)}</b></button>)}</div>
      </div>
    </div>
  );
}

function AnalyticsTab() {
  const [days, setDays] = useState(56);
  const { data } = useFetch(`/progress/analytics?days=${days}`, [days]);
  if (!data) return <Spinner />;
  const muscles = Object.entries(data.muscleSets).sort((a, b) => b[1] - a[1]).map(([m, v]) => ({ x: m, label: muscleName(m), y: v }));
  return (
    <div className="stack lg">
      <Seg label="Range" value={days} onChange={setDays} options={[{ id: 28, label: '4 weeks' }, { id: 56, label: '8 weeks' }, { id: 84, label: '12 weeks' }, { id: 182, label: '6 months' }]} />
      <div className="grid g4">
        <div className="card"><div className="stat"><div className="label">Activity streak</div><div className="value">{data.streaks.current}<small>days</small></div><div className="tiny muted">Best: {data.streaks.best}</div></div></div>
        <div className="card"><div className="stat"><div className="label">Week streak</div><div className="value">{data.streaks.weekStreak}<small>weeks</small></div><div className="tiny muted">Target {data.streaks.weeklyTarget}/week</div></div></div>
        <div className="card"><div className="stat"><div className="label">Sessions</div><div className="value">{data.weekly.reduce((a, w) => a + w.workouts, 0)}</div><div className="tiny muted">in range</div></div></div>
        <div className="card"><div className="stat"><div className="label">Avg RPE</div><div className="value">{data.avgRpe ?? '—'}</div><div className="tiny muted">from logged sets</div></div></div>
      </div>
      <div className="grid g2">
        <div className="card"><div className="card-head"><h3>Weekly volume (kg)</h3></div><BarChart data={data.weekly.map((w) => ({ x: w.week, y: w.volume }))} unit=" kg" label="Weekly volume" /></div>
        <div className="card"><div className="card-head"><h3>Workout consistency</h3></div><BarChart data={data.weekly.map((w) => ({ x: w.week, y: w.workouts }))} target={data.streaks.weeklyTarget} label="Workouts per week" /></div>
      </div>
      <div className="card"><div className="card-head"><h3>Weekly hard sets per muscle</h3><span className="tiny muted">Primary = 1 set, secondary = ½</span></div>
        {muscles.length ? <HBars data={muscles} max={24} unit=" sets/wk" zones={(v) => (v < 6 ? { label: 'Low', color: 'red', bar: 'yellow' } : v <= 20 ? { label: 'Productive', color: 'green', bar: 'green' } : { label: 'Very high', color: 'orange' })} /> : <Empty icon="📊" title="No sets logged in range" />}
      </div>
    </div>
  );
}

function ReportTab() {
  const [period, setPeriod] = useState('week');
  const { data: r } = useFetch(`/progress/report?period=${period}`, [period]);
  return (
    <div className="stack lg">
      <Seg label="Period" value={period} onChange={setPeriod} options={[{ id: 'week', label: 'Weekly report' }, { id: 'month', label: 'Monthly report' }]} />
      {!r ? <Spinner /> : (
        <>
          <div className="card hero-card">
            <div className="eyebrow">{fmtDate(r.from)} – {fmtDate(r.to)}</div>
            <h2 className="display" style={{ fontSize: 28, margin: '6px 0 12px' }}>Your {period === 'week' ? 'weekly' : 'monthly'} report</h2>
            <ul className="stack" style={{ margin: 0, paddingLeft: 18 }}>{r.highlights.map((h, i) => <li key={i}>{h}</li>)}</ul>
          </div>
          <div className="grid g4">
            <div className="card"><div className="stat"><div className="label">Workouts</div><div className="value">{r.workouts}</div><div className={`delta ${r.workouts >= r.prevWorkouts ? 'up' : 'down'}`}>{r.workouts - r.prevWorkouts >= 0 ? '+' : ''}{r.workouts - r.prevWorkouts} vs previous</div></div></div>
            <div className="card"><div className="stat"><div className="label">Consistency</div><div className="value">{r.consistency}<small>%</small></div><div className="tiny muted">{r.workouts}/{r.plannedSessions} sessions</div></div></div>
            <div className="card"><div className="stat"><div className="label">Volume</div><div className="value">{fmtNum(r.volume)}<small>kg</small></div>{r.prevVolume > 0 && <div className={`delta ${r.volume >= r.prevVolume ? 'up' : 'down'}`}>{Math.round(((r.volume - r.prevVolume) / r.prevVolume) * 100)}%</div>}</div></div>
            <div className="card"><div className="stat"><div className="label">PRs</div><div className="value">{r.prs}</div><div className="tiny muted">{r.sets} sets · {r.avgMinutes} min avg</div></div></div>
          </div>
          <div className="grid g2">
            <div className="card"><div className="card-head"><h3>Nutrition</h3></div>
              <div className="grid g3">
                <div className="stat"><div className="label">Days logged</div><div className="value">{r.nutrition.daysLogged}</div></div>
                <div className="stat"><div className="label">Avg kcal</div><div className="value">{fmtNum(r.nutrition.avgKcal)}</div><div className="tiny muted">target {r.nutrition.targets?.kcal}</div></div>
                <div className="stat"><div className="label">Avg protein</div><div className="value">{fmtNum(r.nutrition.avgProtein)}<small>g</small></div><div className="tiny muted">target {r.nutrition.targets?.protein}</div></div>
              </div>
              {r.weightChange != null && <div className="notice mt">⚖️ Weight change: <b>{r.weightChange > 0 ? '+' : ''}{r.weightChange} kg</b></div>}
            </div>
            <div className="card"><div className="card-head"><h3>🏆 Records this {period}</h3></div>
              {r.prList.length ? <div className="list">{r.prList.map((p, i) => <div key={i} className="list-item small"><span style={{ flex: 1 }}>{getExercise(p.exercise_id)?.name}</span><b>{p.weight} kg × {p.reps}</b><span className="muted">{fmtDate(p.date)}</span></div>)}</div> : <div className="muted small">No PRs this {period} — keep pushing.</div>}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function Progress() {
  const [tab, setTab] = useState('body');
  return (
    <div>
      <PageHead eyebrow="Results" title="Progress Tracker" actions={<Link to="/app/gallery" className="btn"><Icon name="camera" />Transformation photos</Link>}>Body measurements, strength curves, recovery monitoring and performance reports.</PageHead>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'body', label: 'Body stats' }, { id: 'strength', label: 'Strength' }, { id: 'readiness', label: 'Recovery' }, { id: 'analytics', label: 'Analytics' }, { id: 'report', label: 'Reports' }]} />
      {tab === 'body' && <BodyTab />}
      {tab === 'strength' && <StrengthTab />}
      {tab === 'readiness' && <ReadinessTab />}
      {tab === 'analytics' && <AnalyticsTab />}
      {tab === 'report' && <ReportTab />}
    </div>
  );
}
