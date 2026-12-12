import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useFetch, useApp } from '../lib/app.jsx';
import { get, del } from '../lib/api.js';
import { PageHead, Spinner, Empty, Modal, ErrorBox, Icon } from '../components/ui.jsx';
import { getExercise } from '@shared/exercises.js';
import { fmtDate, fmtNum, fmtDuration, toUnit } from '../lib/format.js';

function WorkoutDetail({ id, onClose, onDeleted }) {
  const [w, setW] = useState(null);
  const { toast, profile, refresh } = useApp();
  const unit = profile.settings?.weightUnit || 'kg';
  useEffect(() => { get(`/training/workouts/${id}`).then(setW).catch((e) => toast(e.message, 'error')); }, [id, toast]);
  const remove = async () => {
    if (!confirm('Delete this workout permanently? XP earned from it will be removed.')) return;
    try { await del(`/training/workouts/${id}`); toast('Workout deleted'); refresh(); onDeleted(); } catch (e) { toast(e.message, 'error'); }
  };
  return (
    <Modal title={w ? `${w.name} · ${fmtDate(w.date)}` : 'Workout'} onClose={onClose} wide footer={<button className="btn danger" onClick={remove}><Icon name="trash" />Delete workout</button>}>
      {!w ? <Spinner /> : (
        <div className="stack lg">
          <div className="grid g4">
            <div className="stat"><div className="label">Duration</div><div className="value">{fmtDuration(w.duration_sec)}</div></div>
            <div className="stat"><div className="label">Volume</div><div className="value">{fmtNum(toUnit(w.volume, unit))}<small>{unit}</small></div></div>
            <div className="stat"><div className="label">Sets</div><div className="value">{w.exercises.reduce((a, e) => a + e.sets.length, 0)}</div></div>
            <div className="stat"><div className="label">XP</div><div className="value">{w.xp}</div></div>
          </div>
          {w.notes && <div className="notice">📝 {w.notes}</div>}
          {w.exercises.filter((e) => e.sets.length).map((e) => (
            <div key={e.id}>
              <b><Link to={`/app/exercises/${e.id}`}>{getExercise(e.id)?.name}</Link></b>
              <div className="row wrap mt-sm" style={{ gap: 6 }}>{e.sets.map((s) => <span key={s.id} className={`badge ${s.is_pr ? 'orange' : ''}`}>{s.is_pr && '🏆 '}{fmtNum(toUnit(s.weight, unit), 1)} {unit} × {s.reps}{s.rpe ? ` @${s.rpe}` : ''}</span>)}</div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

export default function History() {
  const [sp, setSp] = useSearchParams();
  const [page, setPage] = useState(0);
  const { data, loading, error, reload } = useFetch(`/training/workouts?limit=20&offset=${page * 20}`, [page]);
  const { data: prs } = useFetch('/training/prs');
  const { profile } = useApp();
  const unit = profile.settings?.weightUnit || 'kg';
  const open = sp.get('w');
  return (
    <div>
      <PageHead eyebrow="Training" title="Training History">Every session you’ve completed, with personal records and volume.</PageHead>
      <div className="grid g3">
        <div className="card span2">
          <div className="card-head"><h3>Completed workouts</h3><span className="muted small">{data?.total ?? 0} total</span></div>
          {error && <ErrorBox error={error} onRetry={reload} />}
          {loading && !data ? <Spinner /> : data?.items.length ? (
            <>
              <div className="list">
                {data.items.map((w) => (
                  <button key={w.id} className="list-item" style={{ background: 'none', border: 0, borderBottom: '1px solid var(--line)', width: '100%', textAlign: 'left', cursor: 'pointer', color: 'inherit' }} onClick={() => setSp({ w: w.id })}>
                    <div style={{ width: 52, textAlign: 'center' }}><div className="tiny muted">{fmtDate(w.date, { month: 'short' })}</div><div className="display" style={{ fontSize: 22 }}>{+w.date.slice(8)}</div></div>
                    <div style={{ flex: 1 }}><b>{w.name}</b><div className="tiny muted">{w.exercise_count} exercises · {w.set_count} sets · {fmtDuration(w.duration_sec)}</div></div>
                    <div style={{ textAlign: 'right' }}><div style={{ fontWeight: 700 }}>{fmtNum(toUnit(w.volume, unit))} {unit}</div>{w.pr_count > 0 && <span className="badge orange">🏆 {w.pr_count} PR</span>}</div>
                  </button>
                ))}
              </div>
              <div className="row between mt">
                <button className="btn sm" disabled={page === 0} onClick={() => setPage(page - 1)}>← Newer</button>
                <button className="btn sm" disabled={(page + 1) * 20 >= data.total} onClick={() => setPage(page + 1)}>Older →</button>
              </div>
            </>
          ) : <Empty icon="📒" title="No workouts yet"><Link to="/app/workout">Start your first workout</Link></Empty>}
        </div>
        <div className="card">
          <div className="card-head"><h3>🏆 Personal records</h3></div>
          {prs?.length ? <div className="list">{prs.slice(0, 15).map((p) => (
            <Link key={p.exercise_id} to={`/app/exercises/${p.exercise_id}`} className="list-item" style={{ color: 'inherit' }}>
              <div style={{ flex: 1 }}><b style={{ fontSize: 14 }}>{getExercise(p.exercise_id)?.name}</b><div className="tiny muted">{p.e1rm ? `${fmtNum(toUnit(p.weight, unit), 1)} ${unit} × ${p.reps} · ${p.date ? fmtDate(p.date) : ''}` : `${p.maxReps} reps (bodyweight)`}</div></div>
              {p.e1rm > 0 && <div style={{ textAlign: 'right' }}><div className="tiny muted">e1RM</div><b>{fmtNum(toUnit(p.e1rm, unit), 1)}</b></div>}
            </Link>))}</div> : <Empty icon="🏆" title="No records yet">Your best lifts appear here automatically.</Empty>}
        </div>
      </div>
      {open && <WorkoutDetail id={open} onClose={() => setSp({})} onDeleted={() => { setSp({}); reload(); }} />}
    </div>
  );
}
