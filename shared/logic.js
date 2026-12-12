// Core training/nutrition logic shared by server & client.
import { EXERCISES, getExercise } from './exercises.js';

// ---------------------------------------------------------------- Goals
export const GOALS = [
  { id: 'muscle', name: 'Build Muscle', icon: '💪', desc: 'Maximise lean muscle with hypertrophy training and a small calorie surplus.' },
  { id: 'fat_loss', name: 'Lose Body Fat', icon: '🔥', desc: 'Drop fat while keeping muscle with a moderate deficit and high protein.' },
  { id: 'strength', name: 'Increase Strength', icon: '🏋️', desc: 'Get stronger on the big lifts with heavier, lower-rep training.' },
  { id: 'endurance', name: 'Improve Endurance', icon: '🫀', desc: 'Build work capacity with higher reps, circuits and shorter rest.' },
  { id: 'general', name: 'General Fitness', icon: '⚡', desc: 'Feel better, move better, look better — balanced training for life.' },
  { id: 'competition', name: 'Bodybuilding Competition', icon: '🏆', desc: 'Prepare for the stage: periodised training and structured prep nutrition.' },
];
export const GOAL_MAP = Object.fromEntries(GOALS.map((g) => [g.id, g]));

export const ACTIVITY = [
  { id: 'sedentary', name: 'Sedentary (desk job, little movement)', factor: 1.2 },
  { id: 'light', name: 'Lightly active (1–3 sessions/week)', factor: 1.375 },
  { id: 'moderate', name: 'Moderately active (3–5 sessions/week)', factor: 1.55 },
  { id: 'active', name: 'Very active (6–7 sessions/week)', factor: 1.725 },
  { id: 'athlete', name: 'Athlete (2× daily / physical job)', factor: 1.9 },
];

export const DIETS = [
  { id: 'none', name: 'No preference' }, { id: 'v', name: 'Vegetarian' }, { id: 'vg', name: 'Vegan' },
  { id: 'gf', name: 'Gluten-free' }, { id: 'df', name: 'Dairy-free' },
];
export const ALLERGENS = ['dairy', 'egg', 'fish', 'shellfish', 'nuts', 'peanuts', 'soy', 'gluten', 'sesame'];

// ---------------------------------------------------------------- Nutrition
// Safety guard rails: deficits capped at 20% / 600 kcal, never below sex-specific floors
// or 90% of BMR; surpluses capped at 400 kcal.
export function nutritionTargets(profile) {
  const { sex = 'male', weight_kg: w, height_cm: h, birth_year, activity = 'moderate', goal = 'general' } = profile || {};
  if (!w || !h || !birth_year) return null;
  const age = Math.max(14, new Date().getFullYear() - birth_year);
  const bmr = 10 * w + 6.25 * h - 5 * age + (sex === 'female' ? -161 : 5);
  const factor = (ACTIVITY.find((a) => a.id === activity) || ACTIVITY[2]).factor;
  const tdee = bmr * factor;
  let kcal = tdee;
  if (goal === 'muscle') kcal = tdee + Math.min(400, tdee * 0.1);
  else if (goal === 'strength') kcal = tdee + Math.min(250, tdee * 0.05);
  else if (goal === 'fat_loss') kcal = tdee - Math.min(600, tdee * 0.2);
  else if (goal === 'competition') kcal = tdee - Math.min(500, tdee * 0.15);
  const floor = Math.max(sex === 'female' ? 1200 : 1500, bmr * 0.9);
  kcal = Math.round(Math.max(floor, kcal) / 10) * 10;
  const proteinPerKg = { muscle: 2.0, fat_loss: 2.2, strength: 1.8, endurance: 1.6, general: 1.6, competition: 2.4 }[goal] || 1.8;
  const protein = Math.min(260, Math.round(w * proteinPerKg));
  const fat = Math.round(Math.max(w * 0.6, (kcal * 0.25) / 9));
  const carbs = Math.max(50, Math.round((kcal - protein * 4 - fat * 9) / 4));
  const water = Math.min(4500, Math.round((w * 35) / 50) * 50);
  return { bmr: Math.round(bmr), tdee: Math.round(tdee), kcal, protein, carbs, fat, water,
    note: goal === 'fat_loss' || goal === 'competition' ? 'Moderate deficit for sustainable fat loss (~0.5–1% body weight/week).' :
      goal === 'muscle' ? 'Small surplus to support lean muscle gain (~0.25–0.5% body weight/week).' : 'Calories set around maintenance.' };
}

