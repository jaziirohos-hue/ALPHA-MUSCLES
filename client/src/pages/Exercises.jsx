import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EXERCISES, MUSCLES, EQUIPMENT } from '@shared/exercises.js';
import { ExerciseArt } from '../components/body.jsx';
import { PageHead, Icon, Empty } from '../components/ui.jsx';
import { muscleName } from '../lib/format.js';

export default function Exercises() {
  const [sp, setSp] = useSearchParams();
  const q = sp.get('q') || '';
  const muscle = sp.get('muscle') || '';
  const equip = sp.get('equipment') || '';
  const diff = sp.get('difficulty') || '';
  const set = (k, v) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); setSp(n, { replace: true }); };
  const list = useMemo(() => EXERCISES.filter((e) =>
    (!q || e.name.toLowerCase().includes(q.toLowerCase()) || e.primary.includes(q.toLowerCase())) &&
    (!muscle || e.primary === muscle || e.secondary.includes(muscle)) && (!equip || e.equipment === equip) && (!diff || String(e.difficulty) === diff))
    .sort((a, b) => (muscle ? (a.primary === muscle ? 0 : 1) - (b.primary === muscle ? 0 : 1) : 0) || a.difficulty - b.difficulty), [q, muscle, equip, diff]);

  return (
    <div>
      <PageHead eyebrow="Learn" title="Exercise Library">{EXERCISES.length} exercises with step-by-step technique, common mistakes, safety tips and muscle maps.</PageHead>
      <div className="card tight mb">
        <div className="row wrap">
          <div className="row" style={{ flex: '1 1 240px', position: 'relative' }}>
            <Icon name="search" className="muted" size={18} />
            <input className="input" placeholder="Search exercises…" value={q} onChange={(e) => set('q', e.target.value)} aria-label="Search exercises" />
          </div>
          <select className="input" style={{ width: 'auto' }} value={muscle} onChange={(e) => set('muscle', e.target.value)} aria-label="Muscle"><option value="">All muscles</option>{MUSCLES.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
          <select className="input" style={{ width: 'auto' }} value={equip} onChange={(e) => set('equipment', e.target.value)} aria-label="Equipment"><option value="">All equipment</option>{EQUIPMENT.filter((x) => EXERCISES.some((e) => e.equipment === x)).map((x) => <option key={x}>{x}</option>)}</select>
          <select className="input" style={{ width: 'auto' }} value={diff} onChange={(e) => set('difficulty', e.target.value)} aria-label="Difficulty"><option value="">All levels</option><option value="1">Beginner</option><option value="2">Intermediate</option><option value="3">Advanced</option></select>
        </div>
      </div>
      <div className="muted small mb">{list.length} result{list.length !== 1 && 's'}</div>
      {list.length ? (
        <div className="grid g-auto">
          {list.map((e) => (
            <Link key={e.id} to={`/app/exercises/${e.id}`} className="card hover ex-card">
              <ExerciseArt exercise={e} />
              <div>
                <h4>{e.name}</h4>
                <div className="small muted">{muscleName(e.primary)}{e.secondary.length ? ` · ${e.secondary.map(muscleName).join(', ')}` : ''}</div>
              </div>
            </Link>
          ))}
        </div>
      ) : <Empty icon="🔎" title="No exercises match">Try removing a filter.</Empty>}
    </div>
  );
}
