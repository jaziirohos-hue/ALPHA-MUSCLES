import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useFetch, useApp } from '../lib/app.jsx';
import { get, post, del } from '../lib/api.js';
import { PageHead, Icon, Ring, Bar, Modal, Field, Tabs, Spinner, ErrorBox, Seg } from '../components/ui.jsx';
import { BarChart } from '../components/charts.jsx';
import { isoDate, addDays } from '@shared/logic.js';
import { LESSON_MAP } from '@shared/education.js';
import { LessonModal, useLessons } from './Training.jsx';
import { fmtDate, fmtNum, pct } from '../lib/format.js';

const MEALS = [['breakfast', '🍳 Breakfast'], ['lunch', '🥗 Lunch'], ['dinner', '🍽️ Dinner'], ['snack', '🍎 Snacks']];

function AddFood({ date, meal: initialMeal, onClose, onAdded }) {
  const { toast, reward } = useApp();
  const [tab, setTab] = useState('foods');
  const [meal, setMeal] = useState(initialMeal || 'breakfast');
  const [q, setQ] = useState('');
  const [suitable, setSuitable] = useState(true);
  const [foods, setFoods] = useState([]);
  const [sel, setSel] = useState(null);
  const [grams, setGrams] = useState(100);
  const [quick, setQuick] = useState({ name: '', kcal: '', p: '', c: '', f: '' });
  const [custom, setCustom] = useState({ name: '', kcal: '', p: '', c: '', f: '', serving: 100 });
  const [busy, setBusy] = useState(false);
  const { data: recipes } = useFetch('/nutrition/recipes');
  const [servings, setServings] = useState(1);

  useEffect(() => {
    if (tab !== 'foods') return undefined;
    const id = setTimeout(() => get(`/nutrition/foods?q=${encodeURIComponent(q)}&suitable=${suitable ? 1 : 0}`).then(setFoods).catch(() => {}), 200);
    return () => clearTimeout(id);
  }, [q, suitable, tab]);

  const submit = async (body) => {
    setBusy(true);
    try { const r = await post('/nutrition/log', { date, meal, ...body }); reward(r); toast(`${r.entry.name} added`, 'success'); onAdded(); onClose(); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const k = sel ? grams / 100 : 0;
  const saveCustom = async () => {
    try { const r = await post('/nutrition/custom-foods', { ...custom }); toast(`${custom.name} saved to your foods`, 'success'); setTab('foods'); setQ(custom.name); setSel({ ...custom, id: r.id, custom: true }); setGrams(+custom.serving || 100); }
    catch (e) { toast(e.message, 'error'); }
  };

  return (
    <Modal title="Log food" onClose={onClose} wide>
      <div className="row wrap mb"><span className="label-text">Meal:</span><Seg label="Meal" value={meal} onChange={setMeal} options={MEALS.map(([id, l]) => ({ id, label: l }))} /></div>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'foods', label: 'Food database' }, { id: 'recipes', label: 'Recipes' }, { id: 'quick', label: 'Quick add' }, { id: 'custom', label: 'Create food' }]} />
      {tab === 'foods' && (
        <div className="grid g2">
          <div>
            <input className="input" placeholder="Search foods (e.g. chicken, oats, rice)…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search foods" autoFocus />
            <label className="row small mt-sm"><input type="checkbox" checked={suitable} onChange={(e) => setSuitable(e.target.checked)} /> Only foods that fit my diet & allergies</label>
            <div className="list mt-sm" style={{ maxHeight: 340, overflowY: 'auto' }}>
              {foods.map((f) => (
                <button key={f.id} className="list-item" style={{ background: sel?.id === f.id ? 'var(--card-2)' : 'none', border: 0, borderBottom: '1px solid var(--line)', textAlign: 'left', cursor: 'pointer', width: '100%', padding: '9px 6px' }} onClick={() => { setSel(f); setGrams(f.serving); }}>
                  <div style={{ flex: 1 }}><b style={{ fontSize: 14 }}>{f.name}</b>{!f.suitable && <span className="badge red" style={{ marginLeft: 6 }}>not in diet</span>}{f.custom && <span className="badge blue" style={{ marginLeft: 6 }}>custom</span>}<div className="tiny muted">{f.kcal} kcal · P {f.p} · C {f.c} · F {f.f} per 100 g</div></div>
                </button>
              ))}
              {!foods.length && <div className="empty small">No foods found. Use “Create food” to add your own.</div>}
            </div>
          </div>
          <div className="card" style={{ background: 'var(--bg-2)' }}>
            {sel ? (
              <div className="stack lg">
                <div><b style={{ fontSize: 16 }}>{sel.name}</b>{sel.allergens?.length > 0 && <div className="tiny muted">Contains: {sel.allergens.join(', ')}</div>}</div>
                <Field label="Amount" id="gr"><div className="input-group"><input id="gr" className="input" type="number" min="1" max="3000" value={grams} onChange={(e) => setGrams(+e.target.value)} /><span className="suffix">grams</span></div></Field>
                <div className="row wrap">{[0.5, 1, 1.5, 2].map((m) => <button key={m} className="chip" onClick={() => setGrams(Math.round(sel.serving * m))}>{m}× serving ({Math.round(sel.serving * m)} g)</button>)}</div>
                <div className="grid g4">
                  <div className="stat"><div className="label">kcal</div><div className="value">{Math.round(sel.kcal * k)}</div></div>
                  <div className="stat"><div className="label">Protein</div><div className="value">{(sel.p * k).toFixed(1)}</div></div>
                  <div className="stat"><div className="label">Carbs</div><div className="value">{(sel.c * k).toFixed(1)}</div></div>
                  <div className="stat"><div className="label">Fat</div><div className="value">{(sel.f * k).toFixed(1)}</div></div>
                </div>
                <button className="btn primary" disabled={busy || !(grams > 0)} onClick={() => submit({ food_id: sel.id, grams })}><Icon name="plus" />Add to {meal}</button>
              </div>
            ) : <div className="empty small">Select a food to set the amount.</div>}
          </div>
        </div>
      )}
      {tab === 'recipes' && (
        <div>
          <div className="row mb"><span className="label-text">Servings</span><Seg label="Servings" value={servings} onChange={setServings} options={[0.5, 1, 1.5, 2].map((s) => ({ id: s, label: `${s}×` }))} /></div>
          <div className="grid g2">
            {recipes?.map((r) => (
              <div key={r.id} className="card tight" style={{ background: 'var(--bg-2)' }}>
                <div className="row between"><b>{r.name}</b><span className="badge">{r.meal}</span></div>
                <div className="tiny muted">{Math.round(r.macros.kcal * servings)} kcal · P {Math.round(r.macros.p * servings)} · C {Math.round(r.macros.c * servings)} · F {Math.round(r.macros.f * servings)}</div>
                <button className="btn sm mt-sm" disabled={busy} onClick={() => submit({ recipe_id: r.id, servings })}><Icon name="plus" />Log</button>
              </div>
            ))}
          </div>
        </div>
      )}
      {tab === 'quick' && (
        <div className="stack lg" style={{ maxWidth: 520 }}>
          <Field label="Name" id="qn"><input id="qn" className="input" value={quick.name} onChange={(e) => setQuick({ ...quick, name: e.target.value })} placeholder="e.g. Restaurant burrito" maxLength={80} /></Field>
          <div className="grid g4">{[['kcal', 'Calories'], ['p', 'Protein g'], ['c', 'Carbs g'], ['f', 'Fat g']].map(([kk, l]) => <Field key={kk} label={l} id={`q${kk}`}><input id={`q${kk}`} className="input" type="number" min="0" value={quick[kk]} onChange={(e) => setQuick({ ...quick, [kk]: e.target.value })} /></Field>)}</div>
          <button className="btn primary" disabled={busy || !quick.name.trim() || quick.kcal === ''} onClick={() => submit({ name: quick.name.trim(), kcal: +quick.kcal, p: +quick.p || 0, c: +quick.c || 0, f: +quick.f || 0 })}>Add entry</button>
        </div>
      )}
      {tab === 'custom' && (
        <div className="stack lg" style={{ maxWidth: 560 }}>
          <p className="small muted" style={{ margin: 0 }}>Save a food to your personal database (values per 100 g).</p>
          <Field label="Food name" id="cn"><input id="cn" className="input" value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} maxLength={80} /></Field>
          <div className="grid g4">{[['kcal', 'kcal/100g'], ['p', 'Protein'], ['c', 'Carbs'], ['f', 'Fat']].map(([kk, l]) => <Field key={kk} label={l} id={`c${kk}`}><input id={`c${kk}`} className="input" type="number" min="0" value={custom[kk]} onChange={(e) => setCustom({ ...custom, [kk]: e.target.value })} /></Field>)}</div>
          <Field label="Default serving (g)" id="cs"><input id="cs" className="input" type="number" min="1" value={custom.serving} onChange={(e) => setCustom({ ...custom, serving: e.target.value })} /></Field>
          <button className="btn primary" disabled={!custom.name.trim() || custom.kcal === ''} onClick={saveCustom}>Save food</button>
        </div>
      )}
    </Modal>
  );
}