// ---------------------------------------------------------------- Gamification
export const RANKS = ['Rookie', 'Iron Novice', 'Lifter', 'Grinder', 'Beast', 'Titan', 'Spartan', 'Gladiator', 'Legend', 'ALPHA'];
export function levelFromXp(xp = 0) {
  const level = Math.floor(Math.sqrt(xp / 100)) + 1; // L2 @100, L3 @400, L4 @900 ...
  const cur = (level - 1) ** 2 * 100;
  const next = level ** 2 * 100;
  return { level, rank: RANKS[Math.min(RANKS.length - 1, Math.floor((level - 1) / 3))], xp, cur, next,
    pct: Math.round(((xp - cur) / (next - cur)) * 100) };
}

export const XP = { workout: 100, perSet: 2, pr: 50, lesson: 30, checkin: 5, bodylog: 10, foodDay: 10, waterGoal: 15, photo: 10 };

export const BADGES = [
  { id: 'first-workout', name: 'First Blood', icon: '🩸', desc: 'Complete your first workout.', test: (s) => s.workouts >= 1 },
  { id: 'workouts-10', name: 'Committed', icon: '🔟', desc: 'Complete 10 workouts.', test: (s) => s.workouts >= 10 },
  { id: 'workouts-50', name: 'Iron Regular', icon: '🏅', desc: 'Complete 50 workouts.', test: (s) => s.workouts >= 50 },
  { id: 'workouts-100', name: 'Centurion', icon: '🛡️', desc: 'Complete 100 workouts.', test: (s) => s.workouts >= 100 },
  { id: 'streak-3', name: 'Warming Up', icon: '🔥', desc: '3-day activity streak.', test: (s) => s.bestStreak >= 3 },
  { id: 'streak-7', name: 'On Fire', icon: '☄️', desc: '7-day activity streak.', test: (s) => s.bestStreak >= 7 },
  { id: 'streak-30', name: 'Unbreakable', icon: '💎', desc: '30-day activity streak.', test: (s) => s.bestStreak >= 30 },
  { id: 'week-streak-4', name: 'Month of Iron', icon: '📅', desc: 'Hit your weekly training target 4 weeks in a row.', test: (s) => s.bestWeekStreak >= 4 },
  { id: 'first-pr', name: 'Record Breaker', icon: '🏆', desc: 'Set your first personal record.', test: (s) => s.prs >= 1 },
  { id: 'pr-10', name: 'PR Machine', icon: '🚀', desc: 'Set 10 personal records.', test: (s) => s.prs >= 10 },
  { id: 'volume-10t', name: '10 Tonne Club', icon: '🏗️', desc: 'Lift 10,000 kg total volume.', test: (s) => s.volume >= 10000 },
  { id: 'volume-100t', name: '100 Tonne Titan', icon: '🦍', desc: 'Lift 100,000 kg total volume.', test: (s) => s.volume >= 100000 },
  { id: 'food-7', name: 'Fuel Master', icon: '🥗', desc: 'Log food on 7 different days.', test: (s) => s.foodDays >= 7 },
  { id: 'water-7', name: 'Hydro Hero', icon: '💧', desc: 'Hit your water goal on 7 days.', test: (s) => s.waterDays >= 7 },
  { id: 'lessons-5', name: 'Student of the Game', icon: '📚', desc: 'Complete 5 lessons.', test: (s) => s.lessons >= 5 },
  { id: 'body-10', name: 'Data Driven', icon: '📈', desc: 'Log body stats 10 times.', test: (s) => s.bodyLogs >= 10 },
  { id: 'photo-1', name: 'Day One', icon: '📸', desc: 'Upload your first transformation photo.', test: (s) => s.photos >= 1 },
  { id: 'level-5', name: 'Rising Beast', icon: '⭐', desc: 'Reach level 5.', test: (s) => s.level >= 5 },
  { id: 'level-10', name: 'Alpha Status', icon: '👑', desc: 'Reach level 10.', test: (s) => s.level >= 10 },
  { id: 'challenger', name: 'Challenger', icon: '🎯', desc: 'Complete 10 challenges.', test: (s) => s.challenges >= 10 },
];

