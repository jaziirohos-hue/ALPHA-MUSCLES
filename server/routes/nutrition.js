import { Router } from 'express';
import { z } from 'zod';
import { parse, h, HttpError, DATE_RE } from '../http.js';
import { tx } from '../db.js';
import { getProfile, dayTotals, checkNutritionXp, evaluateBadges } from '../services.js';
import { FOODS, FOOD_MAP, RECIPES, RECIPE_MAP, macrosFor } from '../../shared/foods.js';
import { nutritionTargets, isoDate, addDays } from '../../shared/logic.js';

const date = z.string().regex(DATE_RE, 'Invalid date');
const meal = z.enum(['breakfast', 'lunch', 'dinner', 'snack']);

// Does a food/recipe suit the user's diet & allergen profile?
export function suits(item, profile) {
  if (profile.diet && profile.diet !== 'none' && !item.flags.includes(profile.diet)) return false;
  return !(item.allergens || []).some((a) => (profile.allergens || []).includes(a));
}

export default function nutritionRoutes(db) {
  const r = Router();
  const uid = (req) => req.user.id;

  r.get('/day', h((req, res) => {
    const { date: d } = parse(z.object({ date: date.default(isoDate()) }), req.query);
    const profile = getProfile(db, uid(req));
    const entries = db.prepare('SELECT * FROM food_logs WHERE user_id = ? AND date = ? ORDER BY created_at').all(uid(req), d);
    res.json({ date: d, targets: nutritionTargets(profile), totals: dayTotals(db, uid(req), d), entries });
  }));

  r.get('/week', h((req, res) => {
    const { end } = parse(z.object({ end: date.default(isoDate()) }), req.query);
    const start = addDays(end, -6);
    const rows = db.prepare('SELECT date, SUM(kcal) kcal, SUM(p) p, SUM(c) c, SUM(f) f FROM food_logs WHERE user_id = ? AND date BETWEEN ? AND ? GROUP BY date').all(uid(req), start, end);
    const water = db.prepare('SELECT date, ml FROM water_logs WHERE user_id = ? AND date BETWEEN ? AND ?').all(uid(req), start, end);
    const days = [];
    for (let d = start; d <= end; d = addDays(d, 1)) {
      const x = rows.find((y) => y.date === d) || {};
      days.push({ date: d, kcal: Math.round(x.kcal || 0), p: Math.round(x.p || 0), c: Math.round(x.c || 0), f: Math.round(x.f || 0), water: water.find((y) => y.date === d)?.ml || 0 });
    }
    res.json({ days, targets: nutritionTargets(getProfile(db, uid(req))) });
  }));

  r.get('/foods', h((req, res) => {
    const q = parse(z.object({ q: z.string().max(60).default(''), cat: z.string().max(20).optional(), suitable: z.enum(['0', '1']).default('0') }), req.query);
    const profile = getProfile(db, uid(req));
    const term = q.q.trim().toLowerCase();
    const custom = db.prepare('SELECT * FROM custom_foods WHERE user_id = ? ORDER BY name').all(uid(req))
      .map((c) => ({ ...c, id: `custom:${c.id}`, cat: 'custom', flags: [], allergens: [], custom: true }));
    let list = [...custom, ...FOODS].filter((x) => (!term || x.name.toLowerCase().includes(term)) && (!q.cat || x.cat === q.cat));
    list = list.map((x) => ({ ...x, suitable: x.custom ? true : suits(x, profile) }));
    if (q.suitable === '1') list = list.filter((x) => x.suitable);
    res.json(list.slice(0, 80));
  }));

  r.post('/custom-foods', h((req, res) => {
    const body = parse(z.object({
      name: z.string().trim().min(1, 'Name is required').max(80),
      kcal: z.coerce.number().min(0).max(900), p: z.coerce.number().min(0).max(100), c: z.coerce.number().min(0).max(100), f: z.coerce.number().min(0).max(100),
      serving: z.coerce.number().min(1).max(2000).default(100),
    }).refine((x) => x.p + x.c + x.f <= 100, 'Macros per 100 g cannot exceed 100 g'), req.body);
    const { lastInsertRowid } = db.prepare('INSERT INTO custom_foods (user_id, name, kcal, p, c, f, serving) VALUES (?, ?, ?, ?, ?, ?, ?)').run(uid(req), body.name, body.kcal, body.p, body.c, body.f, body.serving);
    res.status(201).json({ id: `custom:${lastInsertRowid}`, ...body, custom: true });
  }));

  r.delete('/custom-foods/:id', h((req, res) => {
    db.prepare('DELETE FROM custom_foods WHERE id = ? AND user_id = ?').run(req.params.id, uid(req));
    res.json({ ok: true });
  }));

  const logEntry = (userId, d, mealName, entry) => {
    const { lastInsertRowid } = db.prepare('INSERT INTO food_logs (user_id, date, meal, name, food_id, recipe_id, grams, kcal, p, c, f, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(userId, d, mealName, entry.name, entry.food_id || null, entry.recipe_id || null, entry.grams ?? null, entry.kcal, entry.p, entry.c, entry.f, Date.now());
    return db.prepare('SELECT * FROM food_logs WHERE id = ?').get(lastInsertRowid);
  };

  r.post('/log', h((req, res) => {
    const body = parse(z.object({
      date: date.default(isoDate()), meal,
      food_id: z.string().optional(), grams: z.coerce.number().min(1).max(3000).optional(),
      recipe_id: z.string().optional(), servings: z.coerce.number().min(0.25).max(10).optional(),
      name: z.string().trim().max(80).optional(), kcal: z.coerce.number().min(0).max(5000).optional(),
      p: z.coerce.number().min(0).max(500).optional(), c: z.coerce.number().min(0).max(800).optional(), f: z.coerce.number().min(0).max(400).optional(),
    }), req.body);
    let entry;
    if (body.food_id && body.food_id.startsWith('custom:')) {
      const cf = db.prepare('SELECT * FROM custom_foods WHERE id = ? AND user_id = ?').get(body.food_id.slice(7), uid(req));
      if (!cf) throw new HttpError(404, 'Food not found');
      const g = body.grams || cf.serving; const k = g / 100;
      entry = { name: cf.name, food_id: body.food_id, grams: g, kcal: Math.round(cf.kcal * k), p: +(cf.p * k).toFixed(1), c: +(cf.c * k).toFixed(1), f: +(cf.f * k).toFixed(1) };
    } else if (body.food_id) {
      const food = FOOD_MAP[body.food_id];
      if (!food) throw new HttpError(404, 'Food not found');
      const g = body.grams || food.serving;
      entry = { name: food.name, food_id: food.id, grams: g, ...macrosFor(food.id, g) };
    } else if (body.recipe_id) {
      const rec = RECIPE_MAP[body.recipe_id];
      if (!rec) throw new HttpError(404, 'Recipe not found');
      const s = body.servings || 1;
      entry = { name: `${rec.name}${s !== 1 ? ` ×${s}` : ''}`, recipe_id: rec.id, kcal: Math.round(rec.macros.kcal * s), p: +(rec.macros.p * s).toFixed(1), c: +(rec.macros.c * s).toFixed(1), f: +(rec.macros.f * s).toFixed(1) };
    } else if (body.name && body.kcal != null) {
      entry = { name: body.name, kcal: body.kcal, p: body.p || 0, c: body.c || 0, f: body.f || 0 };
    } else throw new HttpError(400, 'Choose a food, a recipe, or enter a name and calories.');
    const saved = logEntry(uid(req), body.date, body.meal, entry);
    const xp = checkNutritionXp(db, uid(req), body.date);
    res.status(201).json({ entry: saved, totals: dayTotals(db, uid(req), body.date), xp, badges: evaluateBadges(db, uid(req)) });
  }));

  r.delete('/log/:id', h((req, res) => {
    const row = db.prepare('SELECT date FROM food_logs WHERE id = ? AND user_id = ?').get(req.params.id, uid(req));
    if (!row) throw new HttpError(404, 'Entry not found');
    db.prepare('DELETE FROM food_logs WHERE id = ?').run(req.params.id);
    res.json({ ok: true, totals: dayTotals(db, uid(req), row.date) });
  }));

  r.post('/water', h((req, res) => {
    const body = parse(z.object({ date: date.default(isoDate()), delta: z.coerce.number().int().min(-5000).max(5000) }), req.body);
    db.prepare(`INSERT INTO water_logs (user_id, date, ml) VALUES (?, ?, ?)
      ON CONFLICT(user_id, date) DO UPDATE SET ml = MIN(10000, MAX(0, ml + excluded.ml))`).run(uid(req), body.date, body.delta);
    db.prepare('UPDATE water_logs SET ml = MAX(0, ml) WHERE user_id = ? AND date = ?').run(uid(req), body.date);
    const xp = checkNutritionXp(db, uid(req), body.date);
    res.json({ water: dayTotals(db, uid(req), body.date).water, xp, badges: evaluateBadges(db, uid(req)) });
  }));

  // ------------------------------------------------ Recipes & meal plans
  r.get('/recipes', h((req, res) => {
    const q = parse(z.object({ goal: z.string().optional(), meal: z.string().optional(), all: z.enum(['0', '1']).default('0') }), req.query);
    const profile = getProfile(db, uid(req));
    let list = RECIPES.map((x) => ({ ...x, suitable: suits(x, profile) }));
    if (q.all !== '1') list = list.filter((x) => x.suitable);
    if (q.goal) list = list.filter((x) => x.goal === q.goal);
    if (q.meal) list = list.filter((x) => x.meal === q.meal);
    res.json(list);
  }));

  r.get('/plan', h((req, res) => {
    const q = parse(z.object({ from: date, to: date }), req.query);
    const rows = db.prepare('SELECT * FROM meal_plans WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date').all(uid(req), q.from, q.to);
    res.json({ items: rows, targets: nutritionTargets(getProfile(db, uid(req))) });
  }));

  r.post('/plan/generate', h((req, res) => {
    const body = parse(z.object({ startDate: date, days: z.coerce.number().int().min(1).max(14).default(7) }), req.body);
    const profile = getProfile(db, uid(req));
    const targets = nutritionTargets(profile);
    if (!targets) throw new HttpError(400, 'Complete your fitness profile first so we can calculate your targets.');
    const goalPref = ['fat_loss', 'competition'].includes(profile.goal) ? 'fat_loss' : 'muscle';
    const split = { breakfast: 0.25, lunch: 0.3, dinner: 0.3, snack: 0.15 };
    const pool = (m) => {
      const ok = RECIPES.filter((x) => x.meal === m && suits(x, profile));
      const pref = ok.filter((x) => x.goal === goalPref);
      return pref.length >= 2 ? [...pref, ...ok.filter((x) => x.goal !== goalPref)] : ok;
    };
    const missing = Object.keys(split).filter((m) => !pool(m).length);
    let count = 0;
    tx(db, () => {
      const up = db.prepare(`INSERT INTO meal_plans (user_id, date, meal, recipe_id, servings) VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(user_id, date, meal) DO UPDATE SET recipe_id = excluded.recipe_id, servings = excluded.servings`);
      for (let i = 0; i < body.days; i++) {
        const d = addDays(body.startDate, i);
        for (const m of Object.keys(split)) {
          const options = pool(m);
          if (!options.length) continue;
          const rec = options[(i + d.charCodeAt(9)) % Math.min(options.length, 4)];
          const servings = Math.min(2.5, Math.max(0.5, Math.round(((targets.kcal * split[m]) / rec.macros.kcal) * 4) / 4));
          up.run(uid(req), d, m, rec.id, servings);
          count++;
        }
      }
    });
    res.status(201).json({ planned: count, missingMeals: missing });
  }));

  r.put('/plan', h((req, res) => {
    const body = parse(z.object({ date, meal, recipe_id: z.string().refine((id) => RECIPE_MAP[id], 'Unknown recipe'), servings: z.coerce.number().min(0.25).max(5).default(1) }), req.body);
    db.prepare(`INSERT INTO meal_plans (user_id, date, meal, recipe_id, servings) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(user_id, date, meal) DO UPDATE SET recipe_id = excluded.recipe_id, servings = excluded.servings`).run(uid(req), body.date, body.meal, body.recipe_id, body.servings);
    res.json({ ok: true });
  }));

  r.delete('/plan/:id', h((req, res) => {
    db.prepare('DELETE FROM meal_plans WHERE id = ? AND user_id = ?').run(req.params.id, uid(req));
    res.json({ ok: true });
  }));

  r.post('/plan/:id/log', h((req, res) => {
    const p = db.prepare('SELECT * FROM meal_plans WHERE id = ? AND user_id = ?').get(req.params.id, uid(req));
    if (!p) throw new HttpError(404, 'Planned meal not found');
    const rec = RECIPE_MAP[p.recipe_id];
    const s = p.servings;
    const entry = logEntry(uid(req), p.date, p.meal, { name: `${rec.name}${s !== 1 ? ` ×${s}` : ''}`, recipe_id: rec.id, kcal: Math.round(rec.macros.kcal * s), p: +(rec.macros.p * s).toFixed(1), c: +(rec.macros.c * s).toFixed(1), f: +(rec.macros.f * s).toFixed(1) });
    const xp = checkNutritionXp(db, uid(req), p.date);
    res.status(201).json({ entry, xp });
  }));

  return r;
}
