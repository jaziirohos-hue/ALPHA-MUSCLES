import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp, useFetch } from '../lib/app.jsx';
import { get, post, put, del } from '../lib/api.js';
import { PageHead, Icon, Modal, Spinner, Empty, ErrorBox } from '../components/ui.jsx';
import ExercisePicker from '../components/ExercisePicker.jsx';
import { getExercise } from '@shared/exercises.js';
import { PROGRAM_MAP } from '@shared/programs.js';
import { fmtClock, fmtNum, toUnit, fromUnit, muscleName } from '../lib/format.js';
import { beep, notify } from '../lib/notify.js';

function useNow(active) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!active) return undefined; const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, [active]);
  return now;
}

function RestTimer({ timer, setTimer, settings }) {
  const now = useNow(!!timer);
  const fired = useRef(false);
  const remaining = timer ? Math.ceil((timer.end - now) / 1000) : 0;
  useEffect(() => { fired.current = false; }, [timer?.end]);
  useEffect(() => {
    if (timer && remaining <= 0 && !fired.current) {
      fired.current = true;
      if (settings?.notifications?.restTimerSound !== false) beep();
      if (settings?.notifications?.restTimerNotify !== false) notify('Rest over 💪', `Time for your next set${timer.label ? ` of ${timer.label}` : ''}.`);
      setTimeout(() => setTimer(null), 1500);
    }
  }, [remaining, timer, setTimer, settings]);
  if (!timer) return null;
  const adjust = (s) => setTimer({ ...timer, end: Math.max(Date.now(), timer.end + s * 1000) });
  return (
    <div className="timer-dock" role="timer" aria-live="off" aria-label="Rest timer">
      <div><div className="tiny muted">REST{timer.label ? ` · ${timer.label}` : ''}</div><div className="time" style={{ color: remaining <= 5 ? 'var(--orange)' : '#fff' }}>{remaining > 0 ? fmtClock(remaining) : 'GO!'}</div></div>
      <button className="btn sm" onClick={() => adjust(-15)} aria-label="Subtract 15 seconds">−15</button>
      <button className="btn sm" onClick={() => adjust(15)} aria-label="Add 15 seconds">+15</button>
      <button className="btn sm primary" onClick={() => setTimer(null)}>Skip</button>
    </div>
  );
}

