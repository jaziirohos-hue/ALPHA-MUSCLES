import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Logo, Field } from '../components/ui.jsx';
import { put } from '../lib/api.js';
import { useApp } from '../lib/app.jsx';
import { LEVELS } from '@shared/programs.js';
import { GOALS, ACTIVITY, DIETS, ALLERGENS, nutritionTargets } from '@shared/logic.js';
import { EQUIPMENT } from '@shared/exercises.js';

const INJURIES = [['lower_back', 'Lower back'], ['shoulder', 'Shoulder'], ['knee', 'Knee'], ['elbow', 'Elbow'], ['wrist', 'Wrist']];
const toggle = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

export default function Onboarding() {
  const { profile, user, refresh, toast } = useApp();
  const nav = useNavigate();
  const [step, setStep] = useState(0);
  const [f, setF] = useState({
    sex: profile?.sex || 'male', birth_year: profile?.birth_year || '', height_cm: profile?.height_cm || '', weight_kg: profile?.weight_kg || '', target_weight_kg: profile?.target_weight_kg || '',
    activity: profile?.activity || 'moderate', level: profile?.level || '', goal: profile?.goal || '',
    days_per_week: profile?.days_per_week || 3, equipment: profile?.equipment || ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight'],
    injuries: profile?.injuries || [], diet: profile?.diet || 'none', allergens: profile?.allergens || [],
  });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const year = new Date().getFullYear();

  const validate = () => {
    const e = {};
    if (step === 0) {
      if (!(+f.birth_year >= year - 100 && +f.birth_year <= year - 13)) e.birth_year = `Enter a year between ${year - 100} and ${year - 13}`;
      if (!(+f.height_cm >= 120 && +f.height_cm <= 230)) e.height_cm = 'Height must be 120–230 cm';
      if (!(+f.weight_kg >= 30 && +f.weight_kg <= 300)) e.weight_kg = 'Weight must be 30–300 kg';
      if (f.target_weight_kg && !(+f.target_weight_kg >= 30 && +f.target_weight_kg <= 300)) e.target_weight_kg = 'Target must be 30–300 kg';
    }
    if (step === 1 && !f.level) e.level = 'Choose your level';
    if (step === 2 && !f.goal) e.goal = 'Choose your main goal';
    if (step === 3 && !f.equipment.length) e.equipment = 'Select at least one';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const next = async () => {
    if (!validate()) return;
    if (step < 3) return setStep(step + 1);
    setBusy(true);
    try {
      await put('/profile', { ...f, birth_year: +f.birth_year, height_cm: +f.height_cm, weight_kg: +f.weight_kg, target_weight_kg: f.target_weight_kg ? +f.target_weight_kg : null, days_per_week: +f.days_per_week });
      await refresh();
      toast('Your ALPHA profile is ready. Let’s get to work.', 'success', '🔥 Welcome to the pack');
      nav('/app', { replace: true });
    } catch (err) { toast(err.message, 'error'); } finally { setBusy(false); }
  };

  const targets = step === 3 ? nutritionTargets({ ...f, weight_kg: +f.weight_kg, height_cm: +f.height_cm, birth_year: +f.birth_year }) : null;

  return (
    <div className="landing" style={{ minHeight: '100vh' }}>
      <nav className="landing-nav"><Logo /><span className="muted small">Step {step + 1} of 4</span></nav>
      <div style={{ maxWidth: 820, margin: '0 auto', padding: '10px 16px 60px' }}>
        <div className="steps" aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i} className={i <= step ? 'on' : ''} />)}</div>

        {step === 0 && (
          <section>
            <div className="eyebrow">Fitness profile</div>
            <h1 className="display">Hey {user?.name?.split(' ')[0]}, tell us about you</h1>
            <p className="muted">We use this to personalise training volume, calorie targets and recovery advice.</p>
            <div className="grid g2 mt">
              <div className="field"><span className="label-text">Sex</span>
                <div className="seg" role="radiogroup">{[['male', 'Male'], ['female', 'Female']].map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={f.sex === v} className={f.sex === v ? 'on' : ''} onClick={() => set('sex', v)}>{l}</button>)}</div>
              </div>
              <Field label="Birth year" id="by" error={errors.birth_year}><input id="by" inputMode="numeric" className={`input ${errors.birth_year ? 'invalid' : ''}`} value={f.birth_year} onChange={(e) => set('birth_year', e.target.value.replace(/\D/g, ''))} placeholder="1995" /></Field>
              <Field label="Height (cm)" id="h" error={errors.height_cm}><input id="h" type="number" className={`input ${errors.height_cm ? 'invalid' : ''}`} value={f.height_cm} onChange={(e) => set('height_cm', e.target.value)} placeholder="178" /></Field>
              <Field label="Current weight (kg)" id="w" error={errors.weight_kg}><input id="w" type="number" step="0.1" className={`input ${errors.weight_kg ? 'invalid' : ''}`} value={f.weight_kg} onChange={(e) => set('weight_kg', e.target.value)} placeholder="80" /></Field>
              <Field label="Target weight (kg, optional)" id="tw" error={errors.target_weight_kg} hint="Used for goal completion tracking"><input id="tw" type="number" step="0.1" className="input" value={f.target_weight_kg} onChange={(e) => set('target_weight_kg', e.target.value)} /></Field>
              <Field label="Daily activity" id="act"><select id="act" className="input" value={f.activity} onChange={(e) => set('activity', e.target.value)}>{ACTIVITY.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
            </div>
          </section>
        )}

        {step === 1 && (
          <section>
            <div className="eyebrow">Fitness level</div>
            <h1 className="display">Where are you starting?</h1>
            <p className="muted">Be honest — you can level up anytime. {errors.level && <span className="down">{errors.level}</span>}</p>
            <div className="grid g2 mt">
              {LEVELS.map((l) => (
                <button key={l.id} type="button" className={`choice ${f.level === l.id ? 'on' : ''}`} onClick={() => set('level', l.id)} aria-pressed={f.level === l.id}>
                  <span className="eyebrow" style={{ color: l.color }}>Level {l.n} · {l.tag}</span>
                  <h4 className="display" style={{ fontSize: 22 }}>{l.name}</h4>
                  <p>{l.summary}</p>
                </button>
              ))}
            </div>
          </section>
        )}

        {step === 2 && (
          <section>
            <div className="eyebrow">Fitness goal</div>
            <h1 className="display">What’s your mission?</h1>
            <p className="muted">Your goal shapes your program, calories and milestones. {errors.goal && <span className="down">{errors.goal}</span>}</p>
            <div className="grid g3 mt">
              {GOALS.map((g) => (
                <button key={g.id} type="button" className={`choice ${f.goal === g.id ? 'on' : ''}`} onClick={() => set('goal', g.id)} aria-pressed={f.goal === g.id}>
                  <div style={{ fontSize: 28 }}>{g.icon}</div><h4>{g.name}</h4><p>{g.desc}</p>
                </button>
              ))}
            </div>
          </section>
        )}

        {step === 3 && (
          <section>
            <div className="eyebrow">Preferences</div>
            <h1 className="display">Dial in your plan</h1>
            <div className="stack lg mt">
              <div className="field"><span className="label-text">Training days per week: <b className="grad-text">{f.days_per_week}</b></span><input type="range" min="2" max="6" value={f.days_per_week} onChange={(e) => set('days_per_week', +e.target.value)} aria-label="Training days per week" /></div>
              <div className="field"><span className="label-text">Available equipment</span>
                <div className="row wrap">{EQUIPMENT.map((e) => <button type="button" key={e} className={`chip ${f.equipment.includes(e) ? 'on' : ''}`} aria-pressed={f.equipment.includes(e)} onClick={() => set('equipment', toggle(f.equipment, e))}>{e}</button>)}</div>
                {errors.equipment && <span className="error">{errors.equipment}</span>}
              </div>
              <div className="field"><span className="label-text">Injuries or problem areas (exercises that stress these are avoided)</span>
                <div className="row wrap">{INJURIES.map(([v, l]) => <button type="button" key={v} className={`chip ${f.injuries.includes(v) ? 'on' : ''}`} aria-pressed={f.injuries.includes(v)} onClick={() => set('injuries', toggle(f.injuries, v))}>{l}</button>)}</div>
              </div>
              <div className="field"><span className="label-text">Dietary preference</span>
                <div className="row wrap">{DIETS.map((d) => <button type="button" key={d.id} className={`chip ${f.diet === d.id ? 'on' : ''}`} aria-pressed={f.diet === d.id} onClick={() => set('diet', d.id)}>{d.name}</button>)}</div>
              </div>
              <div className="field"><span className="label-text">Allergies / intolerances</span>
                <div className="row wrap">{ALLERGENS.map((a) => <button type="button" key={a} className={`chip ${f.allergens.includes(a) ? 'on' : ''}`} aria-pressed={f.allergens.includes(a)} onClick={() => set('allergens', toggle(f.allergens, a))}>{a}</button>)}</div>
              </div>
              {targets && (
                <div className="card glow">
                  <div className="eyebrow">Your starting targets</div>
                  <div className="grid g4 mt-sm">
                    <div className="stat"><div className="label">Calories</div><div className="value">{targets.kcal}<small>kcal</small></div></div>
                    <div className="stat"><div className="label">Protein</div><div className="value">{targets.protein}<small>g</small></div></div>
                    <div className="stat"><div className="label">Carbs</div><div className="value">{targets.carbs}<small>g</small></div></div>
                    <div className="stat"><div className="label">Fat</div><div className="value">{targets.fat}<small>g</small></div></div>
                  </div>
                  <p className="muted small" style={{ margin: '10px 0 0' }}>{targets.note}</p>
                </div>
              )}
            </div>
          </section>
        )}

        <div className="row between mt-lg">
          <button className="btn ghost" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0}>Back</button>
          <button className="btn primary lg" onClick={next} disabled={busy}>{step === 3 ? (busy ? 'Saving…' : 'Enter ALPHA HQ') : 'Continue'}</button>
        </div>
      </div>
    </div>
  );
}