// Challenge metrics are evaluated server-side from real logged data.
export const DAILY_CHALLENGES = [
  { id: 'd-workout', name: 'Show Up', desc: 'Complete a workout today.', metric: 'workouts', target: 1, xp: 40 },
  { id: 'd-protein', name: 'Protein Pro', desc: 'Hit your daily protein target.', metric: 'proteinPct', target: 100, xp: 30 },
  { id: 'd-water', name: 'Hydrate', desc: 'Reach your water goal.', metric: 'waterPct', target: 100, xp: 25 },
  { id: 'd-meals', name: 'Track It', desc: 'Log at least 3 food entries.', metric: 'foodEntries', target: 3, xp: 20 },
  { id: 'd-checkin', name: 'Know Thyself', desc: 'Complete a readiness check-in.', metric: 'checkins', target: 1, xp: 15 },
  { id: 'd-sets', name: 'Volume Day', desc: 'Log 15+ working sets.', metric: 'sets', target: 15, xp: 40 },
  { id: 'd-lesson', name: 'Brain Gains', desc: 'Complete a lesson.', metric: 'lessons', target: 1, xp: 25 },
];
export const WEEKLY_CHALLENGES = [
  { id: 'w-workouts', name: 'Weekly Warrior', desc: 'Complete 4 workouts this week.', metric: 'workouts', target: 4, xp: 150 },
  { id: 'w-protein', name: 'Protein Week', desc: 'Hit protein target on 5 days.', metric: 'proteinDays', target: 5, xp: 120 },
  { id: 'w-water', name: 'Hydration Week', desc: 'Hit water goal on 5 days.', metric: 'waterDays', target: 5, xp: 100 },
  { id: 'w-volume', name: 'Tonnage', desc: 'Lift 15,000 kg this week.', metric: 'volume', target: 15000, xp: 150 },
  { id: 'w-pr', name: 'Break a Record', desc: 'Set at least one PR this week.', metric: 'prs', target: 1, xp: 100 },
  { id: 'w-weigh', name: 'Check the Scale', desc: 'Log body weight 3 times.', metric: 'bodyLogs', target: 3, xp: 60 },
];

// Deterministic daily selection so every user sees the same 3 challenges per day.
export function challengesForDay(dateStr) {
  const seed = [...dateStr].reduce((a, c) => a + c.charCodeAt(0), 0);
  const pool = [...DAILY_CHALLENGES];
  const out = [];
  for (let i = 0; i < 3; i++) out.push(pool.splice((seed * (i + 7)) % pool.length, 1)[0]);
  return out;
}
export function challengesForWeek(weekKey) {
  const seed = [...weekKey].reduce((a, c) => a + c.charCodeAt(0), 0);
  const pool = [...WEEKLY_CHALLENGES];
  const out = [];
  for (let i = 0; i < 3; i++) out.push(pool.splice((seed * (i + 3)) % pool.length, 1)[0]);
  return out;
}

// ---------------------------------------------------------------- Dates
export const isoDate = (d = new Date()) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
export const addDays = (dateStr, n) => { const d = new Date(dateStr + 'T12:00:00'); d.setDate(d.getDate() + n); return isoDate(d); };
export const weekStart = (dateStr) => { const d = new Date(dateStr + 'T12:00:00'); const day = (d.getDay() + 6) % 7; d.setDate(d.getDate() - day); return isoDate(d); };
export const epley1RM = (weight, reps) => (reps <= 0 ? 0 : reps === 1 ? weight : Math.round(weight * (1 + reps / 30) * 10) / 10);