function SetInput({ ex, unit, onLog, busy }) {
  const last = ex.sets[ex.sets.length - 1];
  const sug = ex.suggestion;
  const initW = last ? last.weight : sug ? sug.weight : ex.previous[0]?.weight ?? 0;
  const initR = last ? last.reps : sug ? sug.reps : ex.reps[0];
  const [w, setW] = useState(toUnit(initW, unit));
  const [r, setR] = useState(initR);
  const [rpe, setRpe] = useState('');
  useEffect(() => { setW(toUnit(initW, unit)); setR(initR); }, [ex.sets.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const exd = getExercise(ex.id);
  const submit = (e) => {
    e.preventDefault();
    if (!(+r >= 1)) return;
    onLog({ exercise_id: ex.id, reps: +r, weight: fromUnit(+w || 0, unit), rpe: rpe ? +rpe : null });
  };
  return (
    <form className="set-row" onSubmit={submit}>
      <span className="num" style={{ background: 'transparent', border: '1px dashed var(--line-2)' }}>{ex.sets.length + 1}</span>
      <input className="input sm" type="number" step="0.5" min="0" inputMode="decimal" value={w} onChange={(e) => setW(e.target.value)} aria-label={`Weight (${unit})`} disabled={exd.bodyweight && false} />
      <input className="input sm" type="number" min="1" max="200" inputMode="numeric" value={r} onChange={(e) => setR(e.target.value)} aria-label="Reps" />
      <select className="input sm" value={rpe} onChange={(e) => setRpe(e.target.value)} aria-label="RPE (optional)"><option value="">RPE</option>{[6, 7, 7.5, 8, 8.5, 9, 9.5, 10].map((x) => <option key={x}>{x}</option>)}</select>
      <button className="btn primary icon" disabled={busy} aria-label="Log set"><Icon name="check" /></button>
    </form>
  );
}

function ExerciseBlock({ ex, unit, onLog, onDelete, onRemove, busy, index }) {
  const exd = getExercise(ex.id);
  const done = ex.sets.length >= ex.sets_target;
  return (
    <div className={`card ${done ? '' : ''}`} style={done ? { borderColor: 'rgba(34,197,94,.4)' } : undefined}>
      <div className="row between" style={{ alignItems: 'flex-start' }}>
        <div>
          <div className="row wrap" style={{ gap: 6 }}>
            <span className="badge">{index + 1}</span>
            {ex.technique && <span className="badge purple">{ex.technique}{ex.group ? ` ${ex.group}` : ''}</span>}
            {done && <span className="badge green">✓ Done</span>}
          </div>
          <h3 style={{ fontSize: 17, marginTop: 6 }}><Link to={`/app/exercises/${ex.id}`} style={{ color: '#fff' }}>{exd.name}</Link></h3>
          <div className="small muted">{muscleName(exd.primary)} · Target {ex.sets_target} × {ex.reps[0]}–{ex.reps[1]} · Rest {ex.rest}s</div>
        </div>
        <button className="btn ghost icon" onClick={onRemove} aria-label={`Remove ${exd.name}`} title="Remove from workout"><Icon name="x" /></button>
      </div>
      {ex.suggestion && <div className="notice small mt-sm">📈 {ex.suggestion.message}</div>}
      {ex.previous.length > 0 && <div className="tiny muted mt-sm">Last time: {ex.previous.map((s) => `${fmtNum(toUnit(s.weight, unit), 1)}×${s.reps}`).join(', ')}</div>}
      <div className="mt-sm">
        <div className="set-row head"><span>Set</span><span>{unit}</span><span>Reps</span><span>RPE</span><span /></div>
        {ex.sets.map((s, i) => (
          <div key={s.id} className={`set-row done ${s.is_pr ? 'pr' : ''}`}>
            <span className="num" title={s.is_pr ? 'Personal record!' : undefined}>{s.is_pr ? '🏆' : i + 1}</span>
            <span style={{ textAlign: 'center', fontWeight: 700 }}>{fmtNum(toUnit(s.weight, unit), 1)}</span>
            <span style={{ textAlign: 'center', fontWeight: 700 }}>{s.reps}</span>
            <span style={{ textAlign: 'center' }} className="muted">{s.rpe || '—'}</span>
            <button className="btn ghost icon" onClick={() => onDelete(s)} aria-label={`Delete set ${i + 1}`}><Icon name="trash" /></button>
          </div>
        ))}
        <SetInput ex={ex} unit={unit} onLog={onLog} busy={busy} />
        <div className="tiny muted" style={{ marginTop: 2, paddingLeft: 42 }}>{exd.cue}</div>
      </div>
    </div>
  );
}

function StartScreen({ onStarted }) {
  const { data: dash } = useFetch('/dashboard');
  const { data: templates } = useFetch('/training/templates');
  const { profile, toast } = useApp();
  const program = profile.active_program ? PROGRAM_MAP[profile.active_program] : null;
  const start = async (body) => { try { const w = await post('/training/workouts/start', body); onStarted(w); } catch (e) { toast(e.message, 'error'); } };
  return (
    <div className="stack lg">
      <PageHead eyebrow="Workout" title="Start training">Pick what you’re training today. Every set you log powers your progress analytics and AI recommendations.</PageHead>
      {dash?.today && !dash.today.workout_id && (
        <div className="card hero-card">
          <div className="eyebrow">Scheduled today</div>
          <h2 className="display" style={{ fontSize: 30, margin: '6px 0' }}>{dash.today.name}</h2>
          <div className="small muted">{dash.today.exercises.map((e) => getExercise(e.id)?.name).join(' · ')}</div>
          <button className="btn primary lg mt" onClick={() => start({ plannedId: dash.today.id })}><Icon name="play" />Start scheduled workout</button>
        </div>
      )}
      {program && (
        <div className="card">
          <div className="card-head"><h3>{program.name}</h3><span className="badge green">Active program</span></div>
          <div className="grid g-auto-sm">{program.days.map((d) => <button key={d.key} className="choice" onClick={() => start({ programId: program.id, dayKey: d.key })}><h4>{d.name}</h4><p>{d.focus}</p></button>)}</div>
        </div>
      )}
      <div className="card">
        <div className="card-head"><h3>My workouts</h3><Link to="/app/planner" className="link">Manage ›</Link></div>
        {templates?.length ? <div className="grid g-auto-sm">{templates.map((t) => <button key={t.id} className="choice" onClick={() => start({ templateId: t.id })}><h4>{t.name}</h4><p>{t.exercises.length} exercises</p></button>)}</div>
          : <p className="muted small">No saved workouts yet. Build one in the planner or ask ALPHA AI.</p>}
      </div>
      <div className="card">
        <div className="row between wrap"><div><h3>Freestyle session</h3><p className="small muted" style={{ margin: 0 }}>Start empty and add exercises as you go.</p></div><button className="btn" onClick={() => start({ name: 'Freestyle Workout' })}><Icon name="plus" />Start freestyle</button></div>
      </div>
      {!program && <p className="small muted">Tip: choose a program on your <Link to={`/app/training/${profile.level}`}>{profile.level} training page</Link> to get a structured plan.</p>}
    </div>
  );
}

export default function Workout() {
  const { profile, toast, reward } = useApp();
  const nav = useNavigate();
  const [w, setW] = useState(undefined);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [timer, setTimer] = useState(null);
  const [picker, setPicker] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [notes, setNotes] = useState('');
  const [result, setResult] = useState(null);
  const unit = profile.settings?.weightUnit || 'kg';
  const now = useNow(!!w);

  const load = useCallback(async () => { try { setW(await get('/training/workouts/active')); setError(null); } catch (e) { setError(e); } }, []);
  useEffect(() => { load(); }, [load]);

  if (result) {
    return (
      <div className="stack lg" style={{ maxWidth: 680, margin: '0 auto', textAlign: 'center' }}>
        <div style={{ fontSize: 60 }}>🏆</div>
        <h1 className="display">Workout complete!</h1>
        <p className="muted">{result.workout.name} · {fmtClock(result.workout.duration_sec)}</p>
        <div className="grid g4">
          <div className="card"><div className="stat"><div className="label">Volume</div><div className="value">{fmtNum(toUnit(result.volume, unit))}<small>{unit}</small></div></div></div>
          <div className="card"><div className="stat"><div className="label">Sets</div><div className="value">{result.workout.exercises.reduce((a, e) => a + e.sets.length, 0)}</div></div></div>
          <div className="card"><div className="stat"><div className="label">PRs</div><div className="value">{result.prs}</div></div></div>
          <div className="card glow"><div className="stat"><div className="label">XP earned</div><div className="value grad-text">+{result.xp}</div></div></div>
        </div>
        {result.badges.length > 0 && <div className="card"><h3>New badges</h3><div className="row wrap mt-sm" style={{ justifyContent: 'center' }}>{result.badges.map((b) => <span key={b.id} className="badge orange" style={{ fontSize: 14 }}>{b.icon} {b.name}</span>)}</div></div>}
        <div className="row" style={{ justifyContent: 'center' }}><Link to="/app" className="btn primary lg">Back to dashboard</Link><Link to="/app/history" className="btn lg">View history</Link></div>
      </div>
    );
  }
  if (error) return <ErrorBox error={error} onRetry={load} />;
  if (w === undefined) return <Spinner />;
  if (!w) return <StartScreen onStarted={setW} />;

  const exercises = w.exercises.map((e) => ({ ...e, sets_target: e.sets.length !== undefined ? (w.plan.find((p) => p.id === e.id)?.sets || 3) : 3 }));
  const totalSets = exercises.reduce((a, e) => a + e.sets.length, 0);
  const targetSets = exercises.reduce((a, e) => a + e.sets_target, 0);
  const volume = exercises.reduce((a, e) => a + e.sets.reduce((b, s) => b + s.reps * s.weight, 0), 0);

  const logSet = async (body) => {
    setBusy(true);
    try {
      const r = await post(`/training/workouts/${w.id}/sets`, body);
      if (r.isPr) toast(`${getExercise(body.exercise_id).name}: ${fmtNum(toUnit(body.weight, unit), 1)} ${unit} × ${body.reps}`, 'success', '🏆 New personal record!');
      const ex = exercises.find((e) => e.id === body.exercise_id);
      setTimer({ end: Date.now() + (ex?.rest ?? profile.settings?.defaultRest ?? 90) * 1000, label: getExercise(body.exercise_id).name });
      setW(await get(`/training/workouts/${w.id}`));
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const deleteSet = async (s) => { try { await del(`/training/workouts/${w.id}/sets/${s.id}`); setW(await get(`/training/workouts/${w.id}`)); } catch (e) { toast(e.message, 'error'); } };
  const updatePlan = async (plan) => { try { setW(await put(`/training/workouts/${w.id}/plan`, { plan })); } catch (e) { toast(e.message, 'error'); } };
  const removeExercise = (ex) => {
    if (ex.sets.length && !confirm('This exercise has logged sets. Remove it from the plan? (Logged sets are kept.)')) return;
    updatePlan(w.plan.filter((p) => p.id !== ex.id));
  };
  const finish = async () => {
    setBusy(true);
    try { const r = await post(`/training/workouts/${w.id}/finish`, { notes }); setFinishOpen(false); setTimer(null); setResult(r); reward(r); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const discard = async () => {
    if (!confirm('Discard this workout? All logged sets will be deleted.')) return;
    try { await del(`/training/workouts/${w.id}`); setTimer(null); toast('Workout discarded'); setW(null); } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <div className="stack lg" style={{ paddingBottom: 80 }}>
      <div className="card hero-card">
        <div className="row between wrap">
          <div>
            <div className="eyebrow"><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 9, background: 'var(--red)', animation: 'pulse 1.2s infinite', marginRight: 6 }} />Live workout</div>
            <h1 className="display" style={{ fontSize: 30 }}>{w.name}</h1>
          </div>
          <div style={{ textAlign: 'right' }}><div className="tiny muted">ELAPSED</div><div className="big-clock" aria-label="Workout stopwatch">{fmtClock((now - w.started_at) / 1000)}</div></div>
        </div>
        <div className="grid g3 mt">
          <div className="stat"><div className="label">Sets</div><div className="value">{totalSets}<small>/ {targetSets}</small></div></div>
          <div className="stat"><div className="label">Volume</div><div className="value">{fmtNum(toUnit(volume, unit))}<small>{unit}</small></div></div>
          <div className="stat"><div className="label">Exercises</div><div className="value">{exercises.filter((e) => e.sets.length >= e.sets_target).length}<small>/ {exercises.length}</small></div></div>
        </div>
        <div className="bar mt"><i style={{ width: `${targetSets ? Math.min(100, (totalSets / targetSets) * 100) : 0}%` }} /></div>
        <div className="row wrap mt">
          <button className="btn primary" onClick={() => setFinishOpen(true)} disabled={!totalSets}><Icon name="check" />Finish workout</button>
          <button className="btn" onClick={() => setTimer({ end: Date.now() + (profile.settings?.defaultRest || 90) * 1000, label: '' })}><Icon name="timer" />Rest timer</button>
          <button className="btn danger" onClick={discard}>Discard</button>
        </div>
      </div>

      {exercises.length ? exercises.map((ex, i) => (
        <ExerciseBlock key={ex.id} index={i} ex={ex} unit={unit} busy={busy} onLog={logSet} onDelete={deleteSet} onRemove={() => removeExercise(ex)} />
      )) : <Empty icon="➕" title="No exercises yet">Add your first exercise to start logging.</Empty>}

      <button className="btn block lg" onClick={() => setPicker(true)}><Icon name="plus" />Add exercise</button>

      <RestTimer timer={timer} setTimer={setTimer} settings={profile.settings} />
      {picker && <ExercisePicker exclude={w.plan.map((p) => p.id)} onClose={() => setPicker(false)} onPick={(e) => { setPicker(false); updatePlan([...w.plan, { id: e.id, sets: 3, reps: e.reps, rest: e.kind === 'compound' ? 120 : 75 }]); }} />}
      {finishOpen && (
        <Modal title="Finish workout" onClose={() => setFinishOpen(false)} footer={<><button className="btn" onClick={() => setFinishOpen(false)}>Keep training</button><button className="btn primary" onClick={finish} disabled={busy}>{busy ? 'Saving…' : 'Complete workout'}</button></>}>
          <p className="muted" style={{ marginTop: 0 }}>{totalSets} sets · {fmtNum(toUnit(volume, unit))} {unit} · {fmtClock((now - w.started_at) / 1000)}{totalSets < targetSets && <><br /><span className="small">You completed {totalSets} of {targetSets} planned sets — that’s fine, consistency beats perfection.</span></>}</p>
          <label className="field"><span className="label-text">Notes (optional)</span><textarea className="input" rows="3" maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="How did it feel? Any pain or wins?" /></label>
        </Modal>
      )}
      {/* back-link for users who navigate away mid-session */}
      <button className="sr-only" onClick={() => nav('/app')}>Back to dashboard</button>
    </div>
  );
}
