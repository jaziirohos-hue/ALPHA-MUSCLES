import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MUSCLES, EXERCISES } from '@shared/exercises.js';
import { BodyMap, ExerciseArt } from '../components/body.jsx';
import { PageHead } from '../components/ui.jsx';
import Body3D from '../components/Body3D.jsx';
import { useApp } from '../lib/app.jsx';

export default function Anatomy() {
  const [sel, setSel] = useState('chest');
  const { profile } = useApp();
  const m = MUSCLES.find((x) => x.id === sel);
  const maxDiff = { beginner: 1, intermediate: 2 }[profile.level] || 3;
  const primary = EXERCISES.filter((e) => e.primary === sel).sort((a, b) => a.difficulty - b.difficulty);
  const secondary = EXERCISES.filter((e) => e.secondary.includes(sel));
  const best = primary.filter((e) => e.difficulty <= maxDiff).sort((a, b) => (b.kind === 'compound') - (a.kind === 'compound')).slice(0, 3);

  return (
    <div>
      <PageHead eyebrow="Learn" title="Muscle Anatomy">Tap a muscle to learn what it does and discover the best exercises to develop it.</PageHead>
      <div className="grid g2">
        <div className="card" style={{ padding: 12 }}>
          <div className="chip-scroll" role="group" aria-label="Muscles">
            {MUSCLES.map((x) => <button key={x.id} className={`chip ${sel === x.id ? 'on' : ''}`} onClick={() => setSel(x.id)} aria-pressed={sel === x.id}>{x.name}</button>)}
          </div>
          <div className="level-stage">
            <Body3D level={profile.level} highlight={[sel]} onSelect={setSel} autoRotate={false} height={440}
              label={`3D muscle map, ${m.name} selected. Tap a muscle or use the buttons below. Drag to rotate.`}
              fallback={<BodyMap selected={sel} onSelect={setSel} height={440} />} />
            <span className="char-hint">Tap a muscle · drag to rotate</span>
          </div>
          <p className="credit">3D anatomy: <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/desc.html" target="_blank" rel="noopener noreferrer">BodyParts3D</a>, © The Database Center for Life Science, licensed under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a> (simplified and recolored).</p>
        </div>
        <div className="stack lg">
          <div className="card glow">
            <div className="eyebrow">{m.region} body · {m.view} view</div>
            <h2 className="display" style={{ fontSize: 36 }}>{m.name}</h2>
            <div className="small muted"><i>{m.latin}</i></div>
            <p style={{ color: 'var(--text-2)' }}>{m.about}</p>
            <div className="row wrap" style={{ gap: 6 }}><span className="badge orange">{primary.length} primary exercises</span><span className="badge">{secondary.length} assist</span></div>
          </div>
          <div className="card">
            <div className="card-head"><h3>🏆 Best for your level ({profile.level})</h3></div>
            <div className="grid g3">
              {best.map((e) => <Link key={e.id} to={`/app/exercises/${e.id}`} className="ex-card"><ExerciseArt exercise={e} /><h4 style={{ fontSize: 13.5 }}>{e.name}</h4></Link>)}
            </div>
          </div>
          <div className="card">
            <div className="card-head"><h3>All {m.name.toLowerCase()} exercises</h3></div>
            <div className="list">
              {primary.map((e) => (
                <Link key={e.id} to={`/app/exercises/${e.id}`} className="list-item" style={{ color: 'inherit' }}>
                  <div style={{ flex: 1 }}><b>{e.name}</b><div className="tiny muted">{e.equipment} · {e.kind} · {e.reps[0]}–{e.reps[1]} reps</div></div>
                  <span className={`badge ${['', 'green', 'orange', 'red'][e.difficulty]}`}>{['', 'Beginner', 'Intermediate', 'Advanced'][e.difficulty]}</span>
                </Link>
              ))}
              {secondary.length > 0 && <div className="tiny muted mt-sm">Also trained by: {secondary.map((e, i) => <span key={e.id}>{i ? ', ' : ''}<Link to={`/app/exercises/${e.id}`}>{e.name}</Link></span>)}</div>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