// ---------------------------------------------------------------- Progression engine
// lastSets: [{reps, weight}] from the most recent session of the exercise.
export function suggestProgression(exerciseId, lastSets, repRange) {
  const exd = getExercise(exerciseId);
  if (!exd || !lastSets || lastSets.length === 0) return null;
  const [lo, hi] = repRange || exd.reps;
  const working = lastSets.filter((s) => s.reps > 0);
  if (!working.length) return null;
  const topWeight = Math.max(...working.map((s) => s.weight || 0));
  const atTop = working.filter((s) => (s.weight || 0) === topWeight);
  const allHitTop = atTop.every((s) => s.reps >= hi);
  const anyBelow = atTop.some((s) => s.reps < lo);
  if (exd.bodyweight || topWeight === 0) {
    return allHitTop
      ? { weight: topWeight, reps: hi, action: 'harder', message: `You hit ${hi} reps on every set — add a little load or slow the tempo.` }
      : { weight: topWeight, reps: Math.min(hi, Math.max(...working.map((s) => s.reps)) + 1), action: 'reps', message: 'Add one rep per set this session.' };
  }
  if (allHitTop) {
    // Cap jumps at ~5% of the load for safety.
    const inc = Math.min(exd.increment, Math.max(1, Math.round(topWeight * 0.05 * 2) / 2));
    return { weight: +(topWeight + inc).toFixed(1), reps: lo, action: 'increase', message: `All sets at ${hi} reps — increase to ${+(topWeight + inc).toFixed(1)} kg and aim for ${lo}+ reps.` };
  }
  if (anyBelow) {
    return { weight: topWeight, reps: lo, action: 'hold', message: `Below ${lo} reps last time — keep ${topWeight} kg and own the range. Deload 10% if it happens twice.` };
  }
  return { weight: topWeight, reps: Math.min(hi, Math.max(...atTop.map((s) => s.reps)) + 1), action: 'reps', message: `Stay at ${topWeight} kg and add a rep to each set.` };
}

// ---------------------------------------------------------------- Readiness
// checkin: { sleep_hours, sleep_quality(1-5), soreness(1-5 high=very sore), energy(1-5), stress(1-5 high=stressed) }
export function readinessScore(c) {
  if (!c) return null;
  const sleepH = Math.max(0, Math.min(1, (c.sleep_hours - 4) / 4)); // 4h→0, 8h→1
  const parts = [sleepH * 25, ((c.sleep_quality - 1) / 4) * 20, ((5 - c.soreness) / 4) * 20, ((c.energy - 1) / 4) * 20, ((5 - c.stress) / 4) * 15];
  return Math.round(parts.reduce((a, b) => a + b, 0));
}
export function readinessAdvice(score) {
  if (score == null) return 'Complete a check-in to get your readiness score.';
  if (score >= 75) return 'Green light — great day to push intensity or attempt rep PRs.';
  if (score >= 55) return 'Train as planned, but stop sets 1–2 reps short of failure.';
  if (score >= 40) return 'Reduce volume by ~30% today and focus on technique.';
  return 'Recovery day recommended: light walking, mobility, sleep and nutrition.';
}

