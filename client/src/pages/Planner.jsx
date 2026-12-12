import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useFetch, useApp } from '../lib/app.jsx';
import { post, put, del } from '../lib/api.js';
import { PageHead, Icon, Modal, Field, Tabs, Empty, Spinner, ErrorBox } from '../components/ui.jsx';
import ExercisePicker from '../components/ExercisePicker.jsx';
import { getExercise } from '@shared/exercises.js';
import { isoDate, addDays } from '@shared/logic.js';
import { fmtDate, fmtNum, fmtDuration } from '../lib/format.js';

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function WorkoutBuilder({ initial, onSave, onCancel, saving }) {
  const [name, setName] = useState(initial?.name || '');
  const [items, setItems] = useState(initial?.exercises || []);
  const [picker, setPicker] = useState(false);
  const [error, setError] = useState('');
  const upd = (i, k, v) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const move = (i, d) => setItems((xs) => { const n = [...xs]; const [x] = n.splice(i, 1); n.splice(Math.max(0, Math.min(n.length, i + d)), 0, x); return n; });
  const save = () => {
    if (!name.trim()) return setError('Give your workout a name');
    if (!items.length) return setError('Add at least one exercise');
    for (const x of items) if (!(x.sets >= 1 && x.sets <= 10) || !(x.reps[0] >= 1 && x.reps[1] >= x.reps[0] && x.reps[1] <= 100)) return setError(`Check sets/reps for ${getExercise(x.id).name}`);
    setError('');
    onSave({ name: name.trim(), exercises: items.map((x) => ({ id: x.id, sets: +x.sets, reps: [+x.reps[0], +x.reps[1]], rest: +x.rest || 90 })) });
  };
  return (
    <div className="stack lg">
      {error && <div className="form-error">{error}</div>}
      <Field label="Workout name" id="wname"><input id="wname" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Chest & Arms Blast" maxLength={60} /></Field>
      <div className="stack">
        {items.map((x, i) => (
          <div key={i} className="card tight" style={{ background: 'var(--bg-2)' }}>
            <div className="row between"><b>{i + 1}. {getExercise(x.id).name}</b>
              <div className="row" style={{ gap: 2 }}>
                <button className="btn ghost icon" onClick={() => move(i, -1)} aria-label="Move up" disabled={i === 0}>↑</button>
                <button className="btn ghost icon" onClick={() => move(i, 1)} aria-label="Move down" disabled={i === items.length - 1}>↓</button>
                <button className="btn ghost icon" onClick={() => setItems(items.filter((_, j) => j !== i))} aria-label="Remove"><Icon name="trash" /></button>
              </div>
            </div>
            <div className="grid g4 mt-sm" style={{ gap: 8 }}>
              <label className="field"><span className="tiny muted">Sets</span><input className="input sm" type="number" min="1" max="10" value={x.sets} onChange={(e) => upd(i, 'sets', +e.target.value)} /></label>
              <label className="field"><span className="tiny muted">Min reps</span><input className="input sm" type="number" min="1" max="100" value={x.reps[0]} onChange={(e) => upd(i, 'reps', [+e.target.value, x.reps[1]])} /></label>
              <label className="field"><span className="tiny muted">Max reps</span><input className="input sm" type="number" min="1" max="100" value={x.reps[1]} onChange={(e) => upd(i, 'reps', [x.reps[0], +e.target.value])} /></label>
              <label className="field"><span className="tiny muted">Rest (s)</span><input className="input sm" type="number" min="0" max="600" step="15" value={x.rest} onChange={(e) => upd(i, 'rest', +e.target.value)} /></label>
            </div>
          </div>
        ))}
        <button className="btn" onClick={() => setPicker(true)}><Icon name="plus" />Add exercise</button>
      </div>
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        {onCancel && <button className="btn" onClick={onCancel}>Cancel</button>}
        <button className="btn primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save workout'}</button>
      </div>
      {picker && <ExercisePicker exclude={items.map((x) => x.id)} onClose={() => setPicker(false)} onPick={(e) => { setItems([...items, { id: e.id, sets: 3, reps: e.reps, rest: e.kind === 'compound' ? 120 : 75 }]); setPicker(false); }} />}
    </div>
  );
}

