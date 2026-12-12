import { Router } from 'express';
import express from 'express';
import { z } from 'zod';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { parse, h, HttpError, DATE_RE } from '../http.js';
import { awardXp, evaluateBadges, getProfile, streaks } from '../services.js';
import { LESSON_MAP } from '../../shared/education.js';
import { EXERCISE_MAP } from '../../shared/exercises.js';
import { readinessScore, readinessAdvice, isoDate, addDays, nutritionTargets, XP } from '../../shared/logic.js';

const date = z.string().regex(DATE_RE, 'Invalid date');
const measure = (min, max) => z.coerce.number().min(min).max(max).nullable().optional();

function sniffImage(buf) {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: 'image/png', ext: 'png' };
  if (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return { mime: 'image/webp', ext: 'webp' };
  return null;
}

export default function progressRoutes(db, { uploadDir }) {
  const r = Router();
  const uid = (req) => req.user.id;

  // ------------------------------------------------ Body logs
  r.get('/body', (req, res) => {
    res.json(db.prepare('SELECT * FROM body_logs WHERE user_id = ? ORDER BY date, id').all(uid(req)));
  });

  r.post('/body', h((req, res) => {
    const body = parse(z.object({
      date: date.default(isoDate()), weight: measure(30, 300), body_fat: measure(3, 60),
      chest: measure(50, 200), waist: measure(40, 200), arms: measure(15, 70), thighs: measure(30, 120), hips: measure(50, 200),
    }).refine((x) => ['weight', 'body_fat', 'chest', 'waist', 'arms', 'thighs', 'hips'].some((k) => x[k] != null), 'Enter at least one measurement'), req.body);
    const existing = db.prepare('SELECT id FROM body_logs WHERE user_id = ? AND date = ?').get(uid(req), body.date);
    const cols = ['weight', 'body_fat', 'chest', 'waist', 'arms', 'thighs', 'hips'];
    if (existing) {
      const set = cols.filter((c) => body[c] != null);
      db.prepare(`UPDATE body_logs SET ${set.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`).run(...set.map((c) => body[c]), existing.id);
    } else {
      db.prepare(`INSERT INTO body_logs (user_id, date, ${cols.join(', ')}) VALUES (?, ?, ${cols.map(() => '?').join(', ')})`).run(uid(req), body.date, ...cols.map((c) => body[c] ?? null));
    }
    // Keep profile weight in sync with the most recent weigh-in (drives nutrition targets).
    const latest = db.prepare('SELECT weight FROM body_logs WHERE user_id = ? AND weight IS NOT NULL ORDER BY date DESC, id DESC LIMIT 1').get(uid(req));
    if (latest) db.prepare('UPDATE profiles SET weight_kg = ? WHERE user_id = ?').run(latest.weight, uid(req));
    const xp = awardXp(db, uid(req), XP.bodylog, 'bodylog', body.date);
    res.status(201).json({ ok: true, xp, badges: evaluateBadges(db, uid(req)) });
  }));

  r.delete('/body/:id', h((req, res) => {
    db.prepare('DELETE FROM body_logs WHERE id = ? AND user_id = ?').run(req.params.id, uid(req));
    res.json({ ok: true });
  }));

  // ------------------------------------------------ Photos
  r.get('/photos', (req, res) => {
    res.json(db.prepare('SELECT id, date, pose, note, weight FROM photos WHERE user_id = ? ORDER BY date DESC, id DESC').all(uid(req)));
  });

  r.post('/photos', express.json({ limit: '8mb' }), h((req, res) => {
    const body = parse(z.object({
      date: date.default(isoDate()), pose: z.enum(['front', 'side', 'back', 'other']), note: z.string().max(200).optional(),
      data: z.string().min(100, 'Image is required').max(8_000_000, 'Image is too large (max ~5 MB)'),
    }), req.body);
    const b64 = body.data.replace(/^data:image\/[a-z]+;base64,/, '');
    const buf = Buffer.from(b64, 'base64');
    if (buf.length > 6 * 1024 * 1024) throw new HttpError(413, 'Image is too large (max 6 MB).');
    const kind = sniffImage(buf);
    if (!kind) throw new HttpError(400, 'Only JPEG, PNG or WebP images are allowed.');
    const dir = path.join(uploadDir, String(uid(req)));
    fs.mkdirSync(dir, { recursive: true });
    const file = `${crypto.randomBytes(12).toString('hex')}.${kind.ext}`;
    fs.writeFileSync(path.join(dir, file), buf);
    const w = db.prepare('SELECT weight FROM body_logs WHERE user_id = ? AND weight IS NOT NULL AND date <= ? ORDER BY date DESC LIMIT 1').get(uid(req), body.date);
    const { lastInsertRowid } = db.prepare('INSERT INTO photos (user_id, date, pose, mime, file, note, weight) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(uid(req), body.date, body.pose, kind.mime, file, body.note || null, w?.weight ?? null);
    const xp = awardXp(db, uid(req), XP.photo, 'photo', body.date);
    res.status(201).json({ id: Number(lastInsertRowid), xp, badges: evaluateBadges(db, uid(req)) });
  }));

  r.get('/photos/:id/file', h((req, res) => {
    const p = db.prepare('SELECT * FROM photos WHERE id = ? AND user_id = ?').get(req.params.id, uid(req));
    if (!p) throw new HttpError(404, 'Photo not found');
    res.set('Cache-Control', 'private, max-age=86400');
    res.type(p.mime).sendFile(path.join(uploadDir, String(uid(req)), path.basename(p.file)));
  }));

  r.delete('/photos/:id', h((req, res) => {
    const p = db.prepare('SELECT * FROM photos WHERE id = ? AND user_id = ?').get(req.params.id, uid(req));
    if (!p) throw new HttpError(404, 'Photo not found');
    fs.rmSync(path.join(uploadDir, String(uid(req)), path.basename(p.file)), { force: true });
    db.prepare('DELETE FROM photos WHERE id = ?').run(p.id);
    res.json({ ok: true });
  }));

  // ------------------------------------------------ Readiness check-ins
  r.get('/checkins', (req, res) => {
    const rows = db.prepare('SELECT * FROM checkins WHERE user_id = ? ORDER BY date DESC LIMIT 30').all(uid(req));
    const today = rows.find((x) => x.date === isoDate());
    res.json({ items: rows, today: today || null, advice: readinessAdvice(today?.score) });
  });

  r.post('/checkins', h((req, res) => {
    const body = parse(z.object({
      date: date.default(isoDate()), sleep_hours: z.coerce.number().min(0).max(16),
      sleep_quality: z.coerce.number().int().min(1).max(5), soreness: z.coerce.number().int().min(1).max(5),
      energy: z.coerce.number().int().min(1).max(5), stress: z.coerce.number().int().min(1).max(5),
    }), req.body);
    const score = readinessScore(body);
    db.prepare(`INSERT INTO checkins (user_id, date, sleep_hours, sleep_quality, soreness, energy, stress, score) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, date) DO UPDATE SET sleep_hours=excluded.sleep_hours, sleep_quality=excluded.sleep_quality, soreness=excluded.soreness, energy=excluded.energy, stress=excluded.stress, score=excluded.score`)
      .run(uid(req), body.date, body.sleep_hours, body.sleep_quality, body.soreness, body.energy, body.stress, score);
    const xp = awardXp(db, uid(req), XP.checkin, 'checkin', body.date);
    res.status(201).json({ score, advice: readinessAdvice(score), xp, badges: evaluateBadges(db, uid(req)) });
  }));

  // ------------------------------------------------ Lessons
  r.get('/lessons', (req, res) => {
    res.json(db.prepare('SELECT lesson_id, done_at FROM lessons_done WHERE user_id = ?').all(uid(req)));
  });
  r.post('/lessons/:id', h((req, res) => {
    if (!LESSON_MAP[req.params.id]) throw new HttpError(404, 'Lesson not found');
    db.prepare('INSERT OR IGNORE INTO lessons_done (user_id, lesson_id) VALUES (?, ?)').run(uid(req), req.params.id);
    const xp = awardXp(db, uid(req), XP.lesson, 'lesson', req.params.id);
    res.json({ ok: true, xp, badges: evaluateBadges(db, uid(req)) });
  }));

  // ------------------------------------------------ Analytics & reports
  r.get('/analytics', h((req, res) => {
    const { days } = parse(z.object({ days: z.coerce.number().int().min(7).max(365).default(56) }), req.query);
    const from = addDays(isoDate(), -days + 1);
    const workouts = db.prepare(`SELECT id, date, volume, duration_sec FROM workouts WHERE user_id = ? AND status='completed' AND date >= ? ORDER BY date`).all(uid(req), from);
    const sets = db.prepare(`SELECT s.exercise_id, s.reps, s.weight, s.rpe, w.date FROM sets s JOIN workouts w ON w.id = s.workout_id WHERE s.user_id = ? AND w.status='completed' AND w.date >= ?`).all(uid(req), from);
    // Weekly hard sets per muscle (primary = 1 set, secondary = 0.5 set).
    const muscleSets = {};
    const weeks = days / 7;
    for (const s of sets) {
      const ex = EXERCISE_MAP[s.exercise_id];
      if (!ex) continue;
      muscleSets[ex.primary] = (muscleSets[ex.primary] || 0) + 1;
      for (const m of ex.secondary) muscleSets[m] = (muscleSets[m] || 0) + 0.5;
    }
    for (const k in muscleSets) muscleSets[k] = Math.round((muscleSets[k] / weeks) * 10) / 10;
    // Weekly volume & frequency series.
    const weekly = {};
    for (const w of workouts) {
      const d = new Date(w.date + 'T12:00:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
      const k = isoDate(d);
      weekly[k] = weekly[k] || { week: k, workouts: 0, volume: 0, minutes: 0 };
      weekly[k].workouts++; weekly[k].volume += w.volume; weekly[k].minutes += Math.round((w.duration_sec || 0) / 60);
    }
    const rpeSets = sets.filter((s) => s.rpe);
    const ckn = db.prepare('SELECT date, score FROM checkins WHERE user_id = ? AND date >= ? ORDER BY date').all(uid(req), from);
    res.json({
      muscleSets, weekly: Object.values(weekly).map((x) => ({ ...x, volume: Math.round(x.volume) })),
      avgRpe: rpeSets.length ? Math.round((rpeSets.reduce((a, s) => a + s.rpe, 0) / rpeSets.length) * 10) / 10 : null,
      readiness: ckn, streaks: streaks(db, uid(req)),
    });
  }));

  r.get('/report', h((req, res) => {
    const { period } = parse(z.object({ period: z.enum(['week', 'month']).default('week') }), req.query);
    const len = period === 'week' ? 7 : 30;
    const to = isoDate();
    const from = addDays(to, -len + 1);
    const prevFrom = addDays(from, -len);
    const profile = getProfile(db, uid(req));
    const targets = nutritionTargets(profile);
    const agg = (a, b) => db.prepare(`SELECT COUNT(*) n, COALESCE(SUM(volume),0) v, COALESCE(AVG(duration_sec),0) d FROM workouts WHERE user_id = ? AND status='completed' AND date BETWEEN ? AND ?`).get(uid(req), a, b);
    const cur = agg(from, to);
    const prev = agg(prevFrom, addDays(from, -1));
    const setInfo = db.prepare(`SELECT COUNT(*) n, COALESCE(SUM(s.is_pr),0) prs FROM sets s JOIN workouts w ON w.id = s.workout_id WHERE s.user_id = ? AND w.status='completed' AND w.date BETWEEN ? AND ?`).get(uid(req), from, to);
    const prList = db.prepare(`SELECT s.exercise_id, s.weight, s.reps, w.date FROM sets s JOIN workouts w ON w.id = s.workout_id WHERE s.user_id = ? AND s.is_pr = 1 AND w.status='completed' AND w.date BETWEEN ? AND ? ORDER BY w.date DESC LIMIT 10`).all(uid(req), from, to);
    const food = db.prepare('SELECT date, SUM(kcal) kcal, SUM(p) p FROM food_logs WHERE user_id = ? AND date BETWEEN ? AND ? GROUP BY date').all(uid(req), from, to);
    const weights = db.prepare('SELECT date, weight FROM body_logs WHERE user_id = ? AND weight IS NOT NULL AND date BETWEEN ? AND ? ORDER BY date').all(uid(req), prevFrom, to);
    const curW = weights.filter((w) => w.date >= from);
    const planned = db.prepare('SELECT COUNT(*) n, SUM(CASE WHEN workout_id IS NOT NULL THEN 1 ELSE 0 END) done FROM planned WHERE user_id = ? AND date BETWEEN ? AND ?').get(uid(req), from, to);
    const targetSessions = Math.round((profile.days_per_week || 3) * (len / 7));
    const consistency = Math.min(100, Math.round((cur.n / Math.max(1, planned.n || targetSessions)) * 100));
    const avgKcal = food.length ? Math.round(food.reduce((a, x) => a + x.kcal, 0) / food.length) : null;
    const avgP = food.length ? Math.round(food.reduce((a, x) => a + x.p, 0) / food.length) : null;
    const weightChange = curW.length >= 2 ? Math.round((curW[curW.length - 1].weight - curW[0].weight) * 10) / 10 : null;

    const highlights = [];
    if (cur.n === 0) highlights.push('No workouts logged in this period — schedule your next session in the planner.');
    else highlights.push(`You completed ${cur.n} workout${cur.n > 1 ? 's' : ''} (${consistency}% consistency).`);
    if (prev.n && cur.v > prev.v) highlights.push(`Training volume up ${Math.round(((cur.v - prev.v) / prev.v) * 100)}% vs the previous ${period}.`);
    if (setInfo.prs) highlights.push(`${setInfo.prs} new personal record${setInfo.prs > 1 ? 's' : ''}! 🏆`);
    if (targets && avgP != null) highlights.push(avgP >= targets.protein * 0.9 ? `Protein on point: averaging ${avgP} g/day.` : `Protein averaged ${avgP} g/day — target is ${targets.protein} g. Add a protein source to each meal.`);
    if (weightChange != null) {
      const pct = Math.abs(weightChange) / (curW[0].weight) * 100 / (len / 7);
      if (profile.goal === 'fat_loss' && pct > 1.2 && weightChange < 0) highlights.push('Weight is dropping faster than ~1%/week — consider eating a little more to protect muscle.');
      else highlights.push(`Body weight ${weightChange > 0 ? '+' : ''}${weightChange} kg this ${period}.`);
    }
    res.json({
      period, from, to,
      workouts: cur.n, prevWorkouts: prev.n, volume: Math.round(cur.v), prevVolume: Math.round(prev.v), avgMinutes: Math.round(cur.d / 60),
      sets: setInfo.n, prs: setInfo.prs, prList, consistency, plannedSessions: planned.n || targetSessions,
      nutrition: { daysLogged: food.length, avgKcal, avgProtein: avgP, targets }, weightChange, highlights,
    });
  }));

  return r;
}
