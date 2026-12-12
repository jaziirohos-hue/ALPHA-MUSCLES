import { useParams, Link, useNavigate } from 'react-router-dom';
import { getExercise, exercisesForMuscle } from '@shared/exercises.js';
import { ExerciseArt } from '../components/body.jsx';
import { Icon, Spinner } from '../components/ui.jsx';
import Body3D from '../components/Body3D.jsx';
import { LineChart } from '../components/charts.jsx';
import { useFetch, useApp } from '../lib/app.jsx';
import { post } from '../lib/api.js';
import { muscleName, fmtNum } from '../lib/format.js';

export default function ExerciseDetail() {
  const { id } = useParams();
  const ex = getExercise(id);
  const { data, loading } = useFetch(ex ? `/training/exercise/${id}/history` : null);
  const { toast, profile } = useApp();
  const nav = useNavigate();
  if (!ex) return <div className="empty"><div className="big">🤷</div>Exercise not found. <Link to="/app/exercises">Back to library</Link></div>;
  const related = exercisesForMuscle(ex.primary).filter((e) => e.id !== ex.id && e.primary === ex.primary).slice(0, 4);
  const quickStart = async () => {
    try { await post('/training/workouts/start', { name: ex.name, exercises: [{ id: ex.id, sets: 3, reps: ex.reps, rest: 90 }] }); nav('/app/workout'); }
    catch (e) { toast(e.message, 'error'); if (e.status === 409) nav('/app/workout'); }
  };
  const videoUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${ex.name} exercise proper form`)}`;

  return (
    <div className="stack lg">
      <Link to="/app/exercises" className="small"><Icon name="chevronL" size={14} /> Exercise library</Link>
      <div className="grid g2">
        <div className="level-stage">
          <Body3D level={profile.level} highlight={[ex.primary]} secondary={ex.secondary} autoRotate={false} height={360}
            label={`3D model highlighting ${muscleName(ex.primary)} (primary) and ${ex.secondary.map(muscleName).join(', ') || 'no'} secondary muscles. Drag to rotate.`}
            fallback={<ExerciseArt exercise={ex} height={360} />} />
          <div className="ex-art-tags" style={{ pointerEvents: 'none' }}><span className="badge orange">Primary: {muscleName(ex.primary)}</span>{ex.secondary.length > 0 && <span className="badge">+ {ex.secondary.length} assist</span>}</div>
        </div>
        <div className="stack lg">
          <div>
            <div className="eyebrow">{muscleName(ex.primary)} · {ex.kind}</div>
            <h1 className="display">{ex.name}</h1>
          </div>
          <div className="grid g2">
            <div className="card tight"><div className="tiny muted">TARGET MUSCLE</div><b>{muscleName(ex.primary)}</b></div>
            <div className="card tight"><div className="tiny muted">SECONDARY</div><b>{ex.secondary.map(muscleName).join(', ') || '—'}</b></div>
            <div className="card tight"><div className="tiny muted">EQUIPMENT</div><b style={{ textTransform: 'capitalize' }}>{ex.equipment}</b></div>
            <div className="card tight"><div className="tiny muted">DIFFICULTY · REPS</div><b>{['', 'Beginner', 'Intermediate', 'Advanced'][ex.difficulty]} · {ex.reps[0]}–{ex.reps[1]}</b></div>
          </div>
          <div className="notice"><b>Key cue:</b> {ex.cue}</div>
          <div className="row wrap">
            <button className="btn primary" onClick={quickStart}><Icon name="play" />Train this now</button>
            <a className="btn" href={videoUrl} target="_blank" rel="noopener noreferrer"><Icon name="video" />Watch demo videos</a>
          </div>
        </div>
      </div>

      <div className="grid g3">
        <div className="card span2">
          <div className="card-head"><h3>How to perform</h3></div>
          <ol style={{ margin: 0, paddingLeft: 20 }} className="stack">{ex.instructions.map((s, i) => <li key={i} style={{ color: 'var(--text-2)' }}>{s}</li>)}</ol>
        </div>
        <div className="stack">
          <div className="card"><div className="card-head"><h3>⚠️ Common mistakes</h3></div><ul style={{ margin: 0, paddingLeft: 18 }} className="small">{ex.mistakes.map((m, i) => <li key={i}>{m}</li>)}</ul></div>
          <div className="card"><div className="card-head"><h3>🛡️ Safety tips</h3></div><ul style={{ margin: 0, paddingLeft: 18 }} className="small">{ex.safety.map((m, i) => <li key={i}>{m}</li>)}</ul></div>
        </div>
      </div>

      <div className="card">
        <div className="card-head"><h3>Your progress</h3>{data?.suggestion && <span className="badge orange">Next: {data.suggestion.weight} kg × {data.suggestion.reps}</span>}</div>
        {loading ? <Spinner /> : data?.sessions?.length ? (
          <>
            {data.suggestion && <p className="small" style={{ marginTop: 0 }}>📈 {data.suggestion.message}</p>}
            <LineChart data={data.sessions.map((s) => ({ x: s.date, y: ex.bodyweight ? s.maxReps : s.e1rm }))} unit={ex.bodyweight ? ' reps' : ' kg'} label="Estimated 1RM" />
            <div className="table-wrap mt"><table className="table"><thead><tr><th>Date</th><th>Sets</th><th>Top weight</th><th>Best reps</th><th>Est. 1RM</th><th>Volume</th></tr></thead>
              <tbody>{[...data.sessions].reverse().slice(0, 8).map((s) => <tr key={s.id}><td>{s.date}</td><td>{s.sets}</td><td>{fmtNum(s.top, 1)} kg</td><td>{s.maxReps}</td><td>{fmtNum(s.e1rm, 1)}</td><td>{fmtNum(s.volume)} kg</td></tr>)}</tbody></table></div>
          </>
        ) : <div className="empty small">You haven’t logged this exercise yet. Train it to unlock your strength curve and progression suggestions.</div>}
      </div>

      {related.length > 0 && (
        <div>
          <h2 className="display" style={{ fontSize: 22, marginBottom: 12 }}>More {muscleName(ex.primary)} exercises</h2>
          <div className="grid g4">{related.map((r) => <Link key={r.id} to={`/app/exercises/${r.id}`} className="card hover ex-card"><ExerciseArt exercise={r} /><h4>{r.name}</h4></Link>)}</div>
        </div>
      )}
    </div>
  );
}