function Calendar() {
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [sel, setSel] = useState(isoDate());
  const [addOpen, setAddOpen] = useState(false);
  const { toast } = useApp();
  const nav = useNavigate();
  const first = isoDate(month);
  const gridStart = addDays(first, -((month.getDay() + 6) % 7));
  const gridEnd = addDays(gridStart, 41);
  const { data, loading, error, reload } = useFetch(`/training/calendar?from=${gridStart}&to=${gridEnd}`);
  const { data: templates } = useFetch('/training/templates');
  const days = useMemo(() => Array.from({ length: 42 }, (_, i) => addDays(gridStart, i)), [gridStart]);
  const today = isoDate();
  const dayPlanned = (d) => data?.planned.filter((p) => p.date === d) || [];
  const dayDone = (d) => data?.done.filter((w) => w.date === d) || [];

  const start = async (p) => {
    try { await post('/training/workouts/start', { plannedId: p.id }); nav('/app/workout'); } catch (e) { toast(e.message, 'error'); if (e.status === 409) nav('/app/workout'); }
  };
  const remove = async (p) => { try { await del(`/training/planned/${p.id}`); reload(); toast('Removed from calendar'); } catch (e) { toast(e.message, 'error'); } };
  const moveTo = async (p, date) => { try { await put(`/training/planned/${p.id}`, { date }); setSel(date); reload(); toast(`Moved to ${fmtDate(date)}`); } catch (e) { toast(e.message, 'error'); } };
  const addTemplate = async (t) => {
    try { await post('/training/planned', { date: sel, name: t.name, exercises: t.exercises }); setAddOpen(false); reload(); toast(`${t.name} scheduled for ${fmtDate(sel)}`, 'success'); } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <div className="grid g3">
      <div className="card span2">
        <div className="row between mb">
          <button className="btn ghost icon" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label="Previous month"><Icon name="chevronL" /></button>
          <h3 className="display" style={{ fontSize: 20 }}>{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h3>
          <button className="btn ghost icon" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} aria-label="Next month"><Icon name="chevronR" /></button>
        </div>
        {error && <ErrorBox error={error} onRetry={reload} />}
        <div className="cal">
          {DOW.map((d) => <div key={d} className="dow">{d}</div>)}
          {days.map((d) => (
            <button key={d} className={`day ${d.slice(0, 7) !== first.slice(0, 7) ? 'other' : ''} ${d === today ? 'today' : ''} ${d === sel ? 'sel' : ''}`} onClick={() => setSel(d)} aria-label={`${fmtDate(d, { weekday: 'long', month: 'long', day: 'numeric' })}: ${dayPlanned(d).length} planned, ${dayDone(d).length} completed`}>
              <span className="n">{+d.slice(8)}</span>
              {dayDone(d).map((w) => <span key={`d${w.id}`} className="evt done">✓ {w.name}</span>)}
              {dayPlanned(d).filter((p) => !p.workout_id).map((p) => <span key={`p${p.id}`} className="evt plan">{p.name}</span>)}
            </button>
          ))}
        </div>
        {loading && <div className="tiny muted mt-sm">Loading…</div>}
      </div>
      <div className="card">
        <div className="card-head"><h3>{fmtDate(sel, { weekday: 'long', month: 'short', day: 'numeric' })}</h3><button className="btn sm" onClick={() => setAddOpen(true)}><Icon name="plus" />Add</button></div>
        <div className="stack">
          {dayDone(sel).map((w) => (
            <div key={w.id} className="card tight" style={{ background: 'rgba(34,197,94,.08)', borderColor: 'rgba(34,197,94,.35)' }}>
              <b>✓ {w.name}</b><div className="tiny muted">{fmtNum(w.volume)} kg volume · {fmtDuration(w.duration_sec)}</div>
              <Link to={`/app/history?w=${w.id}`} className="small">View details ›</Link>
            </div>
          ))}
          {dayPlanned(sel).filter((p) => !p.workout_id).map((p) => (
            <div key={p.id} className="card tight" style={{ background: 'var(--bg-2)' }}>
              <b>{p.name}</b>
              <div className="tiny muted">{p.exercises.map((e) => getExercise(e.id)?.name).join(' · ')}</div>
              <div className="row wrap mt-sm">
                {sel <= today && <button className="btn sm primary" onClick={() => start(p)}><Icon name="play" />Start</button>}
                <label className="btn sm" style={{ position: 'relative' }}>Move<input type="date" aria-label="Move to date" style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} onChange={(e) => e.target.value && moveTo(p, e.target.value)} /></label>
                <button className="btn sm danger" onClick={() => remove(p)}>Remove</button>
              </div>
            </div>
          ))}
          {!dayDone(sel).length && !dayPlanned(sel).filter((p) => !p.workout_id).length && <Empty icon="🛌" title="Rest day">Add a saved workout or schedule a program from your level page.</Empty>}
        </div>
      </div>
      {addOpen && (
        <Modal title={`Add workout · ${fmtDate(sel)}`} onClose={() => setAddOpen(false)}>
          {templates?.length ? <div className="list">{templates.map((t) => (
            <button key={t.id} className="list-item" style={{ background: 'none', border: 0, borderBottom: '1px solid var(--line)', width: '100%', textAlign: 'left', cursor: 'pointer' }} onClick={() => addTemplate(t)}>
              <div style={{ flex: 1 }}><b>{t.name}</b><div className="tiny muted">{t.exercises.length} exercises</div></div><Icon name="plus" />
            </button>))}</div>
            : <Empty icon="📝" title="No saved workouts">Create one in the “My Workouts” tab or generate one with ALPHA AI.</Empty>}
        </Modal>
      )}
    </div>
  );
}

