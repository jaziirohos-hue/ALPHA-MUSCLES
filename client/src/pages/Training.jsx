import { useState } from 'react';
import Body3D from '../components/Body3D.jsx';
import { useParams, Navigate, useNavigate, Link } from 'react-router-dom';
import { LEVELS, programsForLevel } from '@shared/programs.js';
import { LESSONS } from '@shared/education.js';
import { getExercise } from '@shared/exercises.js';
import { isoDate, addDays, readinessAdvice } from '@shared/logic.js';
import { useApp, useFetch } from '../lib/app.jsx';
import { post, put } from '../lib/api.js';
import { Icon, Modal, Field, Bar, Ring } from '../components/ui.jsx';
import { HBars, LineChart } from '../components/charts.jsx';
import { muscleName, fmtNum, fmtDate } from '../lib/format.js';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function LessonModal({ lesson, done, onClose, onDone }) {
  return (
    <Modal title={lesson.title} onClose={onClose} footer={<>
      <button className="btn" onClick={onClose}>Close</button>
      <button className="btn primary" disabled={done} onClick={onDone}>{done ? '✓ Completed' : 'Mark complete (+30 XP)'}</button>
    </>}>
      <div className="stack">{lesson.body.map((p, i) => <p key={i} style={{ margin: 0, color: 'var(--text-2)' }}>{p}</p>)}</div>
    </Modal>
  );
}

export function useLessons() {
  const { data, reload } = useFetch('/progress/lessons');
  const { reward, toast } = useApp();
  const done = new Set((data || []).map((x) => x.lesson_id));
  const complete = async (id) => { try { reward(await post(`/progress/lessons/${id}`)); reload(); } catch (e) { toast(e.message, 'error'); } };
  return { done, complete };
}

