import { Router } from 'express';
import { z } from 'zod';
import { parse, h, HttpError } from '../http.js';
import { tx } from '../db.js';
import { awardXp, evaluateBadges, challengeState, getProfile, streaks, userStats, dayTotals } from '../services.js';
import { recommendations } from '../coach.js';
import { BADGES, levelFromXp, nutritionTargets, isoDate, addDays, weekStart, GOAL_MAP } from '../../shared/logic.js';
import { PROGRAM_MAP } from '../../shared/programs.js';

export default function gameRoutes(db) {
  const r = Router();
  const uid = (req) => req.user.id;

  r.get('/game', (req, res) => {
    const profile = getProfile(db, uid(req));
    const earned = Object.fromEntries(db.prepare('SELECT badge_id, earned_at FROM achievements WHERE user_id = ?').all(uid(req)).map((x) => [x.badge_id, x.earned_at]));
    res.json({
      level: levelFromXp(profile.xp), stats: userStats(db, uid(req)), streaks: streaks(db, uid(req)),
      badges: BADGES.map(({ test, ...b }) => ({ ...b, earned: !!earned[b.id], earned_at: earned[b.id] || null })),
      challenges: challengeState(db, uid(req)),
      xpLog: db.prepare('SELECT amount, reason, created_at FROM xp_events WHERE user_id = ? ORDER BY id DESC LIMIT 15').all(uid(req)),
    });
  });

  r.post('/challenges/claim', h((req, res) => {
    const body = parse(z.object({ id: z.string(), period: z.string() }), req.body);
    const state = challengeState(db, uid(req));
    const c = [...state.daily, ...state.weekly].find((x) => x.id === body.id && x.period === body.period);
    if (!c) throw new HttpError(404, 'Challenge not available');
    if (!c.complete) throw new HttpError(400, 'Challenge not completed yet');
    if (c.claimed) throw new HttpError(409, 'Already claimed');
    const out = tx(db, () => {
      db.prepare('INSERT INTO challenge_claims (user_id, challenge_id, period) VALUES (?, ?, ?)').run(uid(req), c.id, c.period);
      const xp = awardXp(db, uid(req), c.xp, 'challenge', `${c.id}@${c.period}`);
      return { xp, badges: evaluateBadges(db, uid(req)) };
    });
    res.json(out);
  }));

  r.get('/leaderboard', h((req, res) => {
    const { scope } = parse(z.object({ scope: z.enum(['week', 'all']).default('week') }), req.query);
    const rows = scope === 'all'
      ? db.prepare(`SELECT u.id, u.name, p.xp score, p.level, p.settings FROM users u JOIN profiles p ON p.user_id = u.id ORDER BY p.xp DESC LIMIT 200`).all()
      : db.prepare(`SELECT u.id, u.name, COALESCE(SUM(x.amount),0) score, p.level, p.settings FROM users u JOIN profiles p ON p.user_id = u.id
          LEFT JOIN xp_events x ON x.user_id = u.id AND date(x.created_at) >= ? GROUP BY u.id ORDER BY score DESC LIMIT 200`).all(weekStart(isoDate()));
    const visible = rows.filter((x) => { try { return x.id === uid(req) || JSON.parse(x.settings || '{}').leaderboard !== false; } catch { return true; } });
    const list = visible.map((x, i) => ({ rank: i + 1, name: x.id === uid(req) ? `${x.name} (you)` : x.name.split(' ')[0] + (x.name.includes(' ') ? ` ${x.name.split(' ').pop()[0]}.` : ''), score: x.score, level: x.level, me: x.id === uid(req) }));
    res.json({ scope, items: list.slice(0, 50), me: list.find((x) => x.me) || null });
  }));

  // One call powering the main dashboard.
  r.get('/dashboard', (req, res) => {
    const id = uid(req);
    const profile = getProfile(db, id);
    const today = isoDate();
    const targets = nutritionTargets(profile);
    const totals = dayTotals(db, id, today);
    const ws = weekStart(today);
    const weekPlanned = db.prepare('SELECT id, date, name, workout_id, exercises FROM planned WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date').all(id, ws, addDays(ws, 6))
      .map((p) => ({ ...p, exercises: JSON.parse(p.exercises).length }));
    const weekDone = db.prepare(`SELECT id, date, name, volume FROM workouts WHERE user_id = ? AND status='completed' AND date BETWEEN ? AND ?`).all(id, ws, addDays(ws, 6));
    const todayPlanned = db.prepare('SELECT * FROM planned WHERE user_id = ? AND date = ? ORDER BY workout_id IS NOT NULL, id LIMIT 1').get(id, today);
    const active = db.prepare(`SELECT id, name, started_at FROM workouts WHERE user_id = ? AND status='active'`).get(id);
    const weights = db.prepare('SELECT date, weight FROM body_logs WHERE user_id = ? AND weight IS NOT NULL ORDER BY date DESC LIMIT 30').all(id).reverse();
    const volumeSeries = db.prepare(`SELECT date, SUM(volume) volume FROM workouts WHERE user_id = ? AND status='completed' AND date >= ? GROUP BY date ORDER BY date`).all(id, addDays(today, -27));
    const checkin = db.prepare('SELECT score FROM checkins WHERE user_id = ? AND date = ?').get(id, today);

    // Goal completion: progress from start weight to target weight when set, else consistency-based.
    let goalPct = null, goalLabel = GOAL_MAP[profile.goal]?.name || 'Goal';
    const firstW = db.prepare('SELECT weight FROM body_logs WHERE user_id = ? AND weight IS NOT NULL ORDER BY date LIMIT 1').get(id)?.weight;
    if (profile.target_weight_kg && firstW && profile.weight_kg && firstW !== profile.target_weight_kg) {
      goalPct = Math.max(0, Math.min(100, Math.round(((firstW - profile.weight_kg) / (firstW - profile.target_weight_kg)) * 100)));
      goalLabel += ` · ${profile.target_weight_kg} kg target`;
    } else {
      const last28 = db.prepare(`SELECT COUNT(*) n FROM workouts WHERE user_id = ? AND status='completed' AND date >= ?`).get(id, addDays(today, -27)).n;
      goalPct = Math.min(100, Math.round((last28 / (profile.days_per_week * 4)) * 100));
      goalLabel += ' · 4-week consistency';
    }
    res.json({
      user: req.user, profile, level: levelFromXp(profile.xp), targets, totals, streaks: streaks(db, id),
      today: todayPlanned ? { ...todayPlanned, exercises: JSON.parse(todayPlanned.exercises) } : null,
      active, week: { start: ws, planned: weekPlanned, done: weekDone }, weights, volumeSeries,
      readiness: checkin?.score ?? null, goal: { pct: goalPct, label: goalLabel },
      program: profile.active_program ? PROGRAM_MAP[profile.active_program]?.name || null : null,
      recommendations: recommendations(db, id), challenges: challengeState(db, id).daily,
    });
  });

  return r;
}