function MyWorkouts() {
  const { data, loading, reload } = useFetch('/training/templates');
  const { toast } = useApp();
  const nav = useNavigate();
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const save = async (body) => {
    setSaving(true);
    try {
      if (editing.id) await put(`/training/templates/${editing.id}`, body); else await post('/training/templates', body);
      toast('Workout saved', 'success'); setEditing(null); reload();
    } catch (e) { toast(e.message, 'error'); } finally { setSaving(false); }
  };
  const remove = async (t) => { if (!confirm(`Delete “${t.name}”?`)) return; try { await del(`/training/templates/${t.id}`); reload(); } catch (e) { toast(e.message, 'error'); } };
  const start = async (t) => { try { await post('/training/workouts/start', { templateId: t.id }); nav('/app/workout'); } catch (e) { toast(e.message, 'error'); if (e.status === 409) nav('/app/workout'); } };
  if (loading && !data) return <Spinner />;
  return (
    <div>
      <div className="row between mb"><span className="muted small">Build custom workouts and reuse them anytime.</span><button className="btn primary" onClick={() => setEditing({})}><Icon name="plus" />New workout</button></div>
      {data?.length ? (
        <div className="grid g-auto">
          {data.map((t) => (
            <div key={t.id} className="card">
              <div className="row between"><h3 style={{ fontSize: 16 }}>{t.name}</h3>{t.source === 'ai' && <span className="badge orange">ALPHA AI</span>}</div>
              <div className="small muted mt-sm">{t.exercises.map((e) => getExercise(e.id)?.name).join(' · ')}</div>
              <div className="row wrap mt">
                <button className="btn sm primary" onClick={() => start(t)}><Icon name="play" />Start</button>
                <button className="btn sm" onClick={() => setEditing(t)}><Icon name="edit" />Edit</button>
                <button className="btn sm danger" onClick={() => remove(t)}><Icon name="trash" /></button>
              </div>
            </div>
          ))}
        </div>
      ) : <Empty icon="📝" title="No custom workouts yet">Create your own or ask ALPHA AI to generate a plan.</Empty>}
      {editing && <Modal title={editing.id ? 'Edit workout' : 'New workout'} onClose={() => setEditing(null)} wide><WorkoutBuilder initial={editing} onSave={save} onCancel={() => setEditing(null)} saving={saving} /></Modal>}
    </div>
  );
}

export default function Planner() {
  const [tab, setTab] = useState('calendar');
  return (
    <div>
      <PageHead eyebrow="Training" title="Workout Planner" actions={<Link to="/app/workout" className="btn primary"><Icon name="play" />Start workout</Link>}>Your training calendar, scheduled programs and custom workouts.</PageHead>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'calendar', label: 'Calendar' }, { id: 'workouts', label: 'My Workouts' }]} />
      {tab === 'calendar' ? <Calendar /> : <MyWorkouts />}
    </div>
  );
}
