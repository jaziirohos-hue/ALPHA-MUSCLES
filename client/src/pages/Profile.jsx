import { useState } from 'react';
import { useApp, useFetch } from '../lib/app.jsx';
import { put } from '../lib/api.js';
import { PageHead, Field, Spinner } from '../components/ui.jsx';
import { LEVELS, PROGRAM_MAP } from '@shared/programs.js';
import { GOALS, ACTIVITY, DIETS, ALLERGENS, GOAL_MAP } from '@shared/logic.js';
import { EQUIPMENT } from '@shared/exercises.js';
import { fmtNum } from '../lib/format.js';

const INJURIES = [['lower_back', 'Lower back'], ['shoulder', 'Shoulder'], ['knee', 'Knee'], ['elbow', 'Elbow'], ['wrist', 'Wrist']];
const toggle = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

export default function Profile() {
  const { user, profile, level, toast, refresh } = useApp();
  const { data: game } = useFetch('/game');
  const [f, setF] = useState(() => ({ ...profile, target_weight_kg: profile.target_weight_kg ?? '' }));
  const [name, setName] = useState(user.name);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const year = new Date().getFullYear();

  const save = async () => {
    const e = {};
    if (name.trim().length < 2) e.name = 'Name must be at least 2 characters';
    if (!(+f.birth_year >= year - 100 && +f.birth_year <= year - 13)) e.birth_year = 'Invalid birth year';
    if (!(+f.height_cm >= 120 && +f.height_cm <= 230)) e.height_cm = 'Height must be 120–230 cm';
    if (!(+f.weight_kg >= 30 && +f.weight_kg <= 300)) e.weight_kg = 'Weight must be 30–300 kg';
    if (f.target_weight_kg !== '' && !(+f.target_weight_kg >= 30 && +f.target_weight_kg <= 300)) e.target_weight_kg = 'Target must be 30–300 kg';
    if (!f.equipment.length) e.equipment = 'Select at least one';
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      if (name.trim() !== user.name) await put('/profile/name', { name: name.trim() });
      await put('/profile', { sex: f.sex, birth_year: +f.birth_year, height_cm: +f.height_cm, weight_kg: +f.weight_kg, target_weight_kg: f.target_weight_kg === '' ? null : +f.target_weight_kg, level: f.level, goal: f.goal, activity: f.activity, diet: f.diet, allergens: f.allergens, days_per_week: +f.days_per_week, equipment: f.equipment, injuries: f.injuries });
      await refresh();
      toast('Profile updated — targets and recommendations recalculated.', 'success');
    } catch (err) { toast(err.message, 'error'); } finally { setBusy(false); }
  };

  return (
    <div className="stack lg">
      <PageHead eyebrow="You" title="Profile" actions={<button className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>} />
      <div className="card hero-card row wrap" style={{ gap: 20 }}>
        <div className="avatar lg">{user.name[0].toUpperCase()}</div>
        <div style={{ flex: 1 }}>
          <h2 className="display" style={{ fontSize: 30 }}>{user.name}</h2>
          <div className="muted small">{user.email}</div>
          <div className="row wrap mt-sm" style={{ gap: 6 }}>
            <span className="badge orange">Level {level?.level} · {level?.rank}</span>
            <span className="badge" style={{ textTransform: 'capitalize' }}>{profile.level}</span>
            <span className="badge">{GOAL_MAP[profile.goal]?.icon} {GOAL_MAP[profile.goal]?.name}</span>
            {profile.active_program && <span className="badge green">{PROGRAM_MAP[profile.active_program]?.name}</span>}
          </div>
        </div>
        {game && <div className="row" style={{ gap: 24 }}>
          <div className="stat"><div className="label">Workouts</div><div className="value">{game.stats.workouts}</div></div>
          <div className="stat"><div className="label">PRs</div><div className="value">{game.stats.prs}</div></div>
          <div className="stat"><div className="label">Volume</div><div className="value">{fmtNum(game.stats.volume / 1000, 1)}<small>t</small></div></div>
          <div className="stat"><div className="label">Badges</div><div className="value">{game.badges.filter((b) => b.earned).length}</div></div>
        </div>}
      </div>

      <div className="grid g2">
        <div className="card stack lg">
          <h3>Personal details</h3>
          <Field label="Name" id="pn" error={errors.name}><input id="pn" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} /></Field>
          <div className="grid g2">
            <Field label="Sex" id="ps"><select id="ps" className="input" value={f.sex} onChange={(e) => set('sex', e.target.value)}><option value="male">Male</option><option value="female">Female</option></select></Field>
            <Field label="Birth year" id="pby" error={errors.birth_year}><input id="pby" type="number" className="input" value={f.birth_year} onChange={(e) => set('birth_year', e.target.value)} /></Field>
            <Field label="Height (cm)" id="ph" error={errors.height_cm}><input id="ph" type="number" className="input" value={f.height_cm} onChange={(e) => set('height_cm', e.target.value)} /></Field>
            <Field label="Weight (kg)" id="pw" error={errors.weight_kg} hint="Updates automatically from weigh-ins"><input id="pw" type="number" step="0.1" className="input" value={f.weight_kg} onChange={(e) => set('weight_kg', e.target.value)} /></Field>
            <Field label="Target weight (kg)" id="ptw" error={errors.target_weight_kg}><input id="ptw" type="number" step="0.1" className="input" value={f.target_weight_kg} onChange={(e) => set('target_weight_kg', e.target.value)} /></Field>
            <Field label="Activity" id="pa"><select id="pa" className="input" value={f.activity} onChange={(e) => set('activity', e.target.value)}>{ACTIVITY.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
          </div>
        </div>
        <div className="card stack lg">
          <h3>Training</h3>
          <div className="grid g2">
            <Field label="Fitness level" id="pl"><select id="pl" className="input" value={f.level} onChange={(e) => set('level', e.target.value)}>{LEVELS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></Field>
            <Field label="Goal" id="pg"><select id="pg" className="input" value={f.goal} onChange={(e) => set('goal', e.target.value)}>{GOALS.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></Field>
          </div>
          <Field label={`Training days per week: ${f.days_per_week}`} id="pd"><input id="pd" type="range" min="2" max="6" value={f.days_per_week} onChange={(e) => set('days_per_week', +e.target.value)} /></Field>
          <div className="field"><span className="label-text">Equipment</span><div className="row wrap">{EQUIPMENT.map((e) => <button key={e} type="button" className={`chip ${f.equipment.includes(e) ? 'on' : ''}`} aria-pressed={f.equipment.includes(e)} onClick={() => set('equipment', toggle(f.equipment, e))}>{e}</button>)}</div>{errors.equipment && <span className="error">{errors.equipment}</span>}</div>
          <div className="field"><span className="label-text">Injuries</span><div className="row wrap">{INJURIES.map(([v, l]) => <button key={v} type="button" className={`chip ${f.injuries.includes(v) ? 'on' : ''}`} aria-pressed={f.injuries.includes(v)} onClick={() => set('injuries', toggle(f.injuries, v))}>{l}</button>)}</div></div>
        </div>
        <div className="card stack lg span2">
          <h3>Nutrition preferences</h3>
          <div className="field"><span className="label-text">Diet</span><div className="row wrap">{DIETS.map((d) => <button key={d.id} type="button" className={`chip ${f.diet === d.id ? 'on' : ''}`} aria-pressed={f.diet === d.id} onClick={() => set('diet', d.id)}>{d.name}</button>)}</div></div>
          <div className="field"><span className="label-text">Allergies / intolerances</span><div className="row wrap">{ALLERGENS.map((a) => <button key={a} type="button" className={`chip ${f.allergens.includes(a) ? 'on' : ''}`} aria-pressed={f.allergens.includes(a)} onClick={() => set('allergens', toggle(f.allergens, a))}>{a}</button>)}</div></div>
        </div>
      </div>
      {!game && <Spinner />}
    </div>
  );
}
