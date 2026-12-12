import { Router } from 'express';
import { z } from 'zod';
import { parse, h } from '../http.js';
import { getProfile, DEFAULT_SETTINGS } from '../services.js';
import { nutritionTargets, GOALS, ACTIVITY, ALLERGENS, levelFromXp } from '../../shared/logic.js';
import { EQUIPMENT } from '../../shared/exercises.js';
import { LEVELS, PROGRAM_MAP } from '../../shared/programs.js';

const thisYear = new Date().getFullYear();
const profileSchema = z.object({
  sex: z.enum(['male', 'female']),
  birth_year: z.coerce.number().int().min(thisYear - 100, 'Enter a valid birth year').max(thisYear - 13, 'You must be at least 13 years old'),
  height_cm: z.coerce.number().min(120, 'Height must be between 120 and 230 cm').max(230, 'Height must be between 120 and 230 cm'),
  weight_kg: z.coerce.number().min(30, 'Weight must be between 30 and 300 kg').max(300, 'Weight must be between 30 and 300 kg'),
  target_weight_kg: z.coerce.number().min(30).max(300).nullable().optional(),
  level: z.enum(LEVELS.map((l) => l.id)),
  goal: z.enum(GOALS.map((g) => g.id)),
  activity: z.enum(ACTIVITY.map((a) => a.id)),
  diet: z.enum(['none', 'v', 'vg', 'gf', 'df']),
  allergens: z.array(z.enum(ALLERGENS)).max(ALLERGENS.length),
  days_per_week: z.coerce.number().int().min(2).max(6),
  equipment: z.array(z.enum(EQUIPMENT)).min(1, 'Select at least one equipment type'),
  injuries: z.array(z.enum(['lower_back', 'shoulder', 'knee', 'elbow', 'wrist'])).max(5),
  units: z.enum(['metric', 'imperial']).optional(),
}).partial();

const settingsSchema = z.object({
  notifications: z.object({
    workoutReminder: z.boolean(), reminderTime: z.string().regex(/^\d{2}:\d{2}$/), restTimerSound: z.boolean(),
    restTimerNotify: z.boolean(), weeklyReport: z.boolean(), achievements: z.boolean(),
  }).partial().optional(),
  leaderboard: z.boolean().optional(),
  defaultRest: z.coerce.number().int().min(15).max(600).optional(),
  weightUnit: z.enum(['kg', 'lb']).optional(),
});

export default function profileRoutes(db) {
  const r = Router();

  r.get('/', (req, res) => {
    const profile = getProfile(db, req.user.id);
    res.json({ profile, targets: nutritionTargets(profile), level: levelFromXp(profile.xp) });
  });

  r.put('/', h((req, res) => {
    const body = parse(profileSchema, req.body);
    const cols = Object.keys(body);
    if (cols.length) {
      const vals = cols.map((k) => (Array.isArray(body[k]) ? JSON.stringify(body[k]) : body[k]));
      db.prepare(`UPDATE profiles SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE user_id = ?`).run(...vals, req.user.id);
    }
    const p = getProfile(db, req.user.id);
    if (!p.onboarded && p.sex && p.birth_year && p.height_cm && p.weight_kg && p.level && p.goal) {
      db.prepare('UPDATE profiles SET onboarded = 1 WHERE user_id = ?').run(req.user.id);
    }
    const profile = getProfile(db, req.user.id);
    res.json({ profile, targets: nutritionTargets(profile) });
  }));

  r.put('/settings', h((req, res) => {
    const body = parse(settingsSchema, req.body);
    const cur = getProfile(db, req.user.id).settings;
    const next = { ...DEFAULT_SETTINGS, ...cur, ...body, notifications: { ...cur.notifications, ...(body.notifications || {}) } };
    db.prepare('UPDATE profiles SET settings = ? WHERE user_id = ?').run(JSON.stringify(next), req.user.id);
    res.json({ settings: next });
  }));

  r.put('/name', h((req, res) => {
    const { name } = parse(z.object({ name: z.string().trim().min(2).max(60) }), req.body);
    db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, req.user.id);
    res.json({ name });
  }));

  r.put('/program', h((req, res) => {
    const { programId } = parse(z.object({ programId: z.string().nullable() }), req.body);
    if (programId && !PROGRAM_MAP[programId] && !programId.startsWith('template:')) return res.status(400).json({ error: 'Unknown program' });
    db.prepare('UPDATE profiles SET active_program = ? WHERE user_id = ?').run(programId, req.user.id);
    res.json({ active_program: programId });
  }));

  // Export all of the user's data as JSON.
  r.get('/export', (req, res) => {
    const id = req.user.id;
    const all = (t) => db.prepare(`SELECT * FROM ${t} WHERE user_id = ?`).all(id);
    res.set('Content-Disposition', 'attachment; filename="alpha-muscles-export.json"');
    res.json({
      exported_at: new Date().toISOString(), user: req.user, profile: getProfile(db, id),
      workouts: all('workouts'), sets: all('sets'), body_logs: all('body_logs'), food_logs: all('food_logs'), water_logs: all('water_logs'),
      checkins: all('checkins'), templates: all('templates'), planned: all('planned'), achievements: all('achievements'), xp_events: all('xp_events'),
    });
  });

  return r;
}
