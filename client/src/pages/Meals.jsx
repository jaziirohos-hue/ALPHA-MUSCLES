import { useState } from 'react';
import { useFetch, useApp } from '../lib/app.jsx';
import { post, put, del } from '../lib/api.js';
import { PageHead, Icon, Modal, Spinner, Tabs, Seg, Empty } from '../components/ui.jsx';
import { RECIPE_MAP, FOOD_MAP } from '@shared/foods.js';
import { isoDate, addDays } from '@shared/logic.js';
import { fmtDate, fmtNum } from '../lib/format.js';

const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'];

function RecipeModal({ recipe, onClose, footer }) {
  return (
    <Modal title={recipe.name} onClose={onClose} footer={footer}>
      <div className="row wrap" style={{ gap: 6 }}><span className="badge">{recipe.meal}</span><span className="badge orange">{recipe.goal === 'muscle' ? 'Muscle building' : 'Fat loss'}</span><span className="badge">⏱ {recipe.minutes} min</span>{recipe.flags.map((f) => <span key={f} className="badge green">{{ v: 'vegetarian', vg: 'vegan', gf: 'gluten-free', df: 'dairy-free' }[f]}</span>)}</div>
      <div className="grid g4 mt">{[['kcal', recipe.macros.kcal], ['Protein', recipe.macros.p + 'g'], ['Carbs', recipe.macros.c + 'g'], ['Fat', recipe.macros.f + 'g']].map(([l, v]) => <div key={l} className="stat"><div className="label">{l}</div><div className="value" style={{ fontSize: 24 }}>{v}</div></div>)}</div>
      <h4 className="mt">Ingredients</h4>
      <ul className="small" style={{ paddingLeft: 18 }}>{recipe.ingredients.map((i) => <li key={i.food}>{i.grams} g {FOOD_MAP[i.food].name}</li>)}</ul>
      <h4>Method</h4>
      <ol className="small" style={{ paddingLeft: 18 }}>{recipe.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
      {recipe.allergens.length > 0 && <div className="tiny muted">Allergens: {recipe.allergens.join(', ')}</div>}
    </Modal>
  );
}

function Planner() {
  const [start, setStart] = useState(() => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return isoDate(d); });
  const end = addDays(start, 6);
  const { data, loading, reload } = useFetch(`/nutrition/plan?from=${start}&to=${end}`, [start]);
  const { data: recipes } = useFetch('/nutrition/recipes');
  const { toast, reward } = useApp();
  const [busy, setBusy] = useState(false);
  const [swap, setSwap] = useState(null);
  const [view, setView] = useState(null);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const generate = async () => {
    setBusy(true);
    try { const r = await post('/nutrition/plan/generate', { startDate: start, days: 7 }); toast(`${r.planned} meals planned for the week${r.missingMeals.length ? ` (no matching recipes for: ${r.missingMeals.join(', ')})` : ''}`, 'success', '🍽️ Meal plan ready'); reload(); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const logMeal = async (item) => { try { reward(await post(`/nutrition/plan/${item.id}/log`)); toast(`${RECIPE_MAP[item.recipe_id].name} logged to your food diary`, 'success'); } catch (e) { toast(e.message, 'error'); } };
  const removeMeal = async (item) => { try { await del(`/nutrition/plan/${item.id}`); reload(); } catch (e) { toast(e.message, 'error'); } };
  const setMeal = async (date, meal, recipe_id, servings = 1) => { try { await put('/nutrition/plan', { date, meal, recipe_id, servings }); setSwap(null); reload(); } catch (e) { toast(e.message, 'error'); } };
  if (loading && !data) return <Spinner />;
  const items = data?.items || [];
  const targets = data?.targets;

  return (
    <div>
      <div className="row between wrap mb">
        <div className="row">
          <button className="btn icon" onClick={() => setStart(addDays(start, -7))} aria-label="Previous week"><Icon name="chevronL" /></button>
          <b>{fmtDate(start)} – {fmtDate(end)}</b>
          <button className="btn icon" onClick={() => setStart(addDays(start, 7))} aria-label="Next week"><Icon name="chevronR" /></button>
        </div>
        <button className="btn primary" onClick={generate} disabled={busy}>⚡ {busy ? 'Planning…' : items.length ? 'Regenerate week' : 'Generate my week'}</button>
      </div>
      {!items.length && <Empty icon="🍽️" title="No meals planned this week">Generate a plan matched to your calorie target, goal, diet and allergies — then swap any meal you like.</Empty>}
      <div className="stack">
        {days.map((d) => {
          const dayItems = items.filter((i) => i.date === d);
          if (!dayItems.length && !items.length) return null;
          const kcal = dayItems.reduce((a, i) => a + RECIPE_MAP[i.recipe_id].macros.kcal * i.servings, 0);
          const protein = dayItems.reduce((a, i) => a + RECIPE_MAP[i.recipe_id].macros.p * i.servings, 0);
          return (
            <div key={d} className={`card ${d === isoDate() ? 'glow' : ''}`}>
              <div className="card-head"><h3>{fmtDate(d, { weekday: 'long', month: 'short', day: 'numeric' })}</h3><span className="small muted">{fmtNum(kcal)} kcal{targets ? ` / ${targets.kcal}` : ''} · {fmtNum(protein)} g protein</span></div>
              <div className="grid g4">
                {MEALS.map((m) => {
                  const it = dayItems.find((i) => i.meal === m);
                  const r = it && RECIPE_MAP[it.recipe_id];
                  return (
                    <div key={m} className="card tight" style={{ background: 'var(--bg-2)' }}>
                      <div className="tiny muted" style={{ textTransform: 'uppercase', fontWeight: 700 }}>{m}</div>
                      {r ? (
                        <>
                          <button className="btn ghost" style={{ padding: 0, justifyContent: 'flex-start', whiteSpace: 'normal', textAlign: 'left' }} onClick={() => setView(r)}><b style={{ fontSize: 14 }}>{r.name}</b></button>
                          <div className="tiny muted">{it.servings}× · {Math.round(r.macros.kcal * it.servings)} kcal · P {Math.round(r.macros.p * it.servings)}g</div>
                          <div className="row wrap mt-sm" style={{ gap: 4 }}>
                            <button className="btn sm" onClick={() => logMeal(it)} title="Log to food diary">✓ Log</button>
                            <button className="btn sm ghost" onClick={() => setSwap({ date: d, meal: m, servings: it.servings })}>Swap</button>
                            <button className="btn sm ghost" onClick={() => removeMeal(it)} aria-label="Remove"><Icon name="x" /></button>
                          </div>
                        </>
                      ) : <button className="btn sm mt-sm" onClick={() => setSwap({ date: d, meal: m, servings: 1 })}><Icon name="plus" />Add</button>}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      {swap && (
        <Modal title={`Choose ${swap.meal} · ${fmtDate(swap.date)}`} onClose={() => setSwap(null)}>
          <div className="row mb"><span className="label-text">Servings</span><Seg label="Servings" value={swap.servings} onChange={(s) => setSwap({ ...swap, servings: s })} options={[0.5, 0.75, 1, 1.25, 1.5, 2].map((s) => ({ id: s, label: `${s}×` }))} /></div>
          <div className="list">{recipes?.filter((r) => r.meal === swap.meal || swap.meal === 'snack').map((r) => (
            <button key={r.id} className="list-item" style={{ background: 'none', border: 0, borderBottom: '1px solid var(--line)', width: '100%', textAlign: 'left', cursor: 'pointer', color: 'inherit' }} onClick={() => setMeal(swap.date, swap.meal, r.id, swap.servings)}>
              <div style={{ flex: 1 }}><b className="small">{r.name}</b><div className="tiny muted">{Math.round(r.macros.kcal * swap.servings)} kcal · P {Math.round(r.macros.p * swap.servings)}g · {r.goal === 'muscle' ? 'muscle' : 'fat loss'}</div></div><Icon name="plus" />
            </button>))}</div>
        </Modal>
      )}
      {view && <RecipeModal recipe={view} onClose={() => setView(null)} />}
    </div>
  );
}

function Recipes() {
  const [goal, setGoal] = useState('');
  const [all, setAll] = useState(false);
  const { data } = useFetch(`/nutrition/recipes?all=${all ? 1 : 0}${goal ? `&goal=${goal}` : ''}`, [goal, all]);
  const { toast, reward } = useApp();
  const [view, setView] = useState(null);
  const log = async (r) => { try { reward(await post('/nutrition/log', { meal: r.meal, recipe_id: r.id, servings: 1 })); toast(`${r.name} logged`, 'success'); setView(null); } catch (e) { toast(e.message, 'error'); } };
  return (
    <div>
      <div className="row wrap mb">
        <Seg label="Goal" value={goal} onChange={setGoal} options={[{ id: '', label: 'All' }, { id: 'muscle', label: '💪 Muscle-building' }, { id: 'fat_loss', label: '🔥 Fat-loss' }]} />
        <label className="row small"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> Include recipes outside my diet</label>
      </div>
      <div className="grid g-auto">
        {data?.map((r) => (
          <button key={r.id} className="card hover" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => setView(r)}>
            <div className="row between"><span className="badge">{r.meal}</span>{!r.suitable && <span className="badge red">not in diet</span>}</div>
            <h3 style={{ fontSize: 16, margin: '8px 0 4px' }}>{r.name}</h3>
            <div className="small muted">{r.macros.kcal} kcal · {r.macros.p} g protein · {r.minutes} min</div>
          </button>
        ))}
      </div>
      {data && !data.length && <Empty icon="🥦" title="No recipes match">Try another filter.</Empty>}
      {view && <RecipeModal recipe={view} onClose={() => setView(null)} footer={<button className="btn primary" onClick={() => log(view)}>Log 1 serving to today</button>} />}
    </div>
  );
}

export default function Meals() {
  const [tab, setTab] = useState('plan');
  return (
    <div>
      <PageHead eyebrow="Fuel" title="Meal Planner">Weekly plans scaled to your calorie target, built from recipes that fit your goal, diet and allergies.</PageHead>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'plan', label: 'Weekly plan' }, { id: 'recipes', label: 'Healthy recipes' }]} />
      {tab === 'plan' ? <Planner /> : <Recipes />}
    </div>
  );
}