export default function Nutrition() {
  const [date, setDate] = useState(isoDate());
  const { data, loading, error, reload } = useFetch(`/nutrition/day?date=${date}`, [date]);
  const { data: week, reload: reloadWeek } = useFetch(`/nutrition/week?end=${date}`, [date]);
  const { toast, reward } = useApp();
  const [adding, setAdding] = useState(null);
  const { done, complete } = useLessons();
  const [lesson, setLesson] = useState(null);
  const refresh = () => { reload(); reloadWeek(); };
  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  const t = data.targets;
  const tot = data.totals;
  const remove = async (e) => { try { await del(`/nutrition/log/${e.id}`); refresh(); } catch (err) { toast(err.message, 'error'); } };
  const water = async (delta) => { try { reward(await post('/nutrition/water', { date, delta })); refresh(); } catch (e) { toast(e.message, 'error'); } };

  return (
    <div className="stack lg">
      <PageHead eyebrow="Fuel" title="Nutrition Center" actions={<>
        <button className="btn icon" onClick={() => setDate(addDays(date, -1))} aria-label="Previous day"><Icon name="chevronL" /></button>
        <input type="date" className="input" style={{ width: 'auto' }} value={date} max={isoDate()} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Date" />
        <button className="btn icon" onClick={() => setDate(addDays(date, 1))} disabled={date >= isoDate()} aria-label="Next day"><Icon name="chevronR" /></button>
        <button className="btn primary" onClick={() => setAdding('breakfast')}><Icon name="plus" />Log food</button>
      </>}>{t ? t.note : 'Complete your profile to get personalised targets.'}</PageHead>

      {t && (
        <div className="grid g3">
          <div className="card row" style={{ gap: 20 }}>
            <Ring value={tot.kcal} max={t.kcal} size={140}><b>{fmtNum(Math.max(0, t.kcal - tot.kcal))}</b><span className="tiny muted">kcal left</span></Ring>
            <div className="stack" style={{ gap: 4 }}>
              <div className="stat"><div className="label">Eaten</div><div className="value">{fmtNum(tot.kcal)}<small>/ {fmtNum(t.kcal)}</small></div></div>
              <div className="tiny muted">BMR {t.bmr} · TDEE {t.tdee}</div>
              {tot.kcal > t.kcal * 1.1 && <span className="badge red">Over target</span>}
            </div>
          </div>
          <div className="card stack">
            {[['Protein', tot.p, t.protein, 'blue'], ['Carbs', tot.c, t.carbs, 'yellow'], ['Fat', tot.f, t.fat, 'purple']].map(([l, v, m, c]) => (
              <div key={l}><div className="row between small"><b>{l}</b><span className="muted">{v} / {m} g · {pct(v, m)}%</span></div><Bar value={v} max={m} color={c} label={l} /></div>
            ))}
          </div>
          <div className="card">
            <div className="row between"><div className="stat"><div className="label">💧 Water</div><div className="value">{(tot.water / 1000).toFixed(2)}<small>/ {(t.water / 1000).toFixed(1)} L</small></div></div>
              <Ring value={tot.water} max={t.water} size={70} stroke={8} color="#3b82f6"><b style={{ fontSize: 14 }}>{pct(tot.water, t.water)}%</b></Ring></div>
            <div className="row wrap mt">
              {[250, 500, 750].map((ml) => <button key={ml} className="btn sm" onClick={() => water(ml)}>+{ml} ml</button>)}
              <button className="btn sm ghost" onClick={() => water(-250)} disabled={!tot.water}>−250</button>
            </div>
          </div>
        </div>
      )}

      <div className="grid g2">
        {MEALS.map(([m, label]) => {
          const entries = data.entries.filter((e) => e.meal === m);
          const kcal = entries.reduce((a, e) => a + e.kcal, 0);
          return (
            <div key={m} className="card">
              <div className="card-head"><h3>{label}</h3><div className="row"><span className="muted small">{fmtNum(kcal)} kcal</span><button className="btn sm" onClick={() => setAdding(m)} aria-label={`Add to ${m}`}><Icon name="plus" /></button></div></div>
              {entries.length ? <div className="list">{entries.map((e) => (
                <div key={e.id} className="list-item">
                  <div style={{ flex: 1 }}><div style={{ fontWeight: 600, fontSize: 14 }}>{e.name}</div><div className="tiny muted">{e.grams ? `${fmtNum(e.grams)} g · ` : ''}P {fmtNum(e.p, 1)} · C {fmtNum(e.c, 1)} · F {fmtNum(e.f, 1)}</div></div>
                  <b className="small">{fmtNum(e.kcal)}</b>
                  <button className="btn ghost icon" onClick={() => remove(e)} aria-label={`Delete ${e.name}`}><Icon name="trash" /></button>
                </div>))}</div> : <div className="tiny muted">Nothing logged yet.</div>}
            </div>
          );
        })}
      </div>

      <div className="grid g3">
        <div className="card span2">
          <div className="card-head"><h3>Last 7 days · calories</h3><Link to="/app/meals" className="link">Meal planner ›</Link></div>
          {week && <BarChart data={week.days.map((d) => ({ x: d.date, label: fmtDate(d.date, { weekday: 'short' }), y: d.kcal }))} target={week.targets?.kcal} unit=" kcal" label="Calories per day"
            colorFn={(d) => (week.targets && d.y > week.targets.kcal * 1.1 ? '#ef4444' : undefined)} />}
          {week?.targets && <div className="tiny muted">Green dashed line = your daily target. Avg protein: {fmtNum(week.days.reduce((a, d) => a + d.p, 0) / 7)} g/day.</div>}
        </div>
        <div className="card">
          <div className="card-head"><h3>📚 Nutrition education</h3></div>
          <div className="stack">
            {['nutrition-basics', 'advanced-nutrition', 'comp-prep'].map((id) => LESSON_MAP[id]).map((l) => (
              <button key={l.id} className="list-item" style={{ background: 'none', border: 0, borderBottom: '1px solid var(--line)', textAlign: 'left', cursor: 'pointer', color: 'inherit', width: '100%' }} onClick={() => setLesson(l)}>
                <div style={{ flex: 1 }}><b className="small">{l.title}</b><div className="tiny muted">{l.minutes} min · {l.level}</div></div>{done.has(l.id) ? <span className="badge green">✓</span> : <span className="badge orange">+30</span>}
              </button>
            ))}
            <div className="tiny muted">Targets use the Mifflin-St Jeor equation with safe limits: deficits ≤20% and never below minimum intake floors.</div>
          </div>
        </div>
      </div>
      {adding && <AddFood date={date} meal={adding} onClose={() => setAdding(null)} onAdded={refresh} />}
      {lesson && <LessonModal lesson={lesson} done={done.has(lesson.id)} onClose={() => setLesson(null)} onDone={() => complete(lesson.id)} />}
    </div>
  );
}