// ---------------------------------------------------------------- Plan generator (ALPHA AI)
const SLOT = (muscle, kind) => ({ muscle, kind });
const SPLITS = {
  full: [
    { name: 'Full Body A', slots: [SLOT('quads', 'compound'), SLOT('chest', 'compound'), SLOT('back', 'compound'), SLOT('hamstrings', 'compound'), SLOT('shoulders', 'isolation'), SLOT('biceps', 'isolation'), SLOT('abs', 'isolation')] },
    { name: 'Full Body B', slots: [SLOT('hamstrings', 'compound'), SLOT('shoulders', 'compound'), SLOT('back', 'compound'), SLOT('quads', 'compound'), SLOT('chest', 'isolation'), SLOT('triceps', 'isolation'), SLOT('calves', 'isolation')] },
    { name: 'Full Body C', slots: [SLOT('quads', 'compound'), SLOT('back', 'compound'), SLOT('chest', 'compound'), SLOT('glutes', 'compound'), SLOT('shoulders', 'isolation'), SLOT('hamstrings', 'isolation'), SLOT('abs', 'isolation')] },
  ],
  upper: { name: 'Upper', slots: [SLOT('chest', 'compound'), SLOT('back', 'compound'), SLOT('shoulders', 'compound'), SLOT('back', 'compound'), SLOT('shoulders', 'isolation'), SLOT('biceps', 'isolation'), SLOT('triceps', 'isolation')] },
  lower: { name: 'Lower', slots: [SLOT('quads', 'compound'), SLOT('hamstrings', 'compound'), SLOT('glutes', 'compound'), SLOT('quads', 'isolation'), SLOT('hamstrings', 'isolation'), SLOT('calves', 'isolation'), SLOT('abs', 'isolation')] },
  push: { name: 'Push', slots: [SLOT('chest', 'compound'), SLOT('shoulders', 'compound'), SLOT('chest', 'compound'), SLOT('shoulders', 'isolation'), SLOT('chest', 'isolation'), SLOT('triceps', 'isolation'), SLOT('triceps', 'isolation')] },
  pull: { name: 'Pull', slots: [SLOT('back', 'compound'), SLOT('back', 'compound'), SLOT('back', 'compound'), SLOT('shoulders', 'isolation'), SLOT('biceps', 'isolation'), SLOT('biceps', 'isolation'), SLOT('forearms', 'isolation')] },
  legs: { name: 'Legs', slots: [SLOT('quads', 'compound'), SLOT('hamstrings', 'compound'), SLOT('quads', 'compound'), SLOT('hamstrings', 'isolation'), SLOT('glutes', 'isolation'), SLOT('calves', 'isolation'), SLOT('abs', 'isolation')] },
};
const LEVEL_MAX_DIFF = { beginner: 1, intermediate: 2, advanced: 3, professional: 3 };
const LEVEL_SETS = { beginner: [3, 2], intermediate: [4, 3], advanced: [4, 3], professional: [5, 4] };

export const INJURY_EXCLUDES = {
  lower_back: ['deadlift', 'barbell-row', 'back-squat', 'romanian-deadlift', 'kettlebell-swing', 'good-morning'],
  shoulder: ['overhead-press', 'chest-dip', 'bench-dip', 'arnold-press', 'skull-crusher', 'barbell-bench-press'],
  knee: ['walking-lunge', 'bulgarian-split-squat', 'front-squat', 'hack-squat', 'leg-extension', 'nordic-curl'],
  elbow: ['skull-crusher', 'close-grip-bench', 'preacher-curl', 'barbell-curl'],
  wrist: ['barbell-curl', 'front-squat', 'wrist-curl', 'push-up'],
};