export function ProgramCard({ program, active }) {
  const { toast, refresh } = useApp();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [sched, setSched] = useState(null);
  const [busy, setBusy] = useState(false);

  const startDay = async (dayKey) => {
    try { await post('/training/workouts/start', { programId: program.id, dayKey }); nav('/app/workout'); }
    catch (e) { toast(e.message, 'error'); if (e.status === 409) nav('/app/workout'); }
  };
  const schedule = async () => {
    setBusy(true);
    try {
      const r = await post('/training/planned/program', { programId: program.id, startDate: sched.start, weeks: +sched.weeks, weekdays: sched.weekdays });
      toast(`${r.scheduled} sessions added to your calendar (${fmtDate(r.from)} – ${fmtDate(r.to)}).`, 'success', '📅 Program scheduled');
      setSched(null); refresh(); nav('/app/planner');
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const activate = async () => { try { await put('/profile/program', { programId: program.id }); toast('Active program updated', 'success'); refresh(); } catch (e) { toast(e.message, 'error'); } };

  return (
    <div className={`card ${active ? 'glow' : ''}`}>
      <div className="row between wrap">
        <div>
          <div className="row wrap" style={{ gap: 6 }}><span className="badge orange">{program.daysPerWeek} days/week</span>{active && <span className="badge green">Active</span>}{program.periodization && <span className="badge purple">Periodised</span>}</div>
          <h3 style={{ fontSize: 19, marginTop: 8 }}>{program.name}</h3>
        </div>
        <div className="row wrap">
          <button className="btn" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? 'Hide' : 'View'} workouts</button>
          <button className="btn primary" onClick={() => setSched({ start: isoDate(), weeks: 4, weekdays: program.schedule.slice(0, Math.min(program.schedule.length, program.daysPerWeek)) })}><Icon name="calendar" />Schedule</button>
        </div>
      </div>
      <p className="muted" style={{ margin: '10px 0 4px' }}>{program.description}</p>
      <p className="small" style={{ margin: 0 }}><b>Progression:</b> <span className="muted">{program.progression}</span></p>
      {open && (
        <div className="stack mt">
          {program.periodization && (
            <div className="table-wrap"><table className="table"><thead><tr><th>Week</th><th>Phase</th><th>Effort</th><th>Volume</th></tr></thead>
              <tbody>{program.periodization.map((p) => <tr key={p.week}><td>{p.week}</td><td>{p.label}</td><td>{p.rir}</td><td>{Math.round(p.volume * 100)}%</td></tr>)}</tbody></table></div>
          )}
          {program.days.map((d) => (
            <div key={d.key} className="card tight" style={{ background: 'var(--bg-2)' }}>
              <div className="row between wrap"><div><b>{d.name}</b> <span className="muted small">· {d.focus}</span></div><button className="btn sm primary" onClick={() => startDay(d.key)}><Icon name="play" />Start now</button></div>
              <div className="table-wrap mt-sm"><table className="table"><thead><tr><th>Exercise</th><th>Sets × Reps</th><th>Rest</th><th>Technique</th></tr></thead>
                <tbody>{d.exercises.map((e, i) => <tr key={i}><td><Link to={`/app/exercises/${e.id}`}>{getExercise(e.id).name}</Link></td><td>{e.sets} × {e.reps[0]}–{e.reps[1]}</td><td>{e.rest}s</td><td>{e.technique ? <span className="badge purple">{e.technique}{e.group ? ` ${e.group}` : ''}</span> : '—'}</td></tr>)}</tbody></table></div>
            </div>
          ))}
          {!active && <button className="btn outline" onClick={activate}>Set as my active program</button>}
        </div>
      )}
      {sched && (
        <Modal title={`Schedule: ${program.name}`} onClose={() => setSched(null)} footer={<><button className="btn" onClick={() => setSched(null)}>Cancel</button><button className="btn primary" disabled={busy || sched.weekdays.length === 0} onClick={schedule}>{busy ? 'Scheduling…' : 'Add to calendar'}</button></>}>
          <div className="stack lg">
            <div className="grid g2">
              <Field label="Start date" id="sd"><input id="sd" type="date" className="input" value={sched.start} min={isoDate()} onChange={(e) => setSched({ ...sched, start: e.target.value })} /></Field>
              <Field label="Weeks" id="wk"><select id="wk" className="input" value={sched.weeks} onChange={(e) => setSched({ ...sched, weeks: e.target.value })}>{[1, 2, 3, 4, 5, 6, 8, 10, 12].map((w) => <option key={w}>{w}</option>)}</select></Field>
            </div>
            <div className="field"><span className="label-text">Training days</span>
              <div className="row wrap">{DAYS.map((d, i) => <button key={d} type="button" className={`chip ${sched.weekdays.includes(i) ? 'on' : ''}`} aria-pressed={sched.weekdays.includes(i)} onClick={() => setSched({ ...sched, weekdays: sched.weekdays.includes(i) ? sched.weekdays.filter((x) => x !== i) : [...sched.weekdays, i].sort() })}>{d}</button>)}</div>
              <span className="hint">Workouts rotate through the program’s {program.days.length} sessions on the selected days. Existing unscheduled sessions in this range are replaced.</span>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function RecoveryPanel() {
  const { data } = useFetch('/progress/analytics?days=28');
  const { data: ck } = useFetch('/progress/checkins');
  if (!data) return null;
  const muscles = Object.entries(data.muscleSets).sort((a, b) => b[1] - a[1]).map(([m, v]) => ({ x: m, label: muscleName(m), y: v }));
  const zones = (v) => (v < 6 ? { label: 'Below MEV', color: 'red', bar: 'yellow' } : v <= 20 ? { label: 'Productive', color: 'green', bar: 'green' } : { label: 'High', color: 'orange', bar: '' });
  return (
    <div className="grid g2">
      <div className="card">
        <div className="card-head"><h3>Weekly sets per muscle (4-week avg)</h3><Link to="/app/progress" className="link">Details ›</Link></div>
        {muscles.length ? <HBars data={muscles} max={24} unit=" sets" zones={zones} /> : <div className="empty small">Log workouts to see volume distribution.</div>}
      </div>
      <div className="card">
        <div className="card-head"><h3>Recovery monitoring</h3><Link to="/app/progress" className="link">Check in ›</Link></div>
        <div className="row" style={{ gap: 18 }}>
          <Ring value={ck?.today?.score || 0} size={110} color={ck?.today?.score >= 70 ? '#22c55e' : undefined}><b>{ck?.today?.score ?? '—'}</b><span className="tiny muted">readiness</span></Ring>
          <div className="small muted" style={{ flex: 1 }}>{readinessAdvice(ck?.today?.score)}{data.avgRpe && <div className="mt-sm">Average logged RPE: <b style={{ color: '#fff' }}>{data.avgRpe}</b></div>}</div>
        </div>
        {data.readiness.length > 1 && <div className="mt"><LineChart data={data.readiness.map((r) => ({ x: r.date, y: r.score }))} height={140} yZero label="Readiness" /></div>}
      </div>
    </div>
  );
}

function ProPanel() {
  const { data: prs } = useFetch('/training/prs');
  const { data: rep } = useFetch('/progress/report?period=month');
  const [show, setShow] = useState(() => localStorage.getItem('alpha-show-date') || '');
  const weeksOut = show ? Math.ceil((new Date(show + 'T12:00') - new Date()) / (7 * 864e5)) : null;
  const phase = weeksOut == null ? null : weeksOut < 0 ? 'Post-show: reverse diet — add ~100–150 kcal per week back toward maintenance.' : weeksOut <= 1 ? 'Peak week: keep training light, follow your coach’s plan, sleep and stay calm. No extreme water or sodium manipulation.' : weeksOut <= 4 ? 'Final prep: conditioning focus, posing daily, maintain intensity, small calorie adjustments only.' : weeksOut <= 16 ? 'Contest prep: steady deficit of ~0.5–1% body weight/week, high protein, maintain heavy training.' : 'Off-season / improvement season: lean gain, attack weak points, build strength.';
  return (
    <div className="grid g3">
      <div className="card">
        <div className="card-head"><h3>Strength leaders (est. 1RM)</h3></div>
        {prs?.filter((p) => p.e1rm).slice(0, 5).map((p) => <div key={p.exercise_id} className="list-item"><div style={{ flex: 1 }}>{getExercise(p.exercise_id)?.name}</div><b>{fmtNum(p.e1rm, 1)} kg</b></div>) || null}
        {!prs?.length && <div className="empty small">No lifts logged yet.</div>}
      </div>
      <div className="card">
        <div className="card-head"><h3>30-day performance</h3></div>
        {rep && <div className="grid g2">
          <div className="stat"><div className="label">Sessions</div><div className="value">{rep.workouts}</div></div>
          <div className="stat"><div className="label">Consistency</div><div className="value">{rep.consistency}<small>%</small></div></div>
          <div className="stat"><div className="label">Volume</div><div className="value">{fmtNum(rep.volume / 1000, 1)}<small>t</small></div></div>
          <div className="stat"><div className="label">PRs</div><div className="value">{rep.prs}</div></div>
          <div className="stat"><div className="label">Avg kcal</div><div className="value">{fmtNum(rep.nutrition.avgKcal)}</div></div>
          <div className="stat"><div className="label">Avg protein</div><div className="value">{fmtNum(rep.nutrition.avgProtein)}<small>g</small></div></div>
        </div>}
      </div>
      <div className="card">
        <div className="card-head"><h3>🏆 Competition countdown</h3></div>
        <Field label="Show date" id="show"><input id="show" type="date" className="input" value={show} onChange={(e) => { setShow(e.target.value); localStorage.setItem('alpha-show-date', e.target.value); }} /></Field>
        {weeksOut != null && <><div className="big-clock mt">{Math.max(0, weeksOut)}<span className="small muted"> weeks out</span></div><p className="small muted">{phase}</p><Bar value={Math.max(0, 24 - weeksOut)} max={24} label="Prep progress" /></>}
        {!show && <p className="small muted">Set your show date to see your prep phase and countdown.</p>}
      </div>
    </div>
  );
}

export default function Training() {
  const { level } = useParams();
  const lvl = LEVELS.find((l) => l.id === level);
  const { profile } = useApp();
  const { done, complete } = useLessons();
  const [lesson, setLesson] = useState(null);
  if (!lvl) return <Navigate to="/app/training/beginner" replace />;
  const programs = programsForLevel(level);
  const lessons = LESSONS.filter((l) => l.level === level);

  return (
    <div className="stack lg">
      <div className="card hero-card" style={{ borderColor: lvl.color + '55' }}>
        <div className="eyebrow" style={{ color: lvl.color }}>Level {lvl.n} · {lvl.tag}</div>
        <h1 className="display" style={{ fontSize: 'clamp(32px,6vw,54px)' }}>{lvl.name} Training</h1>
        <p className="muted" style={{ maxWidth: 700 }}>{lvl.summary}</p>
        <div className="mt-sm"><Body3D level={level} height={300} label={`3D ${lvl.name} level physique. Drag to rotate.`} /></div>
        <div className="row wrap mt-sm" style={{ gap: 6 }}>{lvl.features.map((f) => <span key={f} className="badge">{f}</span>)}</div>
        {profile.level !== level && <p className="small mt-sm">Your profile level is <b>{profile.level}</b>. <Link to="/app/profile">Change level</Link></p>}
      </div>

      {(level === 'advanced' || level === 'professional') && <RecoveryPanel />}
      {level === 'professional' && <ProPanel />}

      <section>
        <h2 className="display" style={{ fontSize: 24, marginBottom: 12 }}>Programs</h2>
        <div className="stack lg">{programs.map((p) => <ProgramCard key={p.id} program={p} active={profile.active_program === p.id} />)}</div>
      </section>

      <section>
        <div className="row between"><h2 className="display" style={{ fontSize: 24 }}>Education</h2><span className="muted small">{lessons.filter((l) => done.has(l.id)).length}/{lessons.length} completed</span></div>
        <div className="grid g-auto mt">
          {lessons.map((l) => (
            <button key={l.id} className="card hover" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => setLesson(l)}>
              <div className="row between"><span className="badge">{l.minutes} min read</span>{done.has(l.id) ? <span className="badge green">✓ Done</span> : <span className="badge orange">+30 XP</span>}</div>
              <h3 style={{ fontSize: 16, margin: '10px 0 6px' }}>{l.title}</h3>
              <p className="small muted" style={{ margin: 0 }}>{l.body[0].slice(0, 110)}…</p>
            </button>
          ))}
        </div>
      </section>

      {level === 'beginner' && (
        <div className="card">
          <div className="card-head"><h3>Beginner checklist</h3></div>
          <div className="grid g2">
            <Link to="/app/exercises?difficulty=1" className="row" style={{ color: 'inherit' }}><span>📘</span> Learn 10 beginner exercises with tutorials</Link>
            <Link to="/app/progress" className="row" style={{ color: 'inherit' }}><span>⚖️</span> Log your starting weight & measurements</Link>
            <Link to="/app/gallery" className="row" style={{ color: 'inherit' }}><span>📸</span> Take “Day 1” progress photos</Link>
            <Link to="/app/nutrition" className="row" style={{ color: 'inherit' }}><span>🥗</span> Track food for 7 days to build awareness</Link>
          </div>
        </div>
      )}
      {lesson && <LessonModal lesson={lesson} done={done.has(lesson.id)} onClose={() => setLesson(null)} onDone={() => complete(lesson.id)} />}
    </div>
  );
}
