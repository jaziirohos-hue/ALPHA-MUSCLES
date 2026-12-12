// 3D level evolution: one character that morphs from Beginner to Professional.
import { useEffect, useState } from 'react';
import { LEVELS } from '@shared/programs.js';
import Body3D from './Body3D.jsx';

export default function LevelShowcase({ value, onChange, height = 380, cycle = false, compact = false }) {
  const [own, setOwn] = useState(value || 'beginner');
  const level = value ?? own;
  const set = onChange || setOwn;
  const [touched, setTouched] = useState(false);
  // Optional auto-cycle through the levels until the user picks one.
  useEffect(() => {
    if (!cycle || touched || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const id = setInterval(() => setOwn((l) => LEVELS[(LEVELS.findIndex((x) => x.id === l) + 1) % LEVELS.length].id), 2600);
    return () => clearInterval(id);
  }, [cycle, touched]);
  const L = LEVELS.find((l) => l.id === level) || LEVELS[0];
  return (
    <div className="level-show">
      <div className="level-stage">
        <Body3D level={level} height={height} highlight={[]} />
        <div className="level-tag"><span className="eyebrow">Level {L.n} · {L.tag}</span><b className="display">{L.name}</b></div>
      </div>
      <div className="level-pick" role="radiogroup" aria-label="Training level">
        {LEVELS.map((l) => (
          <button key={l.id} type="button" role="radio" aria-checked={l.id === level} className={l.id === level ? 'on' : ''} onClick={() => { setTouched(true); set(l.id); }}>
            <i style={{ height: 8 + l.n * 6 }} /><span>{l.name}</span>
          </button>
        ))}
      </div>
      {!compact && <p className="muted small t-center" style={{ margin: '10px 0 0' }}>{L.summary}</p>}
    </div>
  );
}
