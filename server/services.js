// Domain services shared across routes.
import { BADGES, levelFromXp, nutritionTargets, isoDate, addDays, weekStart, challengesForDay, challengesForWeek, XP } from '../shared/logic.js';

const JSON_FIELDS = ['allergens', 'equipment', 'injuries', 'settings'];
export const DEFAULT_SETTINGS = {
  notifications: { workoutReminder: true, reminderTime: '18:00', restTimerSound: true, restTimerNotify: true, weeklyReport: true, achievements: true },
  leaderboard: true, theme: 'dark', defaultRest: 90, weightUnit: 'kg',
};

export function getProfile(db, userId) {
  const row = db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(userId);
  if (!row) return null;
  const p = { ...row };
  for (const k of JSON_FIELDS) { try { p[k] = JSON.parse(p[k] || (k === 'settings' ? '{}' : '[]')); } catch { p[k] = k === 'settings' ? {} : []; } }
  p.settings = { ...DEFAULT_SETTINGS, ...p.settings, notifications: { ...DEFAULT_SETTINGS.notifications, ...(p.settings.notifications || {}) } };
  p.onboarded = !!p.onboarded;
  return p;
}

export function awardXp(db, userId, amount, reason, ref = null) {
  if (!amount) return 0;
  try {
    db.prepare('INSERT INTO xp_events (user_id, amount, reason, ref) VALUES (?, ?, ?, ?)').run(userId, amount, reason, ref);
  } catch (e) {
    if (String(e.message).includes('UNIQUE')) return 0; // already awarded for this ref
    throw e;
  }
  db.prepare('UPDATE profiles SET xp = xp + ? WHERE user_id = ?').run(amount, userId);
  return amount;
}

export function dayTotals(db, userId, date) {
  const t = db.prepare('SELECT COALESCE(SUM(kcal),0) kcal, COALESCE(SUM(p),0) p, COALESCE(SUM(c),0) c, COALESCE(SUM(f),0) f, COUNT(*) n FROM food_logs WHERE user_id = ? AND date = ?').get(userId, date);
  const w = db.prepare('SELECT ml FROM water_logs WHERE user_id = ? AND date = ?').get(userId, date);
  return { kcal: Math.round(t.kcal), p: Math.round(t.p), c: Math.round(t.c), f: Math.round(t.f), entries: t.n, water: w?.ml || 0 };
}

// Activity days: any completed workout, food log, check-in or body log.
function activityDates(db, userId) {
  const rows = db.prepare(`
    SELECT date FROM workouts WHERE user_id = ? AND status = 'completed'
    UNION SELECT date FROM food_logs WHERE user_id = ?
    UNION SELECT date FROM checkins WHERE user_id = ?
    UNION SELECT date FROM body_logs WHERE user_id = ?`).all(userId, userId, userId, userId);
  return new Set(rows.map((r) => r.date));
}

export function streaks(db, userId, today = isoDate()) {
  const days = activityDates(db, userId);
  let current = 0;
  let d = days.has(today) ? today : addDays(today, -1); // today not done yet keeps yesterday's streak alive
  while (days.has(d)) { current++; d = addDays(d, -1); }
  const sorted = [...days].sort();
  let best = 0, run = 0, prev = null;
  for (const x of sorted) { run = prev && addDays(prev, 1) === x ? run + 1 : 1; best = Math.max(best, run); prev = x; }

  // Weekly training streak: consecutive weeks meeting days_per_week target.
  const target = db.prepare('SELECT days_per_week FROM profiles WHERE user_id = ?').get(userId)?.days_per_week || 3;
  const wk = db.prepare(`SELECT date FROM workouts WHERE user_id = ? AND status = 'completed'`).all(userId);
  const perWeek = {};
  for (const r of wk) { const k = weekStart(r.date); perWeek[k] = (perWeek[k] || 0) + 1; }
  let weekStreak = 0;
  let w = weekStart(today);
  if ((perWeek[w] || 0) < target) w = addDays(w, -7); // current week still in progress
  while ((perWeek[w] || 0) >= target) { weekStreak++; w = addDays(w, -7); }
  let bestWeek = 0, wr = 0, pw = null;
  for (const k of Object.keys(perWeek).sort()) {
    if (perWeek[k] >= target) { wr = pw && addDays(pw, 7) === k ? wr + 1 : 1; bestWeek = Math.max(bestWeek, wr); pw = k; } else { wr = 0; pw = null; }
  }
  return { current, best: Math.max(best, current), weekStreak, bestWeek: Math.max(bestWeek, weekStreak), weeklyTarget: target, thisWeek: perWeek[weekStart(today)] || 0 };
}

