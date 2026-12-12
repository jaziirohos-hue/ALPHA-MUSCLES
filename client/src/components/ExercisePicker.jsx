import { useMemo, useState } from 'react';
import { EXERCISES, MUSCLES } from '@shared/exercises.js';
import { Modal, Icon } from './ui.jsx';
import { muscleName } from '../lib/format.js';

export default function ExercisePicker({ onPick, onClose, exclude = [] }) {
  const [q, setQ] = useState('');
  const [m, setM] = useState('');
  const list = useMemo(() => EXERCISES.filter((e) => !exclude.includes(e.id) && (!m || e.primary === m) && (!q || e.name.toLowerCase().includes(q.toLowerCase()))), [q, m, exclude]);
  return (
    <Modal title="Add exercise" onClose={onClose} wide>
      <div className="row wrap mb">
        <input className="input" style={{ flex: '1 1 200px' }} placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search exercises" />
        <select className="input" style={{ width: 'auto' }} value={m} onChange={(e) => setM(e.target.value)} aria-label="Filter by muscle"><option value="">All muscles</option>{MUSCLES.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
      </div>
      <div className="list" style={{ maxHeight: '55vh', overflowY: 'auto' }}>
        {list.map((e) => (
          <button key={e.id} className="list-item" style={{ background: 'none', border: 0, borderBottom: '1px solid var(--line)', textAlign: 'left', cursor: 'pointer', width: '100%' }} onClick={() => onPick(e)}>
            <div style={{ flex: 1 }}><b>{e.name}</b><div className="tiny muted">{muscleName(e.primary)} · {e.equipment} · {e.reps[0]}–{e.reps[1]} reps</div></div>
            <Icon name="plus" />
          </button>
        ))}
        {!list.length && <div className="empty small">No matches</div>}
      </div>
    </Modal>
  );
}