export function generatePlan({ level = 'beginner', goal = 'general', days = 3, equipment = ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight'], minutes = 60, focus = null, injuries = [] }) {
  days = Math.max(2, Math.min(6, Number(days) || 3));
  minutes = Math.max(20, Math.min(120, Number(minutes) || 60));
  const eq = new Set([...(equipment || []), 'bodyweight']);
  const excluded = new Set((injuries || []).flatMap((i) => INJURY_EXCLUDES[i] || []));
  const maxDiff = LEVEL_MAX_DIFF[level] || 1;

  let template;
  if (days <= 3) template = SPLITS.full.slice(0, days);
  else if (days === 4) template = [SPLITS.upper, SPLITS.lower, SPLITS.upper, SPLITS.lower];
  else if (days === 5) template = [SPLITS.upper, SPLITS.lower, SPLITS.push, SPLITS.pull, SPLITS.legs];
  else template = [SPLITS.push, SPLITS.pull, SPLITS.legs, SPLITS.push, SPLITS.pull, SPLITS.legs];

  const scheme = (kind) => {
    const [cs, is] = LEVEL_SETS[level] || [3, 2];
    if (goal === 'strength') return kind === 'compound' ? { sets: cs + 1, reps: [4, 6], rest: 180 } : { sets: is, reps: [8, 12], rest: 75 };
    if (goal === 'endurance') return { sets: is + 1, reps: [12, 20], rest: 45 };
    if (goal === 'fat_loss') return kind === 'compound' ? { sets: cs, reps: [8, 12], rest: 75 } : { sets: is, reps: [12, 15], rest: 45 };
    if (goal === 'muscle' || goal === 'competition') return kind === 'compound' ? { sets: cs, reps: [6, 10], rest: 120 } : { sets: is + 1, reps: [10, 15], rest: 60 };
    return kind === 'compound' ? { sets: cs, reps: [8, 12], rest: 90 } : { sets: is, reps: [10, 15], rest: 60 };
  };

  const used = new Map(); // exerciseId -> times used, to rotate variety across the week
  const pick = (muscle, kind, dayUsed) => {
    let pool = EXERCISES.filter((x) => x.primary === muscle && x.difficulty <= maxDiff && eq.has(x.equipment) && !excluded.has(x.id) && !dayUsed.has(x.id));
    const byKind = pool.filter((x) => x.kind === kind);
    if (byKind.length) pool = byKind;
    if (!pool.length) return null;
    pool.sort((a, b) => (used.get(a.id) || 0) - (used.get(b.id) || 0) || b.difficulty - a.difficulty || a.id.localeCompare(b.id));
    const choice = pool[0];
    used.set(choice.id, (used.get(choice.id) || 0) + 1);
    return choice;
  };

  const planDays = template.map((t, i) => {
    const dayUsed = new Set();
    const slots = [...t.slots];
    if (focus && !slots.some((s) => s.muscle === focus && s.kind === 'isolation')) slots.splice(2, 0, SLOT(focus, 'isolation'));
    let exercises = [];
    for (const s of slots) {
      const x = pick(s.muscle, s.kind, dayUsed);
      if (!x) continue;
      dayUsed.add(x.id);
      exercises.push({ id: x.id, ...scheme(x.kind) });
    }
    // Trim to fit the session duration (~45 s per set + rest, plus 8 min warm-up).
    const est = (list) => 8 + list.reduce((a, x) => a + (x.sets * (45 + x.rest)) / 60, 0);
    while (exercises.length > 3 && est(exercises) > minutes) {
      const idx = exercises.map((x, j) => ({ j, focusHit: getExercise(x.id).primary === focus })).reverse().find((o) => !o.focusHit)?.j ?? exercises.length - 1;
      exercises.splice(idx, 1);
    }
    return { key: `D${i + 1}`, name: `${t.name}${template.filter((x) => x.name === t.name).length > 1 ? ' ' + (template.slice(0, i + 1).filter((x) => x.name === t.name).length) : ''}`,
      focus: [...new Set(exercises.map((x) => getExercise(x.id).primary))].slice(0, 4).join(' · '), exercises, estMinutes: Math.round(est(exercises)) };
  });

  const scheduleMap = { 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6] };
  return { level, goal, daysPerWeek: days, schedule: scheduleMap[days], days: planDays,
    notes: [
      level === 'beginner' ? 'Leave 2–3 reps in reserve on every set for the first 4 weeks while you learn technique.' : 'Take most working sets to 1–3 reps in reserve.',
      'Warm up with 5 minutes of light cardio and 1–2 lighter sets of the first exercise.',
      'Rest at least one day per week completely; sleep 7–9 hours.',
      injuries?.length ? 'Exercises that commonly aggravate your reported injuries were excluded. Stop any movement that causes pain and consult a professional.' : null,
    ].filter(Boolean) };
}