export function userStats(db, userId) {
  const one = (sql, ...a) => db.prepare(sql).get(userId, ...a);
  const profile = getProfile(db, userId);
  const targets = nutritionTargets(profile);
  const st = streaks(db, userId);
  const foodDayRows = db.prepare('SELECT date, SUM(p) p FROM food_logs WHERE user_id = ? GROUP BY date').all(userId);
  const waterRows = db.prepare('SELECT ml FROM water_logs WHERE user_id = ?').all(userId);
  return {
    workouts: one(`SELECT COUNT(*) n FROM workouts WHERE user_id = ? AND status = 'completed'`).n,
    prs: one('SELECT COUNT(*) n FROM sets WHERE user_id = ? AND is_pr = 1').n,
    volume: Math.round(one(`SELECT COALESCE(SUM(volume),0) v FROM workouts WHERE user_id = ? AND status = 'completed'`).v),
    foodDays: foodDayRows.length,
    waterDays: targets ? waterRows.filter((r) => r.ml >= targets.water).length : 0,
    lessons: one('SELECT COUNT(*) n FROM lessons_done WHERE user_id = ?').n,
    bodyLogs: one('SELECT COUNT(*) n FROM body_logs WHERE user_id = ?').n,
    photos: one('SELECT COUNT(*) n FROM photos WHERE user_id = ?').n,
    challenges: one('SELECT COUNT(*) n FROM challenge_claims WHERE user_id = ?').n,
    bestStreak: st.best, bestWeekStreak: st.bestWeek,
    level: levelFromXp(profile?.xp || 0).level,
  };
}

// Returns newly earned badges.
export function evaluateBadges(db, userId) {
  const stats = userStats(db, userId);
  const have = new Set(db.prepare('SELECT badge_id FROM achievements WHERE user_id = ?').all(userId).map((r) => r.badge_id));
  const earned = [];
  for (const b of BADGES) {
    if (!have.has(b.id) && b.test(stats)) {
      db.prepare('INSERT OR IGNORE INTO achievements (user_id, badge_id) VALUES (?, ?)').run(userId, b.id);
      earned.push({ id: b.id, name: b.name, icon: b.icon, desc: b.desc });
    }
  }
  return earned;
}

// Daily nutrition XP (once per day each).
export function checkNutritionXp(db, userId, date) {
  const profile = getProfile(db, userId);
  const targets = nutritionTargets(profile);
  const t = dayTotals(db, userId, date);
  let xp = 0;
  if (t.entries > 0) xp += awardXp(db, userId, XP.foodDay, 'food_day', date);
  if (targets && t.water >= targets.water) xp += awardXp(db, userId, XP.waterGoal, 'water_goal', date);
  return xp;
}

// ---------------------------------------------------------------- Challenges
function metricsForRange(db, userId, from, to, targets) {
  const one = (sql) => db.prepare(sql).get(userId, from, to);
  const workouts = one(`SELECT COUNT(*) n, COALESCE(SUM(volume),0) v FROM workouts WHERE user_id = ? AND status='completed' AND date BETWEEN ? AND ?`);
  const sets = one(`SELECT COUNT(*) n, COALESCE(SUM(is_pr),0) prs FROM sets s JOIN workouts w ON w.id = s.workout_id WHERE s.user_id = ? AND w.status='completed' AND w.date BETWEEN ? AND ?`);
  const foodByDay = db.prepare('SELECT date, SUM(p) p, COUNT(*) n FROM food_logs WHERE user_id = ? AND date BETWEEN ? AND ? GROUP BY date').all(userId, from, to);
  const water = db.prepare('SELECT date, ml FROM water_logs WHERE user_id = ? AND date BETWEEN ? AND ?').all(userId, from, to);
  const foodEntries = foodByDay.reduce((a, r) => a + r.n, 0);
  return {
    workouts: workouts.n, volume: Math.round(workouts.v), sets: sets.n, prs: sets.prs, foodEntries,
    proteinPct: targets && foodByDay.length ? Math.round((Math.max(...foodByDay.map((r) => r.p)) / targets.protein) * 100) : 0,
    waterPct: targets && water.length ? Math.round((Math.max(...water.map((r) => r.ml)) / targets.water) * 100) : 0,
    proteinDays: targets ? foodByDay.filter((r) => r.p >= targets.protein).length : 0,
    waterDays: targets ? water.filter((r) => r.ml >= targets.water).length : 0,
    checkins: one('SELECT COUNT(*) n FROM checkins WHERE user_id = ? AND date BETWEEN ? AND ?').n,
    bodyLogs: one('SELECT COUNT(*) n FROM body_logs WHERE user_id = ? AND weight IS NOT NULL AND date BETWEEN ? AND ?').n,
    lessons: one(`SELECT COUNT(*) n FROM lessons_done WHERE user_id = ? AND date(done_at, 'localtime') BETWEEN ? AND ?`).n,
  };
}

export function challengeState(db, userId, today = isoDate()) {
  const targets = nutritionTargets(getProfile(db, userId));
  const wk = weekStart(today);
  const claimed = new Set(db.prepare('SELECT challenge_id || \'@\' || period k FROM challenge_claims WHERE user_id = ?').all(userId).map((r) => r.k));
  const dm = metricsForRange(db, userId, today, today, targets);
  const wm = metricsForRange(db, userId, wk, addDays(wk, 6), targets);
  const shape = (c, m, period) => {
    const value = m[c.metric] || 0;
    return { ...c, period, value, progress: Math.min(100, Math.round((value / c.target) * 100)), complete: value >= c.target, claimed: claimed.has(`${c.id}@${period}`) };
  };
  return {
    daily: challengesForDay(today).map((c) => shape(c, dm, today)),
    weekly: challengesForWeek(wk).map((c) => shape(c, wm, wk)),
    weekStart: wk,
  };
}
