import { Router } from 'express';
import { z } from 'zod';
import { parse, h, HttpError, DATE_RE } from '../http.js';
import { tx } from '../db.js';
import { awardXp, evaluateBadges, getProfile } from '../services.js';
import { EXERCISE_MAP } from '../../shared/exercises.js';
import { PROGRAM_MAP } from '../../shared/programs.js';
import { suggestProgression, epley1RM, isoDate, addDays, XP } from '../../shared/logic.js';

const planItem = z.object({
  id: z.string().refine((id) => EXERCISE_MAP[id], 'Unknown exercise'),
  sets: z.coerce.number().int().min(1).max(10),
  reps: z.tuple([z.coerce.number().int().min(1).max(100), z.coerce.number().int().min(1).max(100)]).refine(([a, b]) => a <= b, 'Rep range min must be ≤ max'),
  rest: z.coerce.number().int().min(0).max(600).default(90),
  technique: z.string().max(30).optional(),
  group: z.string().max(5).optional(),
});
const planSchema = z.array(planItem).min(1, 'Add at least one exercise').max(20);
const date = z.string().regex(DATE_RE, 'Invalid date');

export default function workoutRoutes(db) {
  const r = Router();
  const uid = (req) => req.user.id;
  const own = (table, id, userId) => {
    const row = db.prepare(`SELECT * FROM ${table} WHERE id = ? AND user_id = ?`).get(id, userId);
    if (!row) throw new HttpError(404, 'Not found');
    return row;
  };

  // ------------------------------------------------ Templates (custom workouts)
  r.get('/templates', (req, res) => {
    res.json(db.prepare('SELECT * FROM templates WHERE user_id = ? ORDER BY id DESC').all(uid(req)).map((t) => ({ ...t, exercises: JSON.parse(t.exercises) })));
  });
  r.post('/templates', h((req, res) => {
    const body = parse(z.object({ name: z.string().trim().min(1, 'Name is required').max(60), exercises: planSchema, source: z.enum(['custom', 'ai']).default('custom') }), req.body);
    const { lastInsertRowid } = db.prepare('INSERT INTO templates (user_id, name, exercises, source) VALUES (?, ?, ?, ?)').run(uid(req), body.name, JSON.stringify(body.exercises), body.source);
    res.status(201).json({ id: Number(lastInsertRowid), ...body });
  }));
  r.put('/templates/:id', h((req, res) => {
    own('templates', req.params.id, uid(req));
    const body = parse(z.object({ name: z.string().trim().min(1).max(60), exercises: planSchema }), req.body);
    db.prepare('UPDATE templates SET name = ?, exercises = ? WHERE id = ?').run(body.name, JSON.stringify(body.exercises), req.params.id);
    res.json({ id: Number(req.params.id), ...body });
  }));
  r.delete('/templates/:id', h((req, res) => {
    own('templates', req.params.id, uid(req));
    db.prepare('DELETE FROM templates WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  }));

  // ------------------------------------------------ Planned / schedule
  r.get('/planned', h((req, res) => {
    const q = parse(z.object({ from: date, to: date }), req.query);
    const rows = db.prepare('SELECT * FROM planned WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date, id').all(uid(req), q.from, q.to);
    res.json(rows.map((p) => ({ ...p, exercises: JSON.parse(p.exercises) })));
  }));
  r.post('/planned', h((req, res) => {
    const body = parse(z.object({ date, name: z.string().trim().min(1).max(60), exercises: planSchema }), req.body);
    const { lastInsertRowid } = db.prepare('INSERT INTO planned (user_id, date, name, exercises) VALUES (?, ?, ?, ?)').run(uid(req), body.date, body.name, JSON.stringify(body.exercises));
    res.status(201).json({ id: Number(lastInsertRowid), ...body });
  }));
  r.put('/planned/:id', h((req, res) => {
    own('planned', req.params.id, uid(req));
    const body = parse(z.object({ date }), req.body);
    db.prepare('UPDATE planned SET date = ? WHERE id = ?').run(body.date, req.params.id);
    res.json({ ok: true });
  }));
  r.delete('/planned/:id', h((req, res) => {
    own('planned', req.params.id, uid(req));
    db.prepare('DELETE FROM planned WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  }));

  // Schedule a built-in program or a saved AI plan onto the calendar.
  r.post('/planned/program', h((req, res) => {
    const body = parse(z.object({
      programId: z.string().optional(), templateIds: z.array(z.coerce.number().int()).optional(),
      startDate: date, weeks: z.coerce.number().int().min(1).max(12), weekdays: z.array(z.number().int().min(0).max(6)).optional(), replace: z.boolean().default(true),
    }), req.body);
    let days, weekdays, programId = null;
    if (body.programId) {
      const p = PROGRAM_MAP[body.programId];
      if (!p) throw new HttpError(400, 'Unknown program');
      days = p.days.map((d) => ({ name: d.name, exercises: d.exercises, key: d.key }));
      weekdays = body.weekdays?.length === p.days.length ? body.weekdays : p.schedule;
      programId = p.id;
    } else if (body.templateIds?.length) {
      days = body.templateIds.map((id) => { const t = own('templates', id, uid(req)); return { name: t.name, exercises: JSON.parse(t.exercises), key: `T${t.id}` }; });
      weekdays = body.weekdays?.length ? body.weekdays : [1, 3, 5, 2, 4, 6].slice(0, days.length).sort();
    } else throw new HttpError(400, 'Provide a programId or templateIds');
    // Programs with fewer days than training days per week (e.g. PPL ×2) cycle through days.
    const endDate = addDays(body.startDate, body.weeks * 7 - 1);
    let count = 0;
    tx(db, () => {
      if (body.replace) db.prepare('DELETE FROM planned WHERE user_id = ? AND date BETWEEN ? AND ? AND workout_id IS NULL').run(uid(req), body.startDate, endDate);
      const ins = db.prepare('INSERT INTO planned (user_id, date, name, exercises, program_id, day_key) VALUES (?, ?, ?, ?, ?, ?)');
      let idx = 0;
      for (let d = body.startDate; d <= endDate; d = addDays(d, 1)) {
        const wd = new Date(d + 'T12:00:00').getDay();
        if (!weekdays.includes(wd)) continue;
        const day = days[idx % days.length];
        ins.run(uid(req), d, day.name, JSON.stringify(day.exercises), programId, day.key);
        idx++; count++;
      }
      if (programId) db.prepare('UPDATE profiles SET active_program = ? WHERE user_id = ?').run(programId, uid(req));
    });
    res.status(201).json({ scheduled: count, from: body.startDate, to: endDate });
  }));

  // ------------------------------------------------ Workouts
  const lastSessionSets = (userId, exerciseId, excludeWorkoutId) => {
    const last = db.prepare(`SELECT w.id FROM workouts w JOIN sets s ON s.workout_id = w.id
      WHERE w.user_id = ? AND w.status = 'completed' AND s.exercise_id = ? AND w.id != ? ORDER BY w.completed_at DESC LIMIT 1`).get(userId, exerciseId, excludeWorkoutId || 0);
    if (!last) return [];
    return db.prepare('SELECT reps, weight FROM sets WHERE workout_id = ? AND exercise_id = ? ORDER BY set_index').all(last.id, exerciseId);
  };

  const fullWorkout = (w) => {
    const plan = JSON.parse(w.plan);
    const sets = db.prepare('SELECT * FROM sets WHERE workout_id = ? ORDER BY exercise_id, set_index').all(w.id);
    const exercises = plan.map((p) => {
      const previous = lastSessionSets(w.user_id, p.id, w.id);
      return { ...p, previous, suggestion: suggestProgression(p.id, previous, p.reps), sets: sets.filter((s) => s.exercise_id === p.id) };
    });
    return { ...w, plan, exercises };
  };

  r.get('/workouts/active', (req, res) => {
    const w = db.prepare(`SELECT * FROM workouts WHERE user_id = ? AND status = 'active' ORDER BY id DESC LIMIT 1`).get(uid(req));
    res.json(w ? fullWorkout(w) : null);
  });

  r.post('/workouts/start', h((req, res) => {
    const body = parse(z.object({
      plannedId: z.coerce.number().int().optional(), templateId: z.coerce.number().int().optional(),
      programId: z.string().optional(), dayKey: z.string().optional(),
      name: z.string().trim().min(1).max(60).optional(), exercises: planSchema.optional(),
    }), req.body);
    const active = db.prepare(`SELECT * FROM workouts WHERE user_id = ? AND status = 'active'`).get(uid(req));
    if (active) throw new HttpError(409, 'You already have a workout in progress. Finish or discard it first.', { activeId: active.id });
    let name, plan, plannedId = null;
    if (body.plannedId) {
      const p = own('planned', body.plannedId, uid(req));
      name = p.name; plan = JSON.parse(p.exercises); plannedId = p.id;
    } else if (body.templateId) {
      const t = own('templates', body.templateId, uid(req));
      name = t.name; plan = JSON.parse(t.exercises);
    } else if (body.programId) {
      const p = PROGRAM_MAP[body.programId];
      const d = p?.days.find((x) => x.key === body.dayKey);
      if (!d) throw new HttpError(400, 'Unknown program day');
      name = d.name; plan = d.exercises;
    } else if (body.exercises) {
      name = body.name || 'Quick Workout'; plan = body.exercises;
    } else {
      name = body.name || 'Freestyle Workout'; plan = [];
    }
    const { lastInsertRowid } = db.prepare('INSERT INTO workouts (user_id, name, date, started_at, plan, planned_id) VALUES (?, ?, ?, ?, ?, ?)')
      .run(uid(req), name, isoDate(), Date.now(), JSON.stringify(plan), plannedId);
    res.status(201).json(fullWorkout(own('workouts', Number(lastInsertRowid), uid(req))));
  }));

  r.get('/workouts/:id', h((req, res) => res.json(fullWorkout(own('workouts', req.params.id, uid(req))))));

  r.put('/workouts/:id/plan', h((req, res) => {
    const w = own('workouts', req.params.id, uid(req));
    if (w.status !== 'active') throw new HttpError(400, 'Workout is not active');
    const body = parse(z.object({ plan: z.array(planItem).max(25) }), req.body);
    db.prepare('UPDATE workouts SET plan = ? WHERE id = ?').run(JSON.stringify(body.plan), w.id);
    res.json(fullWorkout(own('workouts', w.id, uid(req))));
  }));

  const setSchema = z.object({
    exercise_id: z.string().refine((id) => EXERCISE_MAP[id], 'Unknown exercise'),
    reps: z.coerce.number().int().min(1, 'Reps must be at least 1').max(200),
    weight: z.coerce.number().min(0, 'Weight cannot be negative').max(700, 'Weight looks too high'),
    rpe: z.coerce.number().min(1).max(10).nullable().optional(),
  });

  // A PR needs history from an earlier session (n); the bar to beat includes earlier sets of this session too.
  const bestE1RM = (userId, exerciseId, workoutId, excludeSetId = 0) => db.prepare(`SELECT MAX(CASE WHEN s.reps = 1 THEN s.weight ELSE s.weight * (1 + s.reps / 30.0) END) best,
    COALESCE(SUM(CASE WHEN s.workout_id != ? THEN 1 ELSE 0 END), 0) n
    FROM sets s JOIN workouts w ON w.id = s.workout_id WHERE s.user_id = ? AND s.exercise_id = ? AND s.id != ? AND w.status IN ('completed','active')`).get(workoutId, userId, exerciseId, excludeSetId);

  r.post('/workouts/:id/sets', h((req, res) => {
    const w = own('workouts', req.params.id, uid(req));
    if (w.status !== 'active') throw new HttpError(400, 'Workout is not active');
    const body = parse(setSchema, req.body);
    const prior = bestE1RM(uid(req), body.exercise_id, w.id);
    const e1 = epley1RM(body.weight, body.reps);
    const isPr = prior.n > 0 && body.weight > 0 && e1 > (prior.best || 0) + 0.01 ? 1 : 0;
    const idx = db.prepare('SELECT COALESCE(MAX(set_index), 0) + 1 n FROM sets WHERE workout_id = ? AND exercise_id = ?').get(w.id, body.exercise_id).n;
    const { lastInsertRowid } = db.prepare('INSERT INTO sets (workout_id, user_id, exercise_id, set_index, reps, weight, rpe, is_pr, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(w.id, uid(req), body.exercise_id, idx, body.reps, body.weight, body.rpe ?? null, isPr, Date.now());
    // Exercise added freestyle? Append to plan so it shows in the session.
    const plan = JSON.parse(w.plan);
    if (!plan.some((p) => p.id === body.exercise_id)) {
      const exd = EXERCISE_MAP[body.exercise_id];
      plan.push({ id: body.exercise_id, sets: 3, reps: exd.reps, rest: 90 });
      db.prepare('UPDATE workouts SET plan = ? WHERE id = ?').run(JSON.stringify(plan), w.id);
    }
    res.status(201).json({ set: db.prepare('SELECT * FROM sets WHERE id = ?').get(lastInsertRowid), isPr: !!isPr, e1rm: e1 });
  }));

  r.put('/workouts/:id/sets/:setId', h((req, res) => {
    const w = own('workouts', req.params.id, uid(req));
    if (w.status !== 'active') throw new HttpError(400, 'Only sets of an active workout can be edited');
    const s = db.prepare('SELECT * FROM sets WHERE id = ? AND workout_id = ?').get(req.params.setId, w.id);
    if (!s) throw new HttpError(404, 'Set not found');
    const body = parse(setSchema.omit({ exercise_id: true }), req.body);
    const prior = bestE1RM(uid(req), s.exercise_id, s.workout_id, s.id);
    const isPr = prior.n > 0 && body.weight > 0 && epley1RM(body.weight, body.reps) > (prior.best || 0) + 0.01 ? 1 : 0;
    db.prepare('UPDATE sets SET reps = ?, weight = ?, rpe = ?, is_pr = ? WHERE id = ?').run(body.reps, body.weight, body.rpe ?? null, isPr, s.id);
    res.json({ set: db.prepare('SELECT * FROM sets WHERE id = ?').get(s.id), isPr: !!isPr });
  }));

  r.delete('/workouts/:id/sets/:setId', h((req, res) => {
    const w = own('workouts', req.params.id, uid(req));
    if (w.status !== 'active') throw new HttpError(400, 'Only sets of an active workout can be deleted');
    db.prepare('DELETE FROM sets WHERE id = ? AND workout_id = ?').run(req.params.setId, w.id);
    res.json({ ok: true });
  }));

  r.post('/workouts/:id/finish', h((req, res) => {
    const w = own('workouts', req.params.id, uid(req));
    if (w.status !== 'active') throw new HttpError(400, 'Workout already finished');
    const { notes } = parse(z.object({ notes: z.string().max(1000).optional() }), req.body || {});
    const sets = db.prepare('SELECT * FROM sets WHERE workout_id = ?').all(w.id);
    if (!sets.length) throw new HttpError(400, 'Log at least one set before finishing, or discard the workout.');
    const volume = sets.reduce((a, s) => a + s.reps * s.weight, 0);
    const prs = sets.filter((s) => s.is_pr).length;
    const now = Date.now();
    const result = tx(db, () => {
      const xp = awardXp(db, uid(req), XP.workout + Math.min(60, sets.length) * XP.perSet + prs * XP.pr, 'workout', String(w.id));
      db.prepare(`UPDATE workouts SET status = 'completed', completed_at = ?, duration_sec = ?, volume = ?, notes = ?, xp = ?, date = ? WHERE id = ?`)
        .run(now, Math.round((now - w.started_at) / 1000), volume, notes || null, xp, isoDate(), w.id);
      if (w.planned_id) db.prepare('UPDATE planned SET workout_id = ? WHERE id = ? AND user_id = ?').run(w.id, w.planned_id, uid(req));
      return { xp, badges: evaluateBadges(db, uid(req)) };
    });
    res.json({ workout: fullWorkout(own('workouts', w.id, uid(req))), xp: result.xp, prs, volume: Math.round(volume), badges: result.badges });
  }));

  r.delete('/workouts/:id', h((req, res) => {
    const w = own('workouts', req.params.id, uid(req));
    tx(db, () => {
      if (w.xp) {
        db.prepare('UPDATE profiles SET xp = MAX(0, xp - ?) WHERE user_id = ?').run(w.xp, uid(req));
        db.prepare(`DELETE FROM xp_events WHERE user_id = ? AND reason = 'workout' AND ref = ?`).run(uid(req), String(w.id));
      }
      db.prepare('UPDATE planned SET workout_id = NULL WHERE workout_id = ?').run(w.id);
      db.prepare('DELETE FROM workouts WHERE id = ?').run(w.id);
    });
    res.json({ ok: true });
  }));

  r.get('/workouts', h((req, res) => {
    const q = parse(z.object({ limit: z.coerce.number().int().min(1).max(100).default(20), offset: z.coerce.number().int().min(0).default(0) }), req.query);
    const rows = db.prepare(`SELECT w.id, w.name, w.date, w.duration_sec, w.volume, w.xp, w.notes,
        (SELECT COUNT(*) FROM sets s WHERE s.workout_id = w.id) set_count,
        (SELECT COUNT(*) FROM sets s WHERE s.workout_id = w.id AND s.is_pr = 1) pr_count,
        (SELECT COUNT(DISTINCT exercise_id) FROM sets s WHERE s.workout_id = w.id) exercise_count
      FROM workouts w WHERE w.user_id = ? AND w.status = 'completed' ORDER BY w.completed_at DESC LIMIT ? OFFSET ?`).all(uid(req), q.limit, q.offset);
    const total = db.prepare(`SELECT COUNT(*) n FROM workouts WHERE user_id = ? AND status = 'completed'`).get(uid(req)).n;
    res.json({ items: rows, total });
  }));

  r.get('/prs', (req, res) => {
    const rows = db.prepare(`SELECT s.exercise_id, s.weight, s.reps, w.date,
        CASE WHEN s.reps = 1 THEN s.weight ELSE s.weight * (1 + s.reps / 30.0) END e1rm
      FROM sets s JOIN workouts w ON w.id = s.workout_id WHERE s.user_id = ? AND w.status = 'completed' AND s.weight > 0`).all(uid(req));
    const best = {};
    for (const s of rows) {
      const b = best[s.exercise_id] || (best[s.exercise_id] = { exercise_id: s.exercise_id, e1rm: 0, maxWeight: 0, maxReps: 0 });
      if (s.e1rm > b.e1rm) Object.assign(b, { e1rm: Math.round(s.e1rm * 10) / 10, weight: s.weight, reps: s.reps, date: s.date });
      b.maxWeight = Math.max(b.maxWeight, s.weight);
    }
    const bw = db.prepare(`SELECT s.exercise_id, MAX(s.reps) maxReps FROM sets s JOIN workouts w ON w.id = s.workout_id WHERE s.user_id = ? AND w.status='completed' AND s.weight = 0 GROUP BY s.exercise_id`).all(uid(req));
    for (const r2 of bw) if (!best[r2.exercise_id]) best[r2.exercise_id] = { exercise_id: r2.exercise_id, e1rm: 0, maxWeight: 0, maxReps: r2.maxReps };
    res.json(Object.values(best).sort((a, b) => b.e1rm - a.e1rm));
  });

  r.get('/exercise/:id/history', h((req, res) => {
    if (!EXERCISE_MAP[req.params.id]) throw new HttpError(404, 'Unknown exercise');
    const rows = db.prepare(`SELECT w.id, w.date, MAX(s.weight) top, SUM(s.reps * s.weight) volume, COUNT(*) sets,
        MAX(CASE WHEN s.reps = 1 THEN s.weight ELSE s.weight * (1 + s.reps / 30.0) END) e1rm, MAX(s.reps) maxReps
      FROM sets s JOIN workouts w ON w.id = s.workout_id WHERE s.user_id = ? AND s.exercise_id = ? AND w.status = 'completed'
      GROUP BY w.id ORDER BY w.completed_at`).all(uid(req), req.params.id);
    const last = lastSessionSets(uid(req), req.params.id);
    res.json({ sessions: rows.map((x) => ({ ...x, e1rm: Math.round(x.e1rm * 10) / 10, volume: Math.round(x.volume) })), suggestion: suggestProgression(req.params.id, last) });
  }));

  r.get('/calendar', h((req, res) => {
    const q = parse(z.object({ from: date, to: date }), req.query);
    const done = db.prepare(`SELECT id, name, date, volume, duration_sec FROM workouts WHERE user_id = ? AND status = 'completed' AND date BETWEEN ? AND ? ORDER BY date`).all(uid(req), q.from, q.to);
    const planned = db.prepare('SELECT id, name, date, workout_id, exercises FROM planned WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date').all(uid(req), q.from, q.to)
      .map((p) => ({ ...p, exercises: JSON.parse(p.exercises) }));
    res.json({ done, planned, profile: { days_per_week: getProfile(db, uid(req)).days_per_week } });
  }));

  return r;
}
